/**
 * Media import types.
 */

export interface MediaImportOptions {
	sourcePath: string;
	projectId: string;
	mediaId: string;
	preferSymlink?: boolean;
}

export interface MediaSaveOptions {
	projectId: string;
	mediaId: string;
	/** Only the extension is used. */
	fileName: string;
	data: Uint8Array;
}

export type MediaSaveResult =
	| { success: true; targetPath: string }
	| { success: false; error: string };

export interface MediaImportResult {
	success: boolean;
	targetPath: string;
	importMethod: "symlink" | "copy";
	originalPath: string;
	fileSize: number;
	error?: string;
}

export interface MediaImportMetadata {
	importMethod: "symlink" | "copy";
	originalPath: string;
	importedAt: number;
	fileSize: number;
}
