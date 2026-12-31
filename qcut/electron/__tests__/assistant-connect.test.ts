// @vitest-environment node
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	addConnectorToClaudeSettings,
	connectThroughClaudeSettings,
	findClaudeDesktop,
	type Computer,
	type ConnectorCommand,
} from "../assistant-connect/claude-desktop";
import {
	addConnectorToCodexSettings,
	connectThroughCodexSettings,
	ManualChangeNeeded,
	tomlString,
} from "../assistant-connect/codex";

const NAME = "offcut";
const connector: ConnectorCommand = {
	command: "C:\\Users\\Zoë\\Offcut\\editor.exe",
	args: ["C:\\Users\\Zoë\\Offcut\\resources\\server.cjs"],
	env: { ELECTRON_RUN_AS_NODE: "1" },
};

let home: string;
let windows: Computer;

beforeEach(() => {
	home = fs.mkdtempSync(path.join(os.tmpdir(), "assistant-connect-"));
	windows = {
		platform: "win32",
		home,
		env: {
			LOCALAPPDATA: path.join(home, "Local"),
			APPDATA: path.join(home, "Roaming"),
		},
	};
});

afterEach(() => fs.rmSync(home, { recursive: true, force: true }));

function put({ file, text = "" }: { file: string; text?: string }): string {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, text);
	return file;
}

describe("finding Claude Desktop", () => {
	const none = async () => "";

	it("finds the classic Windows version", async () => {
		const program = put({
			file: path.join(home, "Local", "AnthropicClaude", "claude.exe"),
		});
		expect(
			await findClaudeDesktop({ computer: windows, storeInstallFolder: none })
		).toEqual({ kind: "program", program });
	});

	it("finds the Store version", async () => {
		const program = put({
			file: path.join(home, "Store", "app", "claude.exe"),
		});
		expect(
			await findClaudeDesktop({
				computer: windows,
				storeInstallFolder: async () => path.join(home, "Store"),
			})
		).toEqual({ kind: "program", program });
	});

	it("says so when it is not installed or Windows cannot tell", async () => {
		expect(
			await findClaudeDesktop({
				computer: windows,
				storeInstallFolder: async () => {
					throw new Error("PowerShell is blocked");
				},
			})
		).toBeNull();
	});
});

describe("Claude's settings", () => {
	it("keeps every other setting and connector", () => {
		const after = JSON.parse(
			addConnectorToClaudeSettings({
				settings: JSON.stringify({
					preferences: { theme: "dark" },
					mcpServers: { files: { command: "files" } },
				}),
				name: NAME,
				connector,
			})
		);
		expect(after.preferences).toEqual({ theme: "dark" });
		expect(after.mcpServers.files).toEqual({ command: "files" });
		expect(after.mcpServers[NAME]).toEqual(connector);
	});

	it("writes to both Windows versions and keeps the originals", async () => {
		const classic = put({
			file: path.join(home, "Roaming", "Claude", "claude_desktop_config.json"),
			text: '{"preferences":{"a":1}}',
		});
		const store = path.join(
			home,
			"Local/Packages/Claude_pzs8sxrjxfjjc/LocalCache/Roaming/Claude"
		);
		fs.mkdirSync(store, { recursive: true });
		const { files } = await connectThroughClaudeSettings({
			name: NAME,
			connector,
			computer: windows,
		});
		expect(files).toHaveLength(2);
		for (const file of files) {
			expect(
				JSON.parse(fs.readFileSync(file, "utf8")).mcpServers[NAME]
			).toEqual(connector);
		}
		expect(fs.readFileSync(`${classic}.before-offcut`, "utf8")).toBe(
			'{"preferences":{"a":1}}'
		);
	});

	it("changes nothing when one of the files cannot be read", async () => {
		const good = put({
			file: path.join(home, "Roaming", "Claude", "claude_desktop_config.json"),
			text: "{}",
		});
		put({
			file: path.join(
				home,
				"Local/Packages/Claude_abc123/LocalCache/Roaming/Claude/claude_desktop_config.json"
			),
			text: "{ broken",
		});
		await expect(
			connectThroughClaudeSettings({ name: NAME, connector, computer: windows })
		).rejects.toThrow();
		expect(fs.readFileSync(good, "utf8")).toBe("{}");
	});
});

describe("the settings ChatGPT and Codex share", () => {
	const add = (settings: string | null) =>
		addConnectorToCodexSettings({ settings, name: NAME, connector });

	it("writes Windows paths so that a backslash is only a backslash", () => {
		expect(tomlString({ value: "C:\\Users\\dan" })).toBe("'C:\\Users\\dan'");
		expect(tomlString({ value: "C:\\it's" })).toBe('"C:\\\\it\'s"');
		expect(add(null)).toContain(`command = '${connector.command}'`);
	});

	it("keeps comments, order and line endings", () => {
		const settings =
			'# mine\r\nmodel = "x"\r\n\r\n[mcp_servers.other]\r\ncommand = "o"\r\n';
		const after = add(settings);
		expect(after.startsWith(settings.trimEnd())).toBe(true);
		expect(after.replaceAll("\r\n", "")).not.toContain("\n");
	});

	it("replaces its own part instead of adding a second one", () => {
		const once = add('model = "x"\n');
		const twice = addConnectorToCodexSettings({
			settings: `${once}\n[profiles.a]\nmodel = "y"\n`,
			name: NAME,
			connector: { ...connector, command: "/new/place" },
		});
		expect(twice.match(/\[mcp_servers\.offcut\]/g)).toHaveLength(1);
		expect(twice).toContain("command = '/new/place'");
		expect(twice).toContain("[profiles.a]");
	});

	it.each([
		'[mcp_servers.offcut]\ncommand = "mine"\n',
		'[mcp_servers."offcut".env]\nA = "1"\n',
		'mcp_servers = { a = { command = "a" } }\n',
	])("leaves a hand-written definition alone: %s", (settings) => {
		expect(() => add(settings)).toThrow(ManualChangeNeeded);
	});

	it("creates the file when there is none", async () => {
		const { files } = await connectThroughCodexSettings({
			name: NAME,
			connector,
			computer: windows,
		});
		expect(files).toEqual([path.join(home, ".codex", "config.toml")]);
		expect(fs.readFileSync(files[0], "utf8")).toContain("[mcp_servers.offcut]");
	});
});
