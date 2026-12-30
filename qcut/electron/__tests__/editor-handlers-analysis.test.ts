import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { EditorApiClient } from "../native-pipeline/editor/editor-api-client.js";
import {
	handleAnalysisCommand,
	parseSource,
} from "../native-pipeline/editor/editor-handlers-analysis.js";
import type { CLIRunOptions } from "../native-pipeline/cli/cli-runner.js";

// ---------------------------------------------------------------------------
// Mock HTTP server using global fetch mock
// ---------------------------------------------------------------------------

const routes = new Map<string, { status: number; body: unknown }>();

function mockRoute(method: string, path: string, body: unknown, status = 200) {
	routes.set(`${method} ${path}`, { status, body });
}

function clearRoutes() {
	routes.clear();
}

const originalFetch = globalThis.fetch;
const BASE_URL = "http://127.0.0.1:19878";

function installFetchMock(baseUrl: string) {
	globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = typeof input === "string" ? input : input.toString();
		const method = init?.method ?? "GET";
		const pathname = url.replace(baseUrl, "").split("?")[0];
		const key = `${method} ${pathname}`;

		const route = routes.get(key);
		if (!route) {
			return new Response(
				JSON.stringify({
					success: false,
					error: `Not found: ${key}`,
					timestamp: Date.now(),
				}),
				{ status: 404, headers: { "Content-Type": "application/json" } }
			);
		}

		return new Response(JSON.stringify(route.body), {
			status: route.status,
			headers: { "Content-Type": "application/json" },
		});
	};
}

function makeOpts(overrides: Partial<CLIRunOptions>): CLIRunOptions {
	return {
		command: "editor:analyze:video",
		outputDir: "./output",
		json: false,
		verbose: false,
		quiet: false,
		saveIntermediates: false,
		...overrides,
	} as CLIRunOptions;
}

const noopProgress = () => {};

// ---------------------------------------------------------------------------
// parseSource unit tests
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Analyze handlers
// ---------------------------------------------------------------------------

describe("Analyze handlers", () => {
	let client: EditorApiClient;

	beforeAll(() => {
		installFetchMock(BASE_URL);
		client = new EditorApiClient({ baseUrl: BASE_URL });
	});

	afterEach(() => {
		clearRoutes();
	});

	afterAll(() => {
		globalThis.fetch = originalFetch;
	});

	describe("analyze:scenes", () => {
		it("requires media-id", async () => {
			const result = await handleAnalysisCommand(
				client,
				makeOpts({ command: "editor:analyze:scenes", projectId: "p1" }),
				noopProgress
			);
			expect(result.success).toBe(false);
			expect(result.error).toContain("--media-id");
		});

		it("sends threshold in body when provided", async () => {
			let capturedBody: string | null = null;
			const origFetch = globalThis.fetch;
			globalThis.fetch = async (
				_input: RequestInfo | URL,
				init?: RequestInit
			) => {
				capturedBody = init?.body as string;
				return new Response(
					JSON.stringify({ success: true, data: { scenes: [] } }),
					{ headers: { "Content-Type": "application/json" } }
				);
			};

			await handleAnalysisCommand(
				client,
				makeOpts({
					command: "editor:analyze:scenes",
					projectId: "p1",
					mediaId: "m1",
					threshold: 0.5,
				}),
				noopProgress
			);

			expect(JSON.parse(capturedBody!).threshold).toBe(0.5);

			globalThis.fetch = origFetch;
			installFetchMock(BASE_URL);
		});
	});

	describe("analyze:fillers", () => {
		it("requires project-id", async () => {
			const result = await handleAnalysisCommand(
				client,
				makeOpts({ command: "editor:analyze:fillers" }),
				noopProgress
			);
			expect(result.success).toBe(false);
			expect(result.error).toContain("--project-id");
		});

	});
});

// ---------------------------------------------------------------------------
// Transcribe handlers
// ---------------------------------------------------------------------------

