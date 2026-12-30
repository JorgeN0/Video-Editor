/**
 * Media-related platform API namespace interfaces.
 * Audio, video, screenshot, screen recording, FFmpeg.
 *
 * @module @qcut/platform-core/types/media-api
 */

// ---------------------------------------------------------------------------
// Audio (temp files)
// ---------------------------------------------------------------------------

export interface PlatformAudioAPI {
	saveTemp(audioData: Uint8Array, filename: string): Promise<string>;
}

// ---------------------------------------------------------------------------
// Video (temp files + AI video)
// ---------------------------------------------------------------------------

export interface PlatformVideoAPI {
	saveTemp(
		videoData: Uint8Array,
		filename: string,
		sessionId?: string
	): Promise<string>;
	saveToDisk(options: {
		fileName: string;
		fileData: ArrayBuffer | Uint8Array;
		projectId: string;
		modelId?: string;
		metadata?: {
			width?: number;
			height?: number;
			duration?: number;
			fps?: number;
		};
	}): Promise<{
		success: boolean;
		localPath?: string;
		fileName?: string;
		fileSize?: number;
		filePath?: string;
		error?: string;
	}>;
	verifyFile(filePath: string): Promise<boolean>;
	deleteFile(filePath: string): Promise<boolean>;
	getProjectDir(projectId: string): Promise<string>;
}

// ---------------------------------------------------------------------------
// Screenshot
// ---------------------------------------------------------------------------

export interface PlatformScreenshotAPI {
	capture(options?: { fileName?: string }): Promise<{
		filePath: string;
		width: number;
		height: number;
		timestamp: number;
	}>;
	captureFullScreenToClipboard?(options?: { displayId?: number }): Promise<{
		width: number;
		height: number;
		timestamp: number;
	}>;
	listDisplays?(): Promise<
		Array<{
			id: number;
			label: string;
			width: number;
			height: number;
			isPrimary: boolean;
			isCurrent: boolean;
		}>
	>;
}

// ---------------------------------------------------------------------------
// Screen Recording
// ---------------------------------------------------------------------------

export interface PlatformScreenRecordingAPI {
	getSources(): Promise<
		Array<{
			id: string;
			name: string;
			type?: string;
			displayId?: string;
			isCurrentWindow?: boolean;
			thumbnail?: string;
		}>
	>;
	start(options?: {
		sourceId?: string;
		filePath?: string;
		fileName?: string;
		mimeType?: string;
	}): Promise<{
		sessionId: string;
		sourceId: string;
		sourceName: string;
		filePath: string;
		startedAt: number;
		mimeType: string | null;
	}>;
	appendChunk(options: {
		sessionId: string;
		chunk: Uint8Array;
	}): Promise<{ bytesWritten: number }>;
	stop(options?: { sessionId?: string; discard?: boolean }): Promise<{
		success: boolean;
		filePath: string | null;
		bytesWritten: number;
		durationMs: number;
		discarded: boolean;
	}>;
	getStatus(): Promise<{
		state: "idle" | "recording";
		recording: boolean;
		sessionId: string | null;
		sourceId: string | null;
		sourceName: string | null;
		filePath: string | null;
		bytesWritten: number;
		startedAt: number | null;
		durationMs: number;
		mimeType: string | null;
	}>;
	getCursorTelemetry?(videoPath: string): Promise<{
		version: 1;
		captureRect: { x: number; y: number; width: number; height: number };
		points: Array<{ t: number; x: number; y: number; p: boolean; c?: string }>;
	} | null>;
}

// ---------------------------------------------------------------------------
// FFmpeg
// ---------------------------------------------------------------------------

export interface PlatformVideoEnhancements {
	stabilization: number;
	denoise: number;
	clarity: number;
	upscale: 1 | 2 | 4;
	relight: number;
	beauty: number;
}

export interface PlatformVideoFramePreviewOptions {
	requestId: string;
	sourcePath: string;
	sourceTime: number;
	width: number;
	height: number;
	fps: number;
	fitMode: "cover" | "contain" | "fill";
	enhancements: PlatformVideoEnhancements;
}

export interface PlatformVideoFramePreviewResult {
	requestId: string;
	pngData: Uint8Array;
	cacheHit: boolean;
	sourceTime: number;
}

export interface PlatformVideoCompositionFramePreviewOptions {
	requestId: string;
	timelineTime: number;
	duration: number;
	width: number;
	height: number;
	fps: number;
	backgroundColor?: string;
	videoSources: unknown[];
	videoTransitions?: unknown[];
	imageSources?: unknown[];
	stickerSources?: unknown[];
	textAssLayers?: unknown[];
	textRasterLayers?: unknown[];
}

export interface PlatformVideoCompositionFramePreviewResult {
	requestId: string;
	pngData: Uint8Array;
	cacheHit: boolean;
	timelineTime: number;
}

export interface PlatformVideoPreviewProxyOptions {
	requestId: string;
	sourcePath: string;
	sourceStart: number;
	sourceDuration: number;
	width: number;
	height: number;
	fps: number;
	enhancements: PlatformVideoEnhancements;
}

/** A video's alpha facts and, when the browser cannot decode its alpha, the proxy it plays from. */
export interface PlatformAlphaPlaybackProxyResult {
	alpha: {
		codec: string;
		pixelFormat: string;
		alphaMode: number;
		hasAlpha: boolean;
		decoder?: string;
	} | null;
	proxyPath?: string;
}

