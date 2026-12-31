/**
 * Integration and feature platform API namespace interfaces.
 * PTY, MCP, skills, media import, project folder/JSON, Remotion,
 * HyperFrames, CLI launcher.
 *
 * @module @qcut/platform-core/types/integration-api
 */

// ---------------------------------------------------------------------------
// PTY Terminal
// ---------------------------------------------------------------------------

export interface PlatformPtyAPI {
	spawn(options?: {
		shell?: string;
		cwd?: string;
		env?: Record<string, string>;
		cols?: number;
		rows?: number;
	}): Promise<{ success?: boolean; sessionId?: string; error?: string }>;
	write(sessionId: string, data: string): Promise<void>;
	resize(sessionId: string, cols: number, rows: number): Promise<void>;
	kill(sessionId: string): Promise<void>;
	killAll(): Promise<void>;
	onData(callback: (data: { sessionId: string; data: string }) => void): void;
	onExit(
		callback: (data: { sessionId: string; exitCode: number }) => void
	): void;
	removeListeners(): void;
}

// ---------------------------------------------------------------------------
// MCP App Bridge
// ---------------------------------------------------------------------------

export interface PlatformMcpAPI {
	onAppHtml(
		callback: (payload: { html: string; title?: string }) => void
	): void;
	removeListeners(): void;
}

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------

export interface PlatformSkillItem {
	id: string;
	name: string;
	description: string;
	dependencies?: string;
	folderName: string;
	mainFile: string;
	additionalFiles: string[];
	content: string;
	createdAt: number;
	updatedAt: number;
}

export interface PlatformAvailableSkill {
	path: string;
	name: string;
	description: string;
	bundled?: boolean;
}

export interface PlatformSkillsAPI {
	list(projectId: string): Promise<PlatformSkillItem[]>;
	import(
		projectId: string,
		sourcePath: string
	): Promise<PlatformSkillItem | null>;
	delete(projectId: string, skillId: string): Promise<boolean | undefined>;
	getContent(
		projectId: string,
		skillId: string,
		filename: string
	): Promise<string | null>;
	browse(): Promise<string | null>;
	getPath(projectId: string): Promise<string>;
	scanGlobal(): Promise<PlatformAvailableSkill[]>;
	syncForClaude(projectId: string): Promise<{
		synced: boolean;
		copied: number;
		skipped: number;
		removed: number;
		warnings: string[];
		error?: string;
	}>;
}

// ---------------------------------------------------------------------------
// Media Import
// ---------------------------------------------------------------------------

export interface PlatformMediaImportAPI {
	/** Write media that only exists in the editor into the project folder. */
	save(options: {
		projectId: string;
		mediaId: string;
		fileName: string;
		data: Uint8Array;
	}): Promise<
		{ success: true; targetPath: string } | { success: false; error: string }
	>;
	import(
		options:
			| {
					sourcePath: string;
					projectId: string;
					filePaths?: string[];
					mediaId?: string;
					preferSymlink?: boolean;
					useSymlinks?: boolean;
			  }
			| {
					sourcePath?: string;
					projectId: string;
					filePaths: string[];
					mediaId?: string;
					preferSymlink?: boolean;
					useSymlinks?: boolean;
			  }
	): Promise<{
		success?: boolean;
		imported?: Array<{ id: string; path: string }>;
		targetPath?: string;
		importMethod?: "symlink" | "copy";
		originalPath?: string;
		fileSize?: number;
		error?: string;
	}>;
	validateSymlink(path: string): Promise<{ valid: boolean; target?: string }>;
	locateOriginal(mediaPath: string): Promise<string | null>;
	relinkMedia(
		projectId: string,
		mediaId: string,
		newSourcePath: string
	): Promise<{
		success?: boolean;
		targetPath?: string;
		importMethod?: "symlink" | "copy";
		originalPath?: string;
		fileSize?: number;
		error?: string;
	}>;
	remove(projectId: string, mediaId: string): Promise<boolean>;
	checkSymlinkSupport(): Promise<boolean>;
	getMediaPath(projectId: string): Promise<string>;
}

// ---------------------------------------------------------------------------
// Project Folder
// ---------------------------------------------------------------------------

export interface PlatformProjectFolderAPI {
	getRoot(projectId: string): Promise<string>;
	scan(
		projectId: string,
		subPath?: string,
		options?: Record<string, unknown>
	): Promise<{
		files: Array<{
			name: string;
			path: string;
			relativePath: string;
			type: "video" | "audio" | "image" | "unknown";
			size: number;
			modifiedAt: number;
			isDirectory: boolean;
		}>;
		folders: string[];
		totalSize: number;
		scanTime: number;
	}>;
	list(
		projectId: string,
		subPath?: string
	): Promise<
		Array<{
			name: string;
			path: string;
			relativePath: string;
			type: "video" | "audio" | "image" | "unknown";
			size: number;
			modifiedAt: number;
			isDirectory: boolean;
		}>
	>;
	ensureStructure(projectId: string): Promise<void>;
}

// ---------------------------------------------------------------------------
// Project JSON
// ---------------------------------------------------------------------------

export interface PlatformProjectJsonAPI {
	write(projectId: string): Promise<void>;
}

// ---------------------------------------------------------------------------
// Remotion Folder
// ---------------------------------------------------------------------------

