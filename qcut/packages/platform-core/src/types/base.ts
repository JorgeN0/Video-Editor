/**
 * Shared primitive types and capability enum for platform API.
 *
 * @module @qcut/platform-core/types/base
 */

// ---------------------------------------------------------------------------
// Shared primitive types
// ---------------------------------------------------------------------------

export type ThemeSource = "system" | "light" | "dark";

export interface FileDialogFilter {
	name: string;
	extensions: string[];
}

export interface FileInfo {
	name: string;
	path: string;
	size: number;
	isDirectory: boolean;
	modifiedAt: number;
	createdAt: number;
}

export interface SaveBlobResult {
	success: boolean;
	filePath?: string;
	canceled?: boolean;
	error?: string;
}

// ---------------------------------------------------------------------------
// Capability detection
// ---------------------------------------------------------------------------

/** Every platform capability that adapters may or may not support. */
export enum PlatformCapability {
	/** Native file system access (open/save dialogs, direct path read/write) */
	FileSystem = "filesystem",
	/** Persistent key-value storage */
	Storage = "storage",
	/** Theme detection and switching */
	Theme = "theme",
	/** Temporary audio file management */
	AudioTemp = "audio-temp",
	/** Temporary video file management and AI video save */
	VideoTemp = "video-temp",
	/** Screenshot capture */
	Screenshot = "screenshot",
	/** Screen recording (source selection, start/stop) */
	ScreenRecording = "screen-recording",
	/** FFmpeg operations (export, frame processing, health checks) */
	FFmpeg = "ffmpeg",
	/** Shell operations (open folder, open URL) */
	Shell = "shell",
	/** PTY terminal sessions */
	Pty = "pty",
	/** MCP app bridge */
	Mcp = "mcp",
	/** Skills management */
	Skills = "skills",
	/** Media import with symlinks */
	MediaImport = "media-import",
	/** Project folder management */
	ProjectFolder = "project-folder",
	/** Project JSON persistence */
	ProjectJson = "project-json",
	/** Claude editor integration */
	Claude = "claude",
	/** Remotion folder import/bundle */
	RemotionFolder = "remotion-folder",
	/** HyperFrames HTML import, preview, and deterministic rendering */
	Hyperframes = "hyperframes",
	/** Command-line launcher */
	Updates = "updates",
	/** AI filler word analysis */
	FillerAnalysis = "filler-analysis",
	/** File path resolution from File objects */
	FilePathResolution = "file-path-resolution",
	/** Private, local-only Sticker Lab reference discovery and verified reads */
	StickerLabLocalReferences = "sticker-lab-local-references",
}
