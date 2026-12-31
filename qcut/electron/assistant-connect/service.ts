/**
 * The "Connect an assistant" button: one call per assistant, and a list of the
 * assistants that have really reached the editor, so the screen can say
 * "connected" only when that is true.
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";
import {
	connectThroughClaudeSettings,
	findClaudeDesktop,
	findClaudeSettingsFolders,
	openExtensionInClaude,
	thisComputer,
	type Computer,
	type ConnectorCommand,
} from "./claude-desktop.js";
import {
	codexSettingsFile,
	connectThroughCodexSettings,
	ManualChangeNeeded,
} from "./codex.js";
import { CONNECTOR_NAME } from "./terminal.js";

export { CONNECTOR_NAME };
const MAX_REMEMBERED_ASSISTANTS = 10;

/** `claude-settings` is the second way, for when Claude shows no window. */
export const ASSISTANT_TARGETS = [
	"claude",
	"claude-settings",
	"chatgpt",
] as const;
export type AssistantTarget = (typeof ASSISTANT_TARGETS)[number];

export type ConnectResult =
	| { ok: true; next: "approve-in-claude" | "restart-assistant" }
	| {
			ok: false;
			reason:
				| "not-installed"
				| "connector-missing"
				| "settings-need-a-person"
				| "failed";
			detail?: string;
	  };

export interface AssistantConnectStatus {
	claudeInstalled: boolean;
	chatgptInstalled: boolean;
	seen: { name: string; lastSeen: number }[];
}

export interface AssistantConnectService {
	status: () => Promise<AssistantConnectStatus>;
	connect: (request: { target: AssistantTarget }) => Promise<ConnectResult>;
	noteAssistant: (request: { name: string }) => void;
	extensionFile: string;
}

export function isAssistantTarget(value: unknown): value is AssistantTarget {
	return ASSISTANT_TARGETS.some((target) => target === value);
}

/** Runs the connector on the editor's own engine, so nothing else is needed. */
export function connectorCommand({
	program,
	connectorFolder,
}: {
	program: string;
	connectorFolder: string;
}): ConnectorCommand {
	return {
		command: program,
		args: [path.join(connectorFolder, "server.cjs")],
		env: { ELECTRON_RUN_AS_NODE: "1" },
	};
}

async function exists({ target }: { target: string }): Promise<boolean> {
	return fs.access(target).then(
		() => true,
		() => false
	);
}

export function createAssistantConnectService({
	program,
	connectorFolder,
	computer = thisComputer(),
	findClaude = () => findClaudeDesktop({ computer }),
	openInClaude = openExtensionInClaude,
	now = Date.now,
}: {
	/** The editor's own program file. */
	program: string;
	/** Holds server.cjs and offcut.mcpb. */
	connectorFolder: string;
	computer?: Computer;
	findClaude?: typeof findClaudeDesktop;
	openInClaude?: typeof openExtensionInClaude;
	now?: () => number;
}): AssistantConnectService {
	const connector = connectorCommand({ program, connectorFolder });
	const extensionFile = path.join(connectorFolder, `${CONNECTOR_NAME}.mcpb`);
	const seen = new Map<string, number>();

	const connect = async ({
		target,
	}: {
		target: AssistantTarget;
	}): Promise<ConnectResult> => {
		const needed = target === "claude" ? extensionFile : connector.args[0];
		if (!(await exists({ target: needed }))) {
			return { ok: false, reason: "connector-missing", detail: needed };
		}
		if (target === "claude") {
			const app = await findClaude();
			if (!app) return { ok: false, reason: "not-installed" };
			await openInClaude({ app, extensionFile });
			return { ok: true, next: "approve-in-claude" };
		}
		if (target === "claude-settings") {
			const { files } = await connectThroughClaudeSettings({
				name: CONNECTOR_NAME,
				connector,
				computer,
			});
			return files.length > 0
				? { ok: true, next: "restart-assistant" }
				: { ok: false, reason: "not-installed" };
		}
		await connectThroughCodexSettings({
			name: CONNECTOR_NAME,
			connector,
			computer,
		});
		return { ok: true, next: "restart-assistant" };
	};

	return {
		extensionFile,
		connect: async (request) => {
			try {
				return await connect(request);
			} catch (error) {
				return {
					ok: false,
					reason:
						error instanceof ManualChangeNeeded
							? "settings-need-a-person"
							: "failed",
					detail: error instanceof Error ? error.message : String(error),
				};
			}
		},
		status: async () => ({
			claudeInstalled:
				(await findClaude()) !== null ||
				(await findClaudeSettingsFolders({ computer })).length > 0,
			chatgptInstalled: await exists({
				target: path.dirname(codexSettingsFile({ computer })),
			}),
			seen: [...seen]
				.map(([name, lastSeen]) => ({ name, lastSeen }))
				.sort((a, b) => b.lastSeen - a.lastSeen),
		}),
		noteAssistant: ({ name }) => {
			const clean = name
				.replace(/[^\w .-]/g, "")
				.trim()
				.slice(0, 60);
			if (!clean) return;
			seen.delete(clean);
			seen.set(clean, now());
			for (const oldest of seen.keys()) {
				if (seen.size <= MAX_REMEMBERED_ASSISTANTS) break;
				seen.delete(oldest);
			}
		},
	};
}
