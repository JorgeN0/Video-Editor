import { vi } from "vitest";
import type { ElectronAPI } from "@/types/electron";

/**
 * Complete mock of Electron API matching useElectron hook
 */
export const mockElectronAPI: ElectronAPI = {
	// System info
	platform: "win32",
	isElectron: true,

	// File operations
	openFileDialog: vi.fn().mockResolvedValue({
		canceled: false,
		filePaths: ["/path/to/file.mp4"],
	}),
	openMultipleFilesDialog: vi.fn().mockResolvedValue({
		canceled: false,
		filePaths: ["/path/to/file1.mp4", "/path/to/file2.jpg"],
	}),
	saveFileDialog: vi.fn().mockResolvedValue({
		canceled: false,
		filePath: "/path/to/save.mp4",
	}),
	readFile: vi.fn().mockResolvedValue(Buffer.from([1, 2, 3])),
	writeFile: vi.fn().mockResolvedValue({ success: true }),
	saveBlob: vi.fn().mockResolvedValue({
		success: true,
		filePath: "/path/to/saved/file.mp4",
	}),
	getPathForFile: vi.fn().mockReturnValue("/mock/path/to/file"),
	getFileInfo: vi.fn().mockResolvedValue({
		size: 1024,
		created: new Date(),
		modified: new Date(),
		isFile: true,
		isDirectory: false,
	}),

	// Storage operations
	storage: {
		save: vi.fn().mockResolvedValue(undefined),
		load: vi.fn().mockResolvedValue(null),
		remove: vi.fn().mockResolvedValue(undefined),
		list: vi.fn().mockResolvedValue([]),
		clear: vi.fn().mockResolvedValue(undefined),
	},

	// Audio operations
	audio: {
		saveTemp: vi.fn().mockResolvedValue("/tmp/audio-temp.mp3"),
		inspectLocalRuntime: vi.fn().mockResolvedValue({
			runtimeId: "qcut-ffmpeg-audio-v1",
			version: 1,
			provider: "qcut",
			independentFromJianying: true,
			cacheDirectory: "/tmp/qcut-audio-derived-v1",
			modelCacheDirectory: "/tmp/qcut-audio-models-v1",
			features: [],
		}),
		processLocal: vi.fn(),
		getLocalCacheStats: vi.fn().mockResolvedValue({
			cacheDirectory: "/tmp/qcut-audio-derived-v1",
			entryCount: 0,
			totalBytes: 0,
			maxBytes: 0,
			maxEntries: 0,
		}),
		clearLocalCache: vi.fn().mockResolvedValue({
			cacheDirectory: "/tmp/qcut-audio-derived-v1",
			entryCount: 0,
			totalBytes: 0,
			maxBytes: 0,
			maxEntries: 0,
			removedEntries: 0,
			removedBytes: 0,
		}),
	},

	// Generic IPC invoke method
	invoke: vi.fn().mockResolvedValue(undefined),

	// FFmpeg operations
	ffmpeg: {
		createExportSession: vi.fn().mockResolvedValue({
			sessionId: "test-session",
			frameDir: "/tmp/frames",
			outputDir: "/tmp/output",
		}),
		saveFrame: vi.fn().mockResolvedValue("frame-001.png"),
		saveStickerForExport: vi.fn().mockResolvedValue({
			success: true,
			path: "/tmp/sticker.png",
		}),
		saveEffectSequenceFrame: vi.fn().mockResolvedValue({
			success: true,
			path: "/tmp/effect-sequences/seq/f_00000.png",
			patternPath: "/tmp/effect-sequences/seq/f_%05d.png",
		}),
		exportVideoCLI: vi.fn().mockResolvedValue({
			success: true,
			outputFile: "output.mp4",
		}),
		readOutputFile: vi.fn().mockResolvedValue(Buffer.from([1, 2, 3])),
		cleanupExportSession: vi.fn().mockResolvedValue(undefined),
		validateFilterChain: vi.fn().mockResolvedValue(true),
		processFrame: vi.fn().mockResolvedValue(undefined),
		renderVideoFramePreview: vi.fn().mockResolvedValue({
			requestId: "preview-request",
			pngData: new Uint8Array([137, 80, 78, 71]),
			cacheHit: false,
			sourceTime: 0,
		}),
		renderVideoCompositionFramePreview: vi.fn().mockResolvedValue({
			requestId: "composition-preview-request",
			pngData: new Uint8Array([137, 80, 78, 71]),
			cacheHit: false,
			timelineTime: 0,
		}),
		cancelVideoFramePreview: vi.fn().mockResolvedValue(false),
		renderVideoPreviewProxy: vi.fn().mockResolvedValue({
			requestId: "proxy-request",
			proxyUrl: "app://video-preview-proxy/proxy.mp4",
			cacheKey: "proxy-cache-key",
			cacheHit: false,
			sourceStart: 0,
			duration: 5,
			width: 960,
			height: 540,
			fileSize: 4096,
		}),
		cancelVideoPreviewProxy: vi.fn().mockResolvedValue(false),
		ensureAlphaPlaybackProxy: vi.fn().mockResolvedValue({ alpha: null }),
		getVideoPreviewProxyCacheStats: vi.fn().mockResolvedValue({
			cacheDir: "/tmp/qcut-video-preview-proxy",
			entryCount: 0,
			totalBytes: 0,
			maxBytes: 2 * 1024 * 1024 * 1024,
			maxEntries: 80,
		}),
		clearVideoPreviewProxyCache: vi.fn().mockResolvedValue({
			cacheDir: "/tmp/qcut-video-preview-proxy",
			entryCount: 0,
			totalBytes: 0,
			maxBytes: 2 * 1024 * 1024 * 1024,
			maxEntries: 80,
			removedEntries: 0,
			removedBytes: 0,
		}),
		onVideoPreviewProxyProgress: vi.fn().mockReturnValue(() => {}),
		extractAudio: vi.fn().mockResolvedValue({
			audioPath: "/tmp/audio.mp3",
			fileSize: 1024,
		}),
		extractAudioWaveform: vi.fn().mockResolvedValue({
			duration: 1,
			values: new Float32Array([0, 0.5, 1]),
			cacheHit: false,
		}),
		exportAudioCLI: vi.fn().mockResolvedValue({
			outputPath: "/tmp/audio.mp3",
			fileSize: 1024,
		}),
		convertVideoToGif: vi.fn().mockResolvedValue({
			outputPath: "/tmp/output.gif",
			fileSize: 2048,
		}),
		getPath: vi.fn().mockResolvedValue("/usr/bin/ffmpeg"),
		assFontMetrics: vi.fn(async () => []),
		checkHealth: vi.fn().mockResolvedValue({
			ffmpegOk: true,
			ffprobeOk: true,
			ffmpegVersion: "6.1.1",
			ffprobeVersion: "6.1.1",
			ffmpegPath: "/usr/bin/ffmpeg",
			ffprobePath: "/usr/bin/ffprobe",
			errors: [],
		}),
	},

	// Shell operations
	shell: {
		showItemInFolder: vi.fn().mockResolvedValue(undefined),
		openExternal: vi.fn().mockResolvedValue(undefined),
	},

	appMaintenance: {
		getStorageInfo: vi.fn().mockResolvedValue({
			drafts: "/mock/userData/projects",
			projects: "/mock/Documents/Offcut/Projects",
			recordings: "/mock/Movies/Offcut Recordings",
			exports: "/mock/Documents/Offcut/Exports",
		}),
		getCacheStats: vi.fn().mockResolvedValue({ totalBytes: 0, entries: [] }),
		clearCaches: vi.fn().mockResolvedValue({ freedBytes: 0 }),
	},

	// PTY operations
	pty: {
		spawn: vi.fn().mockResolvedValue({
			success: true,
			sessionId: "test-pty-session",
		}),
		write: vi.fn().mockResolvedValue({ success: true }),
		resize: vi.fn().mockResolvedValue({ success: true }),
		kill: vi.fn().mockResolvedValue({ success: true }),
		killAll: vi.fn().mockResolvedValue({ success: true }),
		onData: vi.fn(),
		onExit: vi.fn(),
		removeListeners: vi.fn(),
	},

	// Wallpaper operations
	wallpapers: {
		list: vi.fn().mockResolvedValue([]),
		upload: vi.fn().mockResolvedValue({
			id: "test-wallpaper",
			name: "test-wallpaper",
			path: "/tmp/wallpapers/test-wallpaper.jpg",
		}),
		delete: vi.fn().mockResolvedValue(true),
		pick: vi.fn().mockResolvedValue("/tmp/test-wallpaper.jpg"),
	},

	// Media import operations (symlink with copy fallback)
	mediaImport: {
		import: vi.fn().mockResolvedValue({
			success: true,
			targetPath: "/path/to/project/media/imported/media-123.mp4",
			importMethod: "symlink" as const,
			originalPath: "/path/to/original/video.mp4",
			fileSize: 1_024_000,
		}),
		save: vi.fn().mockResolvedValue({
			success: true,
			targetPath: "/path/to/project/media/imported/media-123.wav",
		}),
		validateSymlink: vi.fn().mockResolvedValue(true),
		locateOriginal: vi.fn().mockResolvedValue("/path/to/original/video.mp4"),
		relinkMedia: vi.fn().mockResolvedValue({
			success: true,
			targetPath: "/path/to/project/media/imported/media-123.mp4",
			importMethod: "symlink" as const,
			originalPath: "/path/to/new/video.mp4",
			fileSize: 1_024_000,
		}),
		remove: vi.fn().mockResolvedValue(undefined),
		checkSymlinkSupport: vi.fn().mockResolvedValue(true),
		getMediaPath: vi.fn().mockResolvedValue("/path/to/project/media/imported"),
	},
};

/**
 * Setup mock Electron API in window
 */
export function setupElectronMock() {
	window.electronAPI = mockElectronAPI;
	return () => {
		Reflect.deleteProperty(window, "electronAPI");
	};
}

/**
 * Mock for non-Electron environment
 */
export const mockNonElectronAPI = {
	isElectron: false,
};
