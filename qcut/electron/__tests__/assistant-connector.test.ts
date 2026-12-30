// @vitest-environment node
import * as fs from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import * as os from "node:os";
import * as path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { writeClaudeInstanceInfo } from "../claude/http/claude-api-token";
import {
	createEditorConnection,
	EDITOR_NOT_RUNNING_MESSAGE,
	NO_PROJECT_OPEN_MESSAGE,
} from "../mcp/connector/editor-connection";
import { createConnectorServer } from "../mcp/connector/server";

const TOKEN = "test-key";

interface SeenRequest {
	method?: string;
	url?: string;
	authorization?: string;
	client?: string | string[];
	body: unknown;
}

let stateDir: string;
let seen: SeenRequest[];
let editorServer: Server | undefined;
let activeProject: { id: string } | null;
let client: Client;

async function startEditor(): Promise<void> {
	editorServer = createServer((req, res) => {
		const chunks: Buffer[] = [];
		req.on("data", (chunk: Buffer) => chunks.push(chunk));
		req.on("end", () => {
			const text = Buffer.concat(chunks).toString("utf8");
			seen.push({
				method: req.method,
				url: req.url,
				authorization: req.headers.authorization,
				client: req.headers["x-assistant-client"],
				body: text ? JSON.parse(text) : undefined,
			});
			const failed = req.url?.includes("missing-element");
			res.writeHead(failed ? 404 : 200, { "Content-Type": "application/json" });
			res.end(
				JSON.stringify(
					failed
						? { success: false, error: "Element is not on the timeline." }
						: {
								success: true,
								data: req.url?.startsWith("/api/claude/state")
									? { state: { project: { activeProject } } }
									: { ok: true },
							}
				)
			);
		});
	});
	await new Promise<void>((resolve) =>
		editorServer?.listen(0, "127.0.0.1", resolve)
	);
	writeClaudeInstanceInfo({
		port: (editorServer.address() as AddressInfo).port,
		token: TOKEN,
		stateDir,
	});
}

async function call(name: string, args: Record<string, unknown> = {}) {
	const result = await client.callTool({ name, arguments: args });
	const [first] = result.content as { type: string; text: string }[];
	return { text: first?.text, isError: result.isError === true };
}

beforeEach(async () => {
	stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "connector-"));
	seen = [];
	activeProject = { id: "project-1" };
	const server = createConnectorServer({
		editor: createEditorConnection({
			stateDir,
			getClientName: () => "test\r\nassistant",
		}),
	});
	client = new Client({ name: "test", version: "1" });
	const [a, b] = InMemoryTransport.createLinkedPair();
	await Promise.all([server.connect(a), client.connect(b)]);
});

afterEach(async () => {
	await client.close();
	await new Promise<void>((resolve) =>
		editorServer ? editorServer.close(() => resolve()) : resolve()
	);
	editorServer = undefined;
	fs.rmSync(stateDir, { recursive: true, force: true });
});

describe("the assistant connector", () => {
	it("says what to do when the editor is closed", async () => {
		expect(await call("get_timeline")).toEqual({
			text: EDITOR_NOT_RUNNING_MESSAGE,
			isError: true,
		});
	});

	it("works once the editor is opened, without a restart", async () => {
		await call("list_projects");
		await startEditor();
		expect((await call("list_projects")).isError).toBe(false);
	});

	it("sends the key of the running editor and a clean client name", async () => {
		await startEditor();
		await call("list_projects");
		expect(seen.at(-1)).toMatchObject({
			authorization: `Bearer ${TOKEN}`,
			client: "testassistant",
		});
	});

	it("edits the open project", async () => {
		await startEditor();
		await call("add_text", { content: "Hello", startTime: "end" });
		expect(seen.at(-1)).toMatchObject({
			method: "POST",
			url: "/api/claude/timeline/project-1/elements",
			body: { type: "text", content: "Hello", startTime: "end", duration: 5 },
		});
		await call("split_element", {
			elementId: "a/b",
			splitTime: 2,
			keep: "left",
		});
		expect(seen.at(-1)).toMatchObject({
			url: "/api/claude/timeline/project-1/elements/a%2Fb/split",
			body: { splitTime: 2, mode: "keepLeft" },
		});
	});

	it("explains that no project is open", async () => {
		await startEditor();
		activeProject = null;
		expect((await call("get_timeline")).text).toBe(NO_PROJECT_OPEN_MESSAGE);
	});

	it("passes on the editor's own explanation of a failure", async () => {
		await startEditor();
		expect(
			await call("move_element", {
				elementId: "missing-element",
				newStartTime: 1,
			})
		).toEqual({ text: "Element is not on the timeline.", isError: true });
	});

	it("refuses relative paths and existing export files", async () => {
		await startEditor();
		expect((await call("import_media", { filePaths: ["a.mp4"] })).isError).toBe(
			true
		);
		const existing = path.join(stateDir, "film.mp4");
		fs.writeFileSync(existing, "x");
		const answer = await call("export_video", { outputPath: existing });
		expect(answer.isError).toBe(true);
		expect(answer.text).toContain("already exists");
		expect(seen.some(({ url }) => url?.includes("/start"))).toBe(false);
	});

	it("offers no tool that deletes a project or a media file", async () => {
		const { tools } = await client.listTools();
		expect(tools.map(({ name }) => name)).not.toContain("delete_project");
		expect(
			tools
				.filter(({ annotations }) => annotations?.destructiveHint)
				.map(({ name }) => name)
		).toEqual(["delete_elements"]);
	});
});
