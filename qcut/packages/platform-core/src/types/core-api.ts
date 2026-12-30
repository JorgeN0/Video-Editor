/**
 * Core platform API namespace interfaces.
 * Files, storage, theme, shell.
 *
 * @module @qcut/platform-core/types/core-api
 */

import type {
	ThemeSource,
	FileDialogFilter,
	FileInfo,
	SaveBlobResult,
} from "./base.js";

// ---------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------

export interface PlatformFilesAPI {
	openFileDialog(): Promise<string | null>;
	openMultipleFilesDialog(): Promise<string[]>;
	saveFileDialog(
		defaultFilename?: string,
		filters?: FileDialogFilter[]
	): Promise<string | null>;
	readFile(filePath: string): Promise<Buffer | null>;
	writeFile(
		filePath: string,
		data: Buffer | ArrayBuffer | string
	): Promise<boolean>;
	saveBlob(
		data: ArrayBuffer | Uint8Array,
		defaultFilename?: string
	): Promise<SaveBlobResult>;
	getFileInfo(filePath: string): Promise<FileInfo | null>;
}

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

export interface PlatformStorageAPI {
	save(key: string, data: unknown): Promise<boolean>;
	load(key: string): Promise<unknown>;
	remove(key: string): Promise<boolean>;
	list(): Promise<string[]>;
	clear(): Promise<boolean>;
}

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------

export interface PlatformThemeAPI {
	get(): Promise<ThemeSource>;
	set(theme: ThemeSource): Promise<ThemeSource>;
	toggle(): Promise<ThemeSource>;
	isDark(): Promise<boolean>;
}

// ---------------------------------------------------------------------------
// Shell
// ---------------------------------------------------------------------------

export interface PlatformShellAPI {
	showItemInFolder(filePath: string): Promise<void>;
	openExternal(url: string): Promise<void>;
}
