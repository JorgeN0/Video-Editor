/**
 * Desktop (Electron) platform adapter.
 *
 * Thin wrapper that delegates all calls to `window.electronAPI`.
 * This adapter provides the full capability set.
 *
 * @module @qcut/platform-desktop
 */

import {
	PlatformCapability,
	isPlatformCapable,
	type PlatformAPI,
	type PlatformAudioWaveformOptions,
	type PlatformClaudeAPI,
	type PlatformMediaImportAPI,
	type PlatformVideoCompositionFramePreviewOptions,
	type PlatformStickerLabAPI,
} from "@qcut/platform-core";

/** Get the electronAPI from window, throwing if unavailable. */
function api(): any {
	if (!window.electronAPI) {
		throw new Error("window.electronAPI is not available");
	}
	return window.electronAPI;
}

// ---------------------------------------------------------------------------
// Namespace adapters — thin pass-through to window.electronAPI
// ---------------------------------------------------------------------------

const filesAdapter = {
	openFileDialog: () => api().openFileDialog(),
	openMultipleFilesDialog: () => api().openMultipleFilesDialog(),
	saveFileDialog: (name?: any, filters?: any) =>
		api().saveFileDialog(name, filters),
	readFile: (p: any) => api().readFile(p),
	writeFile: (p: any, d: any) => api().writeFile(p, d),
	saveBlob: (d: any, name?: any) => api().saveBlob(d, name),
	getFileInfo: (p: any) => api().getFileInfo(p),
};

const storageAdapter = {
	save: (k: any, d: any) => api().storage.save(k, d),
	load: (k: any) => api().storage.load(k),
	remove: (k: any) => api().storage.remove(k),
	list: () => api().storage.list(),
	clear: () => api().storage.clear(),
};

const themeAdapter = {
	get: () => api().theme.get(),
	set: (t: any) => api().theme.set(t),
	toggle: () => api().theme.toggle(),
	isDark: () => api().theme.isDark(),
};

const shellAdapter = {
	showItemInFolder: (p: any) => api().shell.showItemInFolder(p),
	openExternal: (u: any) => api().shell.openExternal(u),
};

const audioAdapter = {
	saveTemp: (d: any, f: any) => api().audio.saveTemp(d, f),
};

const videoAdapter = {
	saveTemp: (d: any, f: any, s?: any) => api().video.saveTemp(d, f, s),
	saveToDisk: (o: any) => api().video.saveToDisk(o),
	verifyFile: (p: any) => api().video.verifyFile(p),
	deleteFile: (p: any) => api().video.deleteFile(p),
	getProjectDir: (id: any) => api().video.getProjectDir(id),
};

const screenshotAdapter = {
	capture: (o?: any) => api().screenshot.capture(o),
	captureFullScreenToClipboard: (options?: { displayId?: number }) => {
		const capture = api().screenshot.captureFullScreenToClipboard;
		if (!capture) {
			throw new Error("Full-screen screenshot requires an app restart");
		}
		return capture(options);
	},
	listDisplays: () => {
		const list = api().screenshot.listDisplays;
		if (!list) {
			throw new Error("Display listing requires an app restart");
		}
		return list();
	},
};

const screenRecordingAdapter = {
	getSources: () => api().screenRecording.getSources(),
	start: (o?: any) => api().screenRecording.start(o),
	appendChunk: (o: any) => api().screenRecording.appendChunk(o),
	stop: (o?: any) => api().screenRecording.stop(o),
	getStatus: () => api().screenRecording.getStatus(),
	getCursorTelemetry: (videoPath: string) =>
		api().screenRecording.getCursorTelemetry(videoPath),
};