export interface PlatformRemotionFolderAPI {
	select(): Promise<{
		success: boolean;
		folderPath?: string;
		cancelled?: boolean;
		error?: string;
	}>;
	scan(folderPath: string): Promise<{
		isValid: boolean;
		rootFilePath: string | null;
		compositions: Array<{
			id: string;
			name: string;
			durationInFrames: number;
			fps: number;
			width: number;
			height: number;
			componentPath: string;
			importPath: string;
			line: number;
		}>;
		error?: string;
	}>;
	bundle(
		folderPath: string,
		compositionIds?: string[]
	): Promise<{
		success: boolean;
		bundlePath?: string;
		error?: string;
	}>;
	import(folderPath: string): Promise<{
		success: boolean;
		compositions?: Array<{
			id: string;
			name: string;
			[key: string]: unknown;
		}>;
		scan?: {
			compositions?: Array<{
				id: string;
				name: string;
				[key: string]: unknown;
			}>;
			[key: string]: unknown;
		};
		bundle?: {
			results?: unknown;
			[key: string]: unknown;
		};
		importTime?: number;
		error?: string;
	}>;
	checkBundler(): Promise<{ available: boolean }>;
	validate(folderPath: string): Promise<{
		isValid: boolean;
		valid?: boolean;
		error?: string;
		errors?: string[];
	}>;
	bundleFile(
		filePath: string,
		compositionId: string
	): Promise<{
		compositionId?: string;
		success: boolean;
		code?: string;
		bundlePath?: string;
		error?: string;
	}>;
}

// ---------------------------------------------------------------------------
// Remotion Pre-Render (separate from folder operations)
// ---------------------------------------------------------------------------

export interface PlatformRemotionAPI {
	preRender(options: {
		elementId: string;
		componentId: string;
		props: Record<string, unknown>;
		outputDir: string;
		format: string;
		quality: number;
		width: number;
		height: number;
		fps: number;
		totalFrames: number;
	}): Promise<{
		success: boolean;
		frames: Record<string, string>;
		sessionId?: string;
		error?: string;
	}>;
	onPreRenderProgress(
		callback: (data: { elementId: string; frame: number }) => void
	): () => void;
	cleanup(sessionId: string): Promise<void>;
}

// ---------------------------------------------------------------------------
// HyperFrames
// ---------------------------------------------------------------------------

export type PlatformHyperframesVariableValue = string | number | boolean;

export interface PlatformHyperframesRenderProgress {
	renderId: string;
	elementId: string;
	frame: number;
	totalFrames: number;
	progress: number;
}

export interface PlatformHyperframesAPI {
	select(): Promise<{
		success: boolean;
		cancelled?: boolean;
		sourcePath?: string;
		projectPath?: string;
		html?: string;
		error?: string;
	}>;
	registerPreview(options: {
		sourcePath: string;
		variables: Record<string, PlatformHyperframesVariableValue>;
	}): Promise<{
		success: boolean;
		token?: string;
		url?: string;
		error?: string;
	}>;
	releasePreview(token: string): Promise<{ success: boolean }>;
	render(options: {
		renderId: string;
		elementId: string;
		sourcePath: string;
		variables: Record<string, PlatformHyperframesVariableValue>;
		width: number;
		height: number;
		fps: number;
		duration: number;
	}): Promise<{
		success: boolean;
		renderId: string;
		outputPath?: string;
		outputUrl?: string;
		sessionId?: string;
		frameCount?: number;
		duration?: number;
		error?: string;
	}>;
	cancel(renderId: string): Promise<{ success: boolean }>;
	cleanup(sessionId: string): Promise<{ success: boolean }>;
	onRenderProgress(
		callback: (progress: PlatformHyperframesRenderProgress) => void
	): () => void;
}

// ---------------------------------------------------------------------------
// Updates
// ---------------------------------------------------------------------------

/** Where an `offcut` launcher points: the app binary run as Node, and its bundled command. */
export interface PlatformCliLauncherTarget {
	executablePath: string;
	cliScriptPath: string;
}

export interface PlatformCliLauncherState {
	path: string;
	installed: boolean;
	/** True when the file at `path` was written by Offcut. */
	managed: boolean;
	target?: PlatformCliLauncherTarget;
	onPath: boolean;
	/** Other `qcut` commands PATH resolves before the launcher. */
	shadowedBy: string[];
}

export type PlatformCliLauncherInstallOutcome =
	| {
			success: true;
			state: PlatformCliLauncherState & {
				previousTarget?: PlatformCliLauncherTarget;
			};
	  }
	| {
			success: false;
			reason: "foreign-file" | "write-failed";
			error: string;
	  };

/** Installs the `qcut` command that always matches the running app. */
export interface PlatformCliLauncherAPI {
	getState(): Promise<PlatformCliLauncherState>;
	install(options?: {
		replaceForeign?: boolean;
	}): Promise<PlatformCliLauncherInstallOutcome>;
}

export interface PlatformUpdatesAPI {
	cliLauncher?: PlatformCliLauncherAPI;
}

// ---------------------------------------------------------------------------
// Filler Analysis (root-level)
// ---------------------------------------------------------------------------

export interface PlatformFillerAnalysisAPI {
	analyzeFillers(options: {
		words: Array<{
			id: string;
			text: string;
			start: number;
			end: number;
			type: "word" | "spacing";
			speaker_id?: string;
		}>;
		languageCode: string;
	}): Promise<{
		filteredWordIds: Array<{
			id: string;
			reason: string;
			scope?: "word" | "sentence";
		}>;
		provider?: "pattern";
	}>;
}
