import { describe, it, expect } from "vitest";
import { PlatformCapability } from "../types/base.js";
import type { PlatformAPI } from "../types/platform.js";
import type {
	PlatformAudioAPI,
	PlatformVideoAPI,
	PlatformScreenshotAPI,
	PlatformPtyAPI,
	PlatformSkillsAPI,
	PlatformMediaImportAPI,
	PlatformProjectFolderAPI,
	PlatformRemotionFolderAPI,
	PlatformUpdatesAPI,
	PlatformMcpAPI,
	PlatformProjectJsonAPI,
	PlatformStickerLabAPI,
} from "../index.js";
import type { PlatformClaudeAPI } from "../types/claude-api.js";

describe("PlatformAPI type completeness", () => {
	it("PlatformCapability has all expected values", () => {
		const caps = Object.values(PlatformCapability);
		expect(caps).toContain("filesystem");
		expect(caps).toContain("storage");
		expect(caps).toContain("theme");
		expect(caps).toContain("audio-temp");
		expect(caps).toContain("video-temp");
		expect(caps).toContain("screenshot");
		expect(caps).toContain("screen-recording");
		expect(caps).toContain("ffmpeg");
		expect(caps).toContain("shell");
		expect(caps).toContain("pty");
		expect(caps).toContain("mcp");
		expect(caps).toContain("skills");
		expect(caps).toContain("media-import");
		expect(caps).toContain("project-folder");
		expect(caps).toContain("project-json");
		expect(caps).toContain("claude");
		expect(caps).toContain("remotion-folder");
		expect(caps).toContain("hyperframes");
		expect(caps).toContain("updates");
		expect(caps).toContain("filler-analysis");
		expect(caps).toContain("file-path-resolution");
		expect(caps).toContain("sticker-lab-local-references");
		expect(caps.length).toBe(22);
	});

	it("PlatformAPI has all expected namespace properties", () => {
		// Compile-time check: this function typechecks that PlatformAPI
		// has all the expected properties. If any are missing, TS errors.
		const namespaceKeys: Array<keyof PlatformAPI> = [
			"platform",
			"isElectron",
			"hasCapability",
			"getPathForFile",
			"analyzeFillers",
			"files",
			"storage",
			"theme",
			"shell",
			"audio",
			"video",
			"screenshot",
			"screenRecording",
			"ffmpeg",
			"pty",
			"mcp",
			"skills",
			"mediaImport",
			"projectFolder",
			"projectJson",
			"remotionFolder",
			"updates",
			"stickerLab",
			"claude",
		];
		expect(namespaceKeys.length).toBe(24);
	});

	it("all new namespace types are importable", () => {
		// Compile-time verification that these types exist
		const typeCheck: {
			audio?: PlatformAudioAPI;
			video?: PlatformVideoAPI;
			screenshot?: PlatformScreenshotAPI;
			pty?: PlatformPtyAPI;
			mcp?: PlatformMcpAPI;
			skills?: PlatformSkillsAPI;
			mediaImport?: PlatformMediaImportAPI;
			projectFolder?: PlatformProjectFolderAPI;
			projectJson?: PlatformProjectJsonAPI;
			remotionFolder?: PlatformRemotionFolderAPI;
			updates?: PlatformUpdatesAPI;
			stickerLab?: PlatformStickerLabAPI;
			claude?: PlatformClaudeAPI;
		} = {};
		expect(typeCheck).toBeDefined();
	});
});