const ffmpegAdapter = {
	createExportSession: () => api().ffmpeg.createExportSession(),
	saveFrame: (d: any) => api().ffmpeg.saveFrame(d),
	exportVideoCLI: (o: any) => api().ffmpeg.exportVideoCLI(o),
	readOutputFile: (p: any) => api().ffmpeg.readOutputFile(p),
	cleanupExportSession: (id: any) => api().ffmpeg.cleanupExportSession(id),
	openFramesFolder: (id: any) => api().ffmpeg.openFramesFolder(id),
	extractAudio: (o: any) => api().ffmpeg.extractAudio(o),
	extractAudioWaveform: (options: PlatformAudioWaveformOptions) =>
		api().ffmpeg.extractAudioWaveform(options),
	exportAudioCLI: (o: any) => api().ffmpeg.exportAudioCLI(o),
	convertVideoToGif: (o: any) => api().ffmpeg.convertVideoToGif(o),
	saveStickerForExport: (d: any) => api().ffmpeg.saveStickerForExport(d),
	saveEffectSequenceFrame: (d: {
		sessionId: string;
		sequenceId: string;
		frameIndex: number;
		imageData: Uint8Array;
		extension?: string;
	}) => api().ffmpeg.saveEffectSequenceFrame(d),
	processFrame: (o: any) => api().ffmpeg.processFrame(o),
	renderVideoFramePreview: (o: any) => api().ffmpeg.renderVideoFramePreview(o),
	renderVideoCompositionFramePreview: (
		options: PlatformVideoCompositionFramePreviewOptions
	) => api().ffmpeg.renderVideoCompositionFramePreview(options),
	cancelVideoFramePreview: (id: any) =>
		api().ffmpeg.cancelVideoFramePreview(id),
	renderVideoPreviewProxy: (o: any) => api().ffmpeg.renderVideoPreviewProxy(o),
	cancelVideoPreviewProxy: (id: any) =>
		api().ffmpeg.cancelVideoPreviewProxy(id),
	ensureAlphaPlaybackProxy: (options: { sourcePath: string }) =>
		api().ffmpeg.ensureAlphaPlaybackProxy(options),
	getVideoPreviewProxyCacheStats: () =>
		api().ffmpeg.getVideoPreviewProxyCacheStats(),
	clearVideoPreviewProxyCache: () => api().ffmpeg.clearVideoPreviewProxyCache(),
	onVideoPreviewProxyProgress: (cb: any) =>
		api().ffmpeg.onVideoPreviewProxyProgress(cb),
	validateFilterChain: (f: any) => api().ffmpeg.validateFilterChain(f),
	getFFmpegResourcePath: (f: any) => api().ffmpeg.getFFmpegResourcePath(f),
	checkFFmpegResource: (f: any) => api().ffmpeg.checkFFmpegResource(f),
	getPath: () => api().ffmpeg.getPath(),
	checkHealth: () => api().ffmpeg.checkHealth(),
};

const ptyAdapter = {
	spawn: (o?: any) => api().pty.spawn(o),
	write: (id: any, d: any) => api().pty.write(id, d),
	resize: (id: any, c: any, r: any) => api().pty.resize(id, c, r),
	kill: (id: any) => api().pty.kill(id),
	killAll: () => api().pty.killAll(),
	onData: (cb: any) => api().pty.onData(cb),
	onExit: (cb: any) => api().pty.onExit(cb),
	removeListeners: () => api().pty.removeListeners(),
};

const mcpAdapter = {
	onAppHtml: (cb: any) => api().mcp?.onAppHtml(cb),
	removeListeners: () => api().mcp?.removeListeners(),
};

const skillsAdapter = {
	list: (id: any) => api().skills.list(id),
	import: (id: any, p: any) => api().skills.import(id, p),
	delete: (id: any, s: any) => api().skills.delete(id, s),
	getContent: (id: any, s: any, f: any) => api().skills.getContent(id, s, f),
	browse: () => api().skills.browse(),
	getPath: (id: any) => api().skills.getPath(id),
	scanGlobal: () => api().skills.scanGlobal(),
	syncForClaude: (id: any) => api().skills.syncForClaude(id),
};

const mediaImportAdapter: PlatformMediaImportAPI = {
	import: (o: Record<string, unknown>) => api().mediaImport.import(o),
	save: (o) => api().mediaImport.save(o),
	validateSymlink: (p: string) => api().mediaImport.validateSymlink(p),
	locateOriginal: (p: string) => api().mediaImport.locateOriginal(p),
	relinkMedia: (id: string, m: string, p: string) =>
		api().mediaImport.relinkMedia(id, m, p),
	remove: (id: string, m: string) => api().mediaImport.remove(id, m),
	checkSymlinkSupport: () => api().mediaImport.checkSymlinkSupport(),
	getMediaPath: (id: string) => api().mediaImport.getMediaPath(id),
};