export interface PlatformVideoPreviewProxyResult {
	requestId: string;
	proxyUrl: string;
	cacheKey: string;
	cacheHit: boolean;
	sourceStart: number;
	duration: number;
	width: number;
	height: number;
	fileSize: number;
}

export interface PlatformVideoPreviewProxyProgress {
	requestId: string;
	progress: number;
	processedSeconds: number;
	duration: number;
}

export interface PlatformVideoPreviewProxyCacheStats {
	cacheDir: string;
	entryCount: number;
	totalBytes: number;
	maxBytes: number;
	maxEntries: number;
}

export interface PlatformVideoPreviewProxyCacheClearResult
	extends PlatformVideoPreviewProxyCacheStats {
	removedEntries: number;
	removedBytes: number;
}

export interface PlatformAudioWaveformOptions {
	sourcePath: string;
	duration: number;
	peakCount?: number;
	band?: "bass" | "mid" | "treble" | "full";
}

export interface PlatformAudioWaveformResult {
	duration: number;
	values: Float32Array;
	cacheHit: boolean;
}

export interface PlatformFFmpegAPI {
	createExportSession(): Promise<{ sessionId: string; framesDir: string }>;
	saveFrame(data: {
		sessionId: string;
		frameNumber: number;
		imageData: Uint8Array;
	}): Promise<{ success: boolean; error?: string }>;
	exportVideoCLI(options: Record<string, unknown>): Promise<{
		success: boolean;
		outputPath?: string;
		outputFile?: string;
		error?: string;
	}>;
	readOutputFile(path: string): Promise<ArrayBuffer | null>;
	cleanupExportSession(sessionId: string): Promise<boolean>;
	openFramesFolder(sessionId: string): Promise<void>;
	extractAudio(options: {
		videoPath: string;
		format?: string;
	}): Promise<{ audioPath: string; fileSize: number }>;
	extractAudioWaveform(
		options: PlatformAudioWaveformOptions
	): Promise<PlatformAudioWaveformResult>;
	exportAudioCLI(options: {
		outputPath: string;
		duration: number;
		audioFiles: Array<{
			path: string;
			startTime: number;
			volume?: number;
			sourceGain?: number;
			trimStart?: number;
			duration?: number;
		}>;
		bitrate: number;
		sampleRate: number;
		channels?: 1 | 2;
		/** Clip crossfades per track, as the video export takes them. */
		audioCrossfades?: unknown[];
		/** The project mix (track, bus and master settings). */
		audioMixConfig?: unknown;
	}): Promise<{ outputPath: string; fileSize: number }>;
	convertVideoToGif(options: {
		sessionId: string;
		inputPath: string;
		width: number;
		height: number;
		fps: number;
		loop: boolean;
		quality: number;
	}): Promise<{ outputPath: string; fileSize: number }>;
	saveStickerForExport(data: {
		sessionId: string;
		stickerId: string;
		imageData: Uint8Array;
		format?: string;
	}): Promise<{ success: boolean; path?: string; error?: string }>;
	saveEffectSequenceFrame(data: {
		sessionId: string;
		sequenceId: string;
		frameIndex: number;
		imageData: Uint8Array;
		extension?: string;
	}): Promise<{
		success: boolean;
		path?: string;
		patternPath?: string;
		error?: string;
	}>;
	processFrame(options: {
		sessionId: string;
		inputFrameName: string;
		outputFrameName: string;
		filterChain: string;
	}): Promise<void>;
	renderVideoFramePreview(
		options: PlatformVideoFramePreviewOptions
	): Promise<PlatformVideoFramePreviewResult>;
	renderVideoCompositionFramePreview(
		options: PlatformVideoCompositionFramePreviewOptions
	): Promise<PlatformVideoCompositionFramePreviewResult>;
	cancelVideoFramePreview(requestId: string): Promise<boolean>;
	renderVideoPreviewProxy(
		options: PlatformVideoPreviewProxyOptions
	): Promise<PlatformVideoPreviewProxyResult>;
	cancelVideoPreviewProxy(requestId: string): Promise<boolean>;
	/** Alpha facts of a video file and its browser-playable proxy, if it needs one. */
	ensureAlphaPlaybackProxy?(options: {
		sourcePath: string;
	}): Promise<PlatformAlphaPlaybackProxyResult>;
	onVideoPreviewProxyProgress(
		callback: (progress: PlatformVideoPreviewProxyProgress) => void
	): () => void;
	getVideoPreviewProxyCacheStats(): Promise<PlatformVideoPreviewProxyCacheStats>;
	clearVideoPreviewProxyCache(): Promise<PlatformVideoPreviewProxyCacheClearResult>;
	validateFilterChain(filterChain: string): Promise<boolean>;
	getFFmpegResourcePath(filename: string): Promise<string>;
	checkFFmpegResource(filename: string): Promise<boolean>;
	getPath(): Promise<string>;
	checkHealth(): Promise<{
		ffmpegOk: boolean;
		ffprobeOk: boolean;
		ffmpegVersion: string;
		ffprobeVersion: string;
		ffmpegPath: string;
		ffprobePath: string;
		errors: string[];
	}>;
}
