// @vitest-environment node
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	addConnectorToClaudeCommand,
	connectorLocation,
	writeTerminalConnectorConfig,
} from "../assistant-connect/terminal";
import { commandShellArgs } from "../utility/utility-pty-manager";

let folder: string;

beforeEach(() => {
	folder = fs.mkdtempSync(path.join(os.tmpdir(), "terminal connector "));
});

afterEach(() => {
	fs.rmSync(folder, { recursive: true, force: true });
});

describe("writeTerminalConnectorConfig", () => {
	it("writes the connector for the editor's own engine", () => {
		const serverFile = path.join(folder, "server.cjs");
		fs.writeFileSync(serverFile, "");

		const file = writeTerminalConnectorConfig({
			folder,
			program: "C:\\Offcut\\editor.exe",
			serverFile,
		});

		expect(file).toBe(path.join(folder, "assistant-connector.json"));
		expect(JSON.parse(fs.readFileSync(file as string, "utf-8"))).toEqual({
			mcpServers: {
				"offcut": {
					command: "C:\\Offcut\\editor.exe",
					args: [serverFile],
					env: { ELECTRON_RUN_AS_NODE: "1" },
				},
			},
		});
	});

	it("returns null and writes nothing when the connector is missing", () => {
		const file = writeTerminalConnectorConfig({
			folder,
			program: "editor.exe",
			serverFile: path.join(folder, "server.cjs"),
		});

		expect(file).toBeNull();
		expect(fs.readdirSync(folder)).toEqual([]);
	});
});

describe("connectorLocation", () => {
	const base = {
		resourcesPath: path.join("res"),
		appPath: path.join("app"),
		execPath: "editor.exe",
	};

	it("uses the built folder during development", () => {
		expect(connectorLocation({ ...base, isPackaged: false })).toEqual({
			program: "editor.exe",
			connectorFolder: path.join("app", "dist", "assistant-connector"),
		});
	});

	it("uses the resources folder and the AppImage file when packaged", () => {
		expect(
			connectorLocation({
				...base,
				isPackaged: true,
				appImage: "/home/a/editor.AppImage",
			})
		).toEqual({
			program: "/home/a/editor.AppImage",
			connectorFolder: path.join("res", "assistant-connector"),
		});
	});
});

describe("addConnectorToClaudeCommand", () => {
	const configFile = "C:\\x y\\z.json";
	const added = ` --mcp-config "${configFile}"`;
	const rewrite = (command: string) =>
		addConnectorToClaudeCommand({ command, configFile });

	it.each([
		"claude",
		"claude.cmd --continue",
		"claude.exe",
		'claude "cut | trim; then <export> & stop"',
		"claude -p 'a > b'",
		'claude -p "a -- b"',
	])("adds the connector last to %s", (command) => {
		expect(rewrite(command)).toBe(`${command}${added}`);
	});

	it.each([
		"claude-foo",
		"codex",
		"npx claude",
		"claude --mcp-config other.json",
		"claude | tee log.txt",
		"claude && echo done",
		"claude; ls",
		"claude > out.txt",
		"claude < in.txt",
		'claude "a" | more',
		"claude\nls",
		'claude "unfinished',
		"claude mcp list",
		"claude update",
		"claude.cmd doctor",
		"claude -- prompt",
		'claude -p -- "prompt"',
		"claude --",
	])("leaves %s unchanged", (command) => {
		expect(rewrite(command)).toBe(command);
	});
});

describe("commandShellArgs", () => {
	const command = 'claude --mcp-config "C:\\x y\\z.json"';

	it("gives cmd.exe one verbatim string on Windows", () => {
		expect(commandShellArgs({ command, platformName: "win32" })).toBe(
			`/s /c "${command}"`
		);
	});

	it("keeps -c elsewhere", () => {
		expect(commandShellArgs({ command, platformName: "darwin" })).toEqual([
			"-c",
			command,
		]);
	});
});
