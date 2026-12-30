import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { handleGenerateExportCommand } from "../native-pipeline/editor/editor-handlers-generate.js";
import { handleAnalysisCommand } from "../native-pipeline/editor/editor-handlers-analysis.js";
import { EditorApiClient } from "../native-pipeline/editor/editor-api-client.js";
import {
	mockRoute,
	clearRoutes,
	installFetchMock,
	makeOpts,
	noopProgress,
	originalFetch,
	BASE_URL,
	lastCapturedBody,
} from "./editor-cli-test-setup";

// ---------------------------------------------------------------------------
// Generate handlers — uncovered actions
// ---------------------------------------------------------------------------

describe("Generate handlers — uncovered actions", () => {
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

	describe("export:status requires job-id", () => {
		it("requires job-id", async () => {
			const result = await handleGenerateExportCommand(
				client,
				makeOpts({
					command: "editor:export:status",
					projectId: "p1",
				}),
				noopProgress
			);
			expect(result.success).toBe(false);
			expect(result.error).toContain("--job-id");
		});
	});

	describe("export:start video frame rate", () => {
		it("forwards a supported --fps value", async () => {
			mockRoute("POST", "/api/claude/export/p1/start", {
				success: true,
				data: { jobId: "ej1" },
			});
			const result = await handleGenerateExportCommand(
				client,
				makeOpts({
					command: "editor:export:start",
					projectId: "p1",
					fps: 24,
				}),
				noopProgress
			);

			expect(result.success).toBe(true);
			expect(JSON.parse(lastCapturedBody!).fps).toBe(24);
		});

		it("rejects unsupported frame rates", async () => {
			const result = await handleGenerateExportCommand(
				client,
				makeOpts({
					command: "editor:export:start",
					projectId: "p1",
					fps: 29,
				}),
				noopProgress
			);

			expect(result.success).toBe(false);
			expect(result.error).toContain("24, 25, 30, 50, 60");
		});
	});

	describe("standalone export commands", () => {
		it("configures an MP3 job with bitrate and sample rate", async () => {
			mockRoute("POST", "/api/claude/export/p1/start", {
				success: true,
				data: { jobId: "audio1" },
			});
			const result = await handleGenerateExportCommand(
				client,
				makeOpts({
					command: "editor:export:audio",
					projectId: "p1",
					bitrate: 320,
					sampleRate: 48_000,
				}),
				noopProgress
			);

			expect(result.success).toBe(true);
			const body = JSON.parse(lastCapturedBody!);
			expect(body.format).toBe("mp3");
			expect(body.audioExportConfig).toEqual({
				bitrate: 320,
				sampleRate: 48_000,
				channels: 2,
			});
		});
	});

	describe("unknown generate/export/diagnostics/mcp action", () => {

		it("unknown export action", async () => {
			const result = await handleGenerateExportCommand(
				client,
				makeOpts({ command: "editor:export:nonexistent" }),
				noopProgress
			);
			expect(result.success).toBe(false);
			expect(result.error).toContain("Unknown export action");
		});

		it("unknown diagnostics action", async () => {
			const result = await handleGenerateExportCommand(
				client,
				makeOpts({ command: "editor:diagnostics:nonexistent" }),
				noopProgress
			);
			expect(result.success).toBe(false);
			expect(result.error).toContain("Unknown diagnostics action");
		});

		it("unknown mcp action", async () => {
			const result = await handleGenerateExportCommand(
				client,
				makeOpts({ command: "editor:mcp:nonexistent" }),
				noopProgress
			);
			expect(result.success).toBe(false);
			expect(result.error).toContain("Unknown mcp action");
		});

		it("unknown module falls through", async () => {
			const result = await handleGenerateExportCommand(
				client,
				makeOpts({ command: "editor:unknown:action" }),
				noopProgress
			);
			expect(result.success).toBe(false);
			expect(result.error).toContain("Unknown module");
		});
	});
});

// ---------------------------------------------------------------------------
// Analysis handlers — edge cases
// ---------------------------------------------------------------------------

describe("Analysis handlers — edge cases", () => {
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

	describe("unknown analyze action", () => {
		it("returns error for unknown action", async () => {
			const result = await handleAnalysisCommand(
				client,
				makeOpts({
					command: "editor:analyze:nonexistent",
					projectId: "p1",
				}),
				noopProgress
			);
			expect(result.success).toBe(false);
			expect(result.error).toContain("Unknown analyze action");
		});
	});

});
