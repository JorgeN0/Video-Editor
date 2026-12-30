// @vitest-environment node
/**
 * Tests for claude-analyze-handler.ts
 * Validates the local scene detection IPC.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

vi.mock("electron", () => ({
	app: {
		getPath: vi.fn((name: string) => {
			if (name === "documents") return "/mock/Documents";
			return "/mock/unknown";
		}),
		getVersion: vi.fn(() => "0.0.1-test"),
		isPackaged: false,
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

const { mockExistsSync } = vi.hoisted(() => ({
	mockExistsSync: vi.fn(() => true),
}));
const { mockDetectScenes } = vi.hoisted(() => ({
	mockDetectScenes: vi.fn(async () => ({
		scenes: [
			{ timestamp: 0, confidence: 1 },
			{ timestamp: 2.5, confidence: 0.8 },
		],
		totalScenes: 2,
		averageShotDuration: 2.5,
	})),
}));

vi.mock("fs", async (importOriginal) => {
	const actual = await importOriginal<typeof import("fs")>();
	return {
		...actual,
		default: {
			...actual,
			existsSync: mockExistsSync,
			mkdirSync: vi.fn(),
			readdirSync: vi.fn(() => []),
			readFileSync: vi.fn(() => ""),
		},
		existsSync: mockExistsSync,
		mkdirSync: vi.fn(),
		readdirSync: vi.fn(() => []),
		readFileSync: vi.fn(() => ""),
	};
});

vi.mock("node:fs", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs")>();
	return {
		...actual,
		default: {
			...actual,
			existsSync: mockExistsSync,
			mkdirSync: vi.fn(),
			readdirSync: vi.fn(() => []),
			readFileSync: vi.fn(() => ""),
		},
		existsSync: mockExistsSync,
		mkdirSync: vi.fn(),
		readdirSync: vi.fn(() => []),
		readFileSync: vi.fn(() => ""),
	};
});

vi.mock("../claude/handlers/claude-scene-handler", () => ({
	detectScenes: mockDetectScenes,
}));

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

import { ipcMain } from "electron";
import { setupClaudeAnalyzeIPC } from "../claude/handlers/claude-analyze-handler";

describe("scene detection IPC", () => {
	it("forwards typed scene detection requests to the native detector", async () => {
		vi.clearAllMocks();
		setupClaudeAnalyzeIPC();
		const registration = vi
			.mocked(ipcMain.handle)
			.mock.calls.find(([channel]) => channel === "claude:analyze:scenes");
		expect(registration).toBeDefined();
		const handler = registration?.[1] as (
			event: unknown,
			projectId: string,
			request: { mediaId: string; threshold?: number }
		) => Promise<unknown>;
		const result = await handler({}, "project-1", {
			mediaId: "media-1",
			threshold: 0.35,
		});

		expect(mockDetectScenes).toHaveBeenCalledWith("project-1", {
			mediaId: "media-1",
			threshold: 0.35,
		});
		expect(result).toEqual(
			expect.objectContaining({ totalScenes: 2, averageShotDuration: 2.5 })
		);
	});
});

