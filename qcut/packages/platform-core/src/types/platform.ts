/**
 * Root PlatformAPI interface — the unified contract that adapters implement.
 *
 * @module @qcut/platform-core/types/platform
 */

import type { PlatformCapability } from "./base.js";
import type {
	PlatformFilesAPI,
	PlatformStorageAPI,
	PlatformThemeAPI,
	PlatformShellAPI,
} from "./core-api.js";
import type {
	PlatformAudioAPI,
	PlatformVideoAPI,
	PlatformScreenshotAPI,
	PlatformScreenRecordingAPI,
	PlatformFFmpegAPI,
} from "./media-api.js";
import type {
	PlatformPtyAPI,
	PlatformMcpAPI,
	PlatformSkillsAPI,
	PlatformMediaImportAPI,
	PlatformProjectFolderAPI,
	PlatformProjectJsonAPI,
	PlatformRemotionFolderAPI,
	PlatformRemotionAPI,
	PlatformHyperframesAPI,
	PlatformUpdatesAPI,
	PlatformFillerAnalysisAPI,
} from "./integration-api.js";
import type { PlatformClaudeAPI } from "./claude-api.js";
import type { PlatformStickerLabAPI } from "./sticker-lab-api.js";

/**
 * The unified platform API contract.
 *
 * Platform adapters implement this interface:
 * - `platform-desktop`: wraps window.electronAPI (full capability)
 * - `platform-web`: browser APIs + stubs (Offcut Lite)
 *
 * Capabilities that an adapter does not support should throw
 * `PlatformUnsupportedError` or return graceful fallback values.
 */
export interface PlatformAPI extends PlatformFillerAnalysisAPI {
	/** Platform identifier */
	readonly platform: "desktop" | "web" | "ios";

	/** Whether running in Electron context */
	readonly isElectron: boolean;

	/** Check if a capability is available on this platform */
	hasCapability(cap: PlatformCapability): boolean;

	/** Resolve native file path from a File object (Electron webUtils) */
	getPathForFile(file: File): string;

	// -- Core namespaces --
	files: PlatformFilesAPI;
	storage: PlatformStorageAPI;
	theme: PlatformThemeAPI;
	shell: PlatformShellAPI;

	// -- Media namespaces --
	audio: PlatformAudioAPI;
	video: PlatformVideoAPI;
	screenshot: PlatformScreenshotAPI;
	screenRecording: PlatformScreenRecordingAPI;
	ffmpeg: PlatformFFmpegAPI;

	// -- Integration namespaces --
	pty: PlatformPtyAPI;
	mcp: PlatformMcpAPI;
	skills: PlatformSkillsAPI;
	mediaImport: PlatformMediaImportAPI;
	projectFolder: PlatformProjectFolderAPI;
	projectJson: PlatformProjectJsonAPI;
	remotionFolder: PlatformRemotionFolderAPI;
	remotion?: PlatformRemotionAPI;
	hyperframes: PlatformHyperframesAPI;
	updates: PlatformUpdatesAPI;
	stickerLab: PlatformStickerLabAPI;

	// -- Claude (optional — desktop-only in Offcut Lite) --
	claude?: PlatformClaudeAPI;
}
