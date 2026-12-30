import type {
	RemotionFolderSelectResult,
	RemotionFolderScanResult,
	RemotionFolderBundleResult,
	RemotionFolderImportResult,
} from "../supporting-types";

/** Remotion project folder operations. */
export interface RemotionFolderAPI {
	remotionFolder?: {
		select: () => Promise<RemotionFolderSelectResult>;
		scan: (folderPath: string) => Promise<RemotionFolderScanResult>;
		bundle: (
			folderPath: string,
			compositionIds?: string[]
		) => Promise<RemotionFolderBundleResult>;
		import: (folderPath: string) => Promise<RemotionFolderImportResult>;
		checkBundler: () => Promise<{ available: boolean }>;
		validate: (
			folderPath: string
		) => Promise<{ isValid: boolean; error?: string }>;
		bundleFile: (
			filePath: string,
			compositionId: string
		) => Promise<{
			compositionId: string;
			success: boolean;
			code?: string;
			error?: string;
		}>;
	};
}
