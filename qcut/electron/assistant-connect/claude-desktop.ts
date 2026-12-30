/**
 * Adds the connector to the Claude Desktop app.
 *
 * Windows has two versions of that app. Neither can be relied on to open an
 * extension file on a double-click, and they keep their settings in different
 * folders. So the editor looks for the app itself and hands it the file, which
 * makes Claude show its own install window. The second way, for versions where
 * no window appears, is an entry in Claude's settings file.
 */

import { execFile, spawn } from "node:child_process";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { promisify } from "node:util";
import { readTextFile, replaceTextFile } from "./safe-file.js";

const run = promisify(execFile);
const SETTINGS_FILE = "claude_desktop_config.json";
const STORE_PACKAGE = /^Claude_[a-z0-9]+$/i;

export interface ConnectorCommand {
	command: string;
	args: string[];
	env: Record<string, string>;
}

export interface Computer {
	platform: NodeJS.Platform;
	home: string;
	env: NodeJS.ProcessEnv;
}

export type ClaudeDesktopApp =
	| { kind: "program"; program: string }
	| { kind: "mac-app"; bundle: string };

export function thisComputer(): Computer {
	return { platform: process.platform, home: os.homedir(), env: process.env };
}

async function exists({ target }: { target: string }): Promise<boolean> {
	try {
		await fs.access(target);
		return true;
	} catch {
		return false;
	}
}

function windowsFolders({ computer }: { computer: Computer }) {
	return {
		local:
			computer.env.LOCALAPPDATA ??
			path.join(computer.home, "AppData", "Local"),
		roaming:
			computer.env.APPDATA ?? path.join(computer.home, "AppData", "Roaming"),
	};
}

/** Where Windows put the Store version; empty when it is not installed. */
async function findStoreInstallFolder(): Promise<string> {
	const { stdout } = await run(
		"powershell.exe",
		[
			"-NoProfile",
			"-NonInteractive",
			"-Command",
			"(Get-AppxPackage -Name Claude | Select-Object -First 1).InstallLocation",
		],
		{ windowsHide: true, timeout: 15_000 }
	);
	return stdout.trim();
}

export async function findClaudeDesktop({
	computer = thisComputer(),
	storeInstallFolder = findStoreInstallFolder,
}: {
	computer?: Computer;
	storeInstallFolder?: () => Promise<string>;
} = {}): Promise<ClaudeDesktopApp | null> {
	if (computer.platform === "darwin") {
		for (const bundle of [
			"/Applications/Claude.app",
			path.join(computer.home, "Applications", "Claude.app"),
		]) {
			if (await exists({ target: bundle })) return { kind: "mac-app", bundle };
		}
		return null;
	}
	if (computer.platform !== "win32") return null;

	const classic = path.join(
		windowsFolders({ computer }).local,
		"AnthropicClaude",
		"claude.exe"
	);
	if (await exists({ target: classic })) {
		return { kind: "program", program: classic };
	}
	const storeFolder = await storeInstallFolder().catch(() => "");
	if (!storeFolder) return null;
	const program = path.join(storeFolder, "app", "claude.exe");
	return (await exists({ target: program }))
		? { kind: "program", program }
		: null;
}

/** Hands the extension file to Claude, which asks the user before installing. */
export async function openExtensionInClaude({
	app,
	extensionFile,
}: {
	app: ClaudeDesktopApp;
	extensionFile: string;
}): Promise<void> {
	const [program, args] =
		app.kind === "mac-app"
			? ["/usr/bin/open", ["-a", app.bundle, extensionFile]]
			: [app.program, [extensionFile]];
	await new Promise<void>((resolve, reject) => {
		const child = spawn(program, args, { detached: true, stdio: "ignore" });
		child.once("error", reject);
		child.once("spawn", () => {
			child.unref();
			resolve();
		});
	});
}

/** Every settings folder Claude Desktop uses on this computer. */
export async function findClaudeSettingsFolders({
	computer = thisComputer(),
}: {
	computer?: Computer;
} = {}): Promise<string[]> {
	const candidates: string[] = [];
	if (computer.platform === "win32") {
		const { local, roaming } = windowsFolders({ computer });
		candidates.push(path.join(roaming, "Claude"));
		const packages = path.join(local, "Packages");
		const names = await fs.readdir(packages).catch(() => [] as string[]);
		for (const name of names.filter((entry) => STORE_PACKAGE.test(entry))) {
			candidates.push(
				path.join(packages, name, "LocalCache", "Roaming", "Claude")
			);
		}
	} else if (computer.platform === "darwin") {
		candidates.push(
			path.join(computer.home, "Library", "Application Support", "Claude")
		);
	} else {
		candidates.push(path.join(computer.home, ".config", "Claude"));
	}
	const found: string[] = [];
	for (const folder of candidates) {
		if (await exists({ target: folder })) found.push(folder);
	}
	return found;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The settings with the connector added and everything else left as it was. */
export function addConnectorToClaudeSettings({
	settings,
	name,
	connector,
}: {
	settings: string | null;
	name: string;
	connector: ConnectorCommand;
}): string {
	const current: unknown = settings?.trim() ? JSON.parse(settings) : {};
	if (!isRecord(current)) {
		throw new Error("Claude's settings file does not hold a settings object.");
	}
	if (current.mcpServers !== undefined && !isRecord(current.mcpServers)) {
		throw new Error("The connector list in Claude's settings is not readable.");
	}
	return `${JSON.stringify(
		{
			...current,
			mcpServers: { ...current.mcpServers, [name]: connector },
		},
		null,
		2
	)}\n`;
}

/**
 * Writes the connector into the settings of every Claude Desktop version on
 * this computer. Claude reads the file only when it starts.
 */
export async function connectThroughClaudeSettings({
	name,
	connector,
	computer = thisComputer(),
}: {
	name: string;
	connector: ConnectorCommand;
	computer?: Computer;
}): Promise<{ files: string[] }> {
	const folders = await findClaudeSettingsFolders({ computer });
	// All of them are worked out first, so one unreadable file changes nothing.
	const changes = await Promise.all(
		folders.map(async (folder) => {
			const filePath = path.join(folder, SETTINGS_FILE);
			const settings = await readTextFile({ filePath });
			return {
				filePath,
				before: settings,
				after: addConnectorToClaudeSettings({ settings, name, connector }),
			};
		})
	);
	for (const { filePath, before, after } of changes) {
		await replaceTextFile({ filePath, before, after });
	}
	return { files: changes.map(({ filePath }) => filePath) };
}
