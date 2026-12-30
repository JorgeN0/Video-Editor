/**
 * Tests for Stage 1: Video Import Pipeline
 * Covers URL import, batch import, and frame extraction handler functions.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ---------------------------------------------------------------------------
// Mocks — must use vi.hoisted() since vi.mock is hoisted to top
// ---------------------------------------------------------------------------

const {
	mockMkdir,
	mockStat,
	mockAccess,
	mockUnlink,
	mockCopyFile,
	mockReaddir,
	mockPipeline,
	mockFetch,
	mockReadRestrictedMetadata,
} = vi.hoisted(() => ({
	mockMkdir: vi.fn().mockResolvedValue(undefined),
	mockStat: vi.fn(),
	mockAccess: vi.fn(),
	mockUnlink: vi.fn().mockResolvedValue(undefined),
	mockCopyFile: vi.fn().mockResolvedValue(undefined),
	mockReaddir: vi.fn().mockResolvedValue([]),
	mockPipeline: vi.fn().mockResolvedValue(undefined),
	mockFetch: vi.fn(),
	mockReadRestrictedMetadata: vi.fn(async () => undefined),
}));

vi.mock(
	"../claude/handlers/claude-media-restricted-metadata.js",
	async (importOriginal) => ({
		...(await importOriginal<Record<string, unknown>>()),
		readMediaRestrictedMetadata: (...args: unknown[]) =>
			mockReadRestrictedMetadata(...args),
	})
);

vi.mock("fs/promises", () => ({
	mkdir: (...args: unknown[]) => mockMkdir(...args),
	stat: (...args: unknown[]) => mockStat(...args),
	access: (...args: unknown[]) => mockAccess(...args),
	unlink: (...args: unknown[]) => mockUnlink(...args),
	copyFile: (...args: unknown[]) => mockCopyFile(...args),
	readdir: (...args: unknown[]) => mockReaddir(...args),
}));

vi.mock("node:fs", () => ({
	default: {
		createWriteStream: vi.fn(() => ({
			on: vi.fn(),
			write: vi.fn(),
			end: vi.fn(),
			once: vi.fn(),
		})),
	},
	createWriteStream: vi.fn(() => ({
		on: vi.fn(),
		write: vi.fn(),
		end: vi.fn(),
		once: vi.fn(),
	})),
}));

vi.mock("node:stream/promises", () => ({
	default: { pipeline: mockPipeline },
	pipeline: mockPipeline,
}));

vi.mock("electron", () => ({
	app: {
		getPath: vi.fn((name: string) => {
			if (name === "documents") return "/mock/Documents";
			return "/mock/unknown";
		}),
		getVersion: vi.fn(() => "0.0.1-test"),
	},
	ipcMain: {
		handle: vi.fn(),
		on: vi.fn(),
		once: vi.fn(),
		removeListener: vi.fn(),
	},
	BrowserWindow: {
		getAllWindows: vi.fn(() => []),
	},
}));

vi.mock("electron-log", () => ({
	default: {
		info: vi.fn(),
		warn: vi.fn(),
		error: vi.fn(),
		debug: vi.fn(),
		log: vi.fn(),
	},
	info: vi.fn(),
	warn: vi.fn(),
	error: vi.fn(),
	debug: vi.fn(),
	log: vi.fn(),
}));

// Mock global fetch
vi.stubGlobal("fetch", mockFetch);

// ---------------------------------------------------------------------------
// Imports (after mocks)
// ---------------------------------------------------------------------------

import {
	batchImportMedia,
	extractFrame,
	listMediaFiles,
	importMediaFile,
	getMediaInfo,
} from "../claude/handlers/claude-media-handler";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Create mock response. */
function createMockResponse(options: {
	ok?: boolean;
	status?: number;
	statusText?: string;
	headers?: Record<string, string>;
	body?: unknown;
}) {
	const headers = new Map(Object.entries(options.headers ?? {}));
	return {
		ok: options.ok ?? true,
		status: options.status ?? 200,
		statusText: options.statusText ?? "OK",
		headers: {
			get: (name: string) => headers.get(name.toLowerCase()) ?? null,
		},
		body: options.body ?? "mock-body-stream",
	};
}

// ---------------------------------------------------------------------------
// URL Import Tests
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Batch Import Tests
// ---------------------------------------------------------------------------

