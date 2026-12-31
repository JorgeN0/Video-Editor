// @vitest-environment node
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Computer } from "../assistant-connect/claude-desktop";
import { createAssistantConnectService } from "../assistant-connect/service";

let home: string;
let connectorFolder: string;
let computer: Computer;

beforeEach(() => {
	home = fs.mkdtempSync(path.join(os.tmpdir(), "assistant-service-"));
	connectorFolder = path.join(home, "connector");
	fs.mkdirSync(connectorFolder);
	fs.writeFileSync(path.join(connectorFolder, "server.cjs"), "");
	fs.writeFileSync(path.join(connectorFolder, "offcut.mcpb"), "");
	computer = {
		platform: "win32",
		home,
		env: {
			LOCALAPPDATA: path.join(home, "Local"),
			APPDATA: path.join(home, "Roaming"),
		},
	};
});

afterEach(() => fs.rmSync(home, { recursive: true, force: true }));

function createService(
	overrides: Partial<Parameters<typeof createAssistantConnectService>[0]> = {}
) {
	return createAssistantConnectService({
		program: "C:\\Editor\\editor.exe",
		connectorFolder,
		computer,
		findClaude: async () => null,
		...overrides,
	});
}

describe("connecting an assistant", () => {
	it("hands the extension to Claude", async () => {
		const app = { kind: "program", program: "claude.exe" } as const;
		const openInClaude = vi.fn(async () => {});
		const service = createService({
			findClaude: async () => app,
			openInClaude,
		});
		expect(await service.connect({ target: "claude" })).toEqual({
			ok: true,
			next: "approve-in-claude",
		});
		expect(openInClaude).toHaveBeenCalledWith({
			app,
			extensionFile: service.extensionFile,
		});
	});

	it("says when Claude is not installed", async () => {
		const service = createService();
		for (const target of ["claude", "claude-settings"] as const) {
			expect(await service.connect({ target })).toEqual({
				ok: false,
				reason: "not-installed",
			});
		}
	});

	it("runs the connector on the editor's own engine", async () => {
		await createService().connect({ target: "chatgpt" });
		const settings = fs.readFileSync(
			path.join(home, ".codex", "config.toml"),
			"utf8"
		);
		expect(settings).toContain("command = 'C:\\Editor\\editor.exe'");
		expect(settings).toContain("ELECTRON_RUN_AS_NODE = '1'");
	});

	it("does not touch settings a person wrote by hand", async () => {
		const file = path.join(home, ".codex", "config.toml");
		fs.mkdirSync(path.dirname(file));
		const text = '[mcp_servers.offcut]\ncommand = "mine"\n';
		fs.writeFileSync(file, text);
		expect(await createService().connect({ target: "chatgpt" })).toMatchObject({
			ok: false,
			reason: "settings-need-a-person",
		});
		expect(fs.readFileSync(file, "utf8")).toBe(text);
	});

	it("never points an assistant at a connector that is not there", async () => {
		fs.rmSync(path.join(connectorFolder, "server.cjs"));
		expect(await createService().connect({ target: "chatgpt" })).toMatchObject({
			ok: false,
			reason: "connector-missing",
		});
		expect(fs.existsSync(path.join(home, ".codex"))).toBe(false);
	});

	it("lists only assistants that reached the editor, newest first", async () => {
		let time = 0;
		const service = createService({ now: () => ++time });
		expect((await service.status()).seen).toEqual([]);
		service.noteAssistant({ name: "claude-ai" });
		service.noteAssistant({ name: "codex\r\n" });
		service.noteAssistant({ name: "claude-ai" });
		service.noteAssistant({ name: "  " });
		expect((await service.status()).seen).toEqual([
			{ name: "claude-ai", lastSeen: 3 },
			{ name: "codex", lastSeen: 2 },
		]);
	});
});