const stickerLabAdapter: PlatformStickerLabAPI = {
	discoverLocalReferences: ({ rootPath }) =>
		api().stickerLab.discoverLocalReferences({
			...(rootPath === undefined ? {} : { rootPath }),
		}),
	readLocalReference: ({ rootPath, batchId, stickerId, resourceName }) =>
		api().stickerLab.readLocalReference({
			rootPath,
			batchId,
			stickerId,
			...(resourceName === undefined ? {} : { resourceName }),
		}),
};

// These adapters use pass-through delegation with type casts because the
// PlatformAPI interface uses simplified types that don't exactly match the
// Electron preload types. The runtime behavior is identical — the adapter
// just forwards calls to window.electronAPI.
const projectFolderAdapter = {
	getRoot: (id: string) => api().projectFolder.getRoot(id),
	scan: (id: string, p?: string, o?: Record<string, unknown>) =>
		api().projectFolder.scan(id, p, o),
	list: (id: string, p?: string) => api().projectFolder.list(id, p),
	ensureStructure: (id: string) => api().projectFolder.ensureStructure(id),
};

const projectJsonAdapter = {
	write: (id: string) => api().projectJson.write(id),
};

const remotionFolderAdapter = {
	select: () => api().remotionFolder.select(),
	scan: (p: string) => api().remotionFolder.scan(p),
	bundle: (p: string, ids?: string[]) => api().remotionFolder.bundle(p, ids),
	import: (p: string) => api().remotionFolder.import(p),
	checkBundler: () => api().remotionFolder.checkBundler(),
	validate: (p: string) => api().remotionFolder.validate(p),
	bundleFile: (p: string, id: string) => api().remotionFolder.bundleFile(p, id),
};

const hyperframesAdapter = {
	select: () => api().hyperframes.select(),
	registerPreview: (options: {
		sourcePath: string;
		variables: Record<string, string | number | boolean>;
	}) => api().hyperframes.registerPreview(options),
	releasePreview: (token: string) => api().hyperframes.releasePreview(token),
	render: (options: {
		renderId: string;
		elementId: string;
		sourcePath: string;
		variables: Record<string, string | number | boolean>;
		width: number;
		height: number;
		fps: number;
		duration: number;
	}) => api().hyperframes.render(options),
	cancel: (renderId: string) => api().hyperframes.cancel(renderId),
	cleanup: (sessionId: string) => api().hyperframes.cleanup(sessionId),
	onRenderProgress: (
		callback: (progress: {
			renderId: string;
			elementId: string;
			frame: number;
			totalFrames: number;
			progress: number;
		}) => void
	) => api().hyperframes.onRenderProgress(callback),
};

const updatesAdapter = {
	get cliLauncher() {
		return api().updates?.cliLauncher;
	},
};

function createClaudeAdapter(): PlatformClaudeAPI | undefined {
	const c = api().claude;
	if (!c) return undefined;
	return c as unknown as PlatformClaudeAPI;
}

// ---------------------------------------------------------------------------
// Exported adapter
// ---------------------------------------------------------------------------

export function createDesktopAdapter(): PlatformAPI {
	// The adapter delegates all calls to window.electronAPI.
	// Type assertions are needed because PlatformAPI uses simplified
	// cross-platform types that don't exactly match Electron's preload types.
	// Runtime behavior is identical — this is purely a type-level concern.
	return {
		platform: "desktop",
		isElectron: true,
		hasCapability: (cap: PlatformCapability) =>
			isPlatformCapable("desktop", cap),
		getPathForFile: (file: File) => api().getPathForFile(file),
		analyzeFillers: (o: any) => api().analyzeFillers(o),

		files: filesAdapter,
		storage: storageAdapter,
		theme: themeAdapter,
		shell: shellAdapter,
		audio: audioAdapter,
		video: videoAdapter,
		screenshot: screenshotAdapter,
		screenRecording: screenRecordingAdapter,
		ffmpeg: ffmpegAdapter,
		pty: ptyAdapter,
		mcp: mcpAdapter,
		skills: skillsAdapter,
		mediaImport: mediaImportAdapter,
		stickerLab: stickerLabAdapter,
		projectFolder: projectFolderAdapter,
		projectJson: projectJsonAdapter,
		remotionFolder: remotionFolderAdapter,
		hyperframes: hyperframesAdapter,
		updates: updatesAdapter,
		claude: createClaudeAdapter(),
	} as unknown as PlatformAPI;
}