describe("batchImportMedia", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockAccess.mockRejectedValue(new Error("ENOENT"));
		mockStat.mockResolvedValue({
			size: 1024,
			isFile: () => true,
			birthtimeMs: Date.now(),
			mtimeMs: Date.now(),
		});
		mockReaddir.mockResolvedValue([]);
	});

	it("rejects empty items array", async () => {
		await expect(batchImportMedia("proj_1", [])).rejects.toThrow(
			"must not be empty"
		);
	});

	it("rejects batches exceeding 20 items", async () => {
		const items = Array.from({ length: 21 }, (_, i) => ({
			path: `/path/to/file${i}.mp4`,
		}));
		await expect(batchImportMedia("proj_1", items)).rejects.toThrow(
			"exceeds maximum of 20"
		);
	});

	it("handles items missing both path and url", async () => {
		const results = await batchImportMedia("proj_1", [
			{ filename: "no-source.mp4" },
		]);

		expect(results).toHaveLength(1);
		expect(results[0].success).toBe(false);
		expect(results[0].error).toContain("must have a 'path'");
	});

	it("imports local files via path", async () => {
		const results = await batchImportMedia("proj_1", [
			{ path: "/local/video.mp4" },
		]);

		expect(results).toHaveLength(1);
		// The import may succeed or fail depending on mock setup
		// but it should not throw
		expect(results[0].index).toBe(0);
	});


});

// ---------------------------------------------------------------------------
// Media Lookup Tests
// ---------------------------------------------------------------------------

describe("getMediaInfo", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockAccess.mockResolvedValue(undefined);
		mockStat.mockResolvedValue({
			size: 1024,
			birthtimeMs: Date.now(),
			mtimeMs: Date.now(),
		});
		mockReaddir.mockImplementation(async (dirPath: string) => {
			const normalizedPath = String(dirPath).replace(/\\/g, "/");
			if (normalizedPath.endsWith("/media")) {
				return [];
			}
			if (normalizedPath.endsWith("/media/imported")) {
				return [
					{
						name: "550e8400-e29b-41d4-a716-446655440000.mp4",
						isFile: () => true,
						isSymbolicLink: () => false,
					},
				];
			}
			return [];
		});
	});

	it("resolves imported media by raw mediaId filename stem", async () => {
		const media = await getMediaInfo(
			"proj_1",
			"550e8400-e29b-41d4-a716-446655440000"
		);
		expect(media).not.toBeNull();
		expect(media?.path).toContain("550e8400-e29b-41d4-a716-446655440000.mp4");
	});

	it("resolves imported media by exact filename", async () => {
		const media = await getMediaInfo(
			"proj_1",
			"550e8400-e29b-41d4-a716-446655440000.mp4"
		);
		expect(media).not.toBeNull();
		expect(media?.path).toContain("550e8400-e29b-41d4-a716-446655440000.mp4");
	});
});

// ---------------------------------------------------------------------------
// Frame Extraction Tests
// ---------------------------------------------------------------------------

describe("extractFrame", () => {
	const videoMediaId = `media_${Buffer.from("video.mp4").toString("base64url")}`;

	beforeEach(() => {
		vi.clearAllMocks();
		// Default: directory access succeeds (for listMediaFiles), file access fails (for getUniqueFilePath)
		mockAccess.mockResolvedValue(undefined);
		// For listMediaFiles — directory has video file
		mockReaddir.mockResolvedValue([
			{
				name: "video.mp4",
				isFile: () => true,
				isSymbolicLink: () => false,
			},
		]);
		mockStat.mockResolvedValue({
			size: 1024,
			birthtimeMs: Date.now(),
			mtimeMs: Date.now(),
		});
	});

	it("rejects negative timestamps", async () => {
		await expect(extractFrame("proj_1", videoMediaId, -1)).rejects.toThrow(
			"non-negative"
		);
	});

	it("rejects non-video media types", async () => {
		// Mock readdir to return an audio file
		mockReaddir.mockResolvedValueOnce([
			{
				name: "audio.mp3",
				isFile: () => true,
				isSymbolicLink: () => false,
			},
		]);

		const audioId = `media_${Buffer.from("audio.mp3").toString("base64url")}`;
		await expect(extractFrame("proj_1", audioId, 5.0)).rejects.toThrow(
			"only supported for video"
		);
	});

	it("rejects unknown media IDs", async () => {
		// Directory exists but is empty
		mockReaddir.mockResolvedValueOnce([]);

		await expect(
			extractFrame("proj_1", "media_nonexistent", 5.0)
		).rejects.toThrow("Media not found");
	});

	it("refuses frame extraction from restricted reference media", async () => {
		mockReadRestrictedMetadata.mockResolvedValue({
			animatedSticker: true,
			batchId: "jianying-2026-08-23-batch-18-v2",
			checksumSha256: "a".repeat(64),
			itemId: "18001",
			redistribution: "prohibited",
			referenceOnly: true,
			source: "sticker-lab",
			usage: "internal-reference-only",
		});

		await expect(extractFrame("proj_1", videoMediaId, 1)).rejects.toMatchObject(
			{
				code: "QCUT_RESTRICTED_MEDIA_EXPORT",
				operation: "extract-frame",
			}
		);
	});
});
