import type {
	Skill,
	SkillsSyncForClaudeResult,
	MediaImportOptions,
	MediaSaveOptions,
	MediaSaveResult,
	MediaImportResult,
} from "../supporting-types";

/** Skills management (list, import, delete, sync). */
export interface SkillsAPI {
	skills?: {
		list: (projectId: string) => Promise<Skill[]>;
		import: (projectId: string, sourcePath: string) => Promise<Skill | null>;
		delete: (projectId: string, skillId: string) => Promise<void>;
		getContent: (
			projectId: string,
			skillId: string,
			filename: string
		) => Promise<string>;
		browse: () => Promise<string | null>;
		getPath: (projectId: string) => Promise<string>;
		scanGlobal: () => Promise<
			Array<{
				path: string;
				name: string;
				description: string;
				bundled?: boolean;
			}>
		>;
		syncForClaude: (projectId: string) => Promise<SkillsSyncForClaudeResult>;
	};
}

/** Media import operations (symlink-based). */
export interface MediaImportAPI {
	mediaImport?: {
		import: (options: MediaImportOptions) => Promise<MediaImportResult>;
		save: (options: MediaSaveOptions) => Promise<MediaSaveResult>;
		validateSymlink: (path: string) => Promise<boolean>;
		locateOriginal: (mediaPath: string) => Promise<string | null>;
		relinkMedia: (
			projectId: string,
			mediaId: string,
			newSourcePath: string
		) => Promise<MediaImportResult>;
		remove: (projectId: string, mediaId: string) => Promise<void>;
		checkSymlinkSupport: () => Promise<boolean>;
		getMediaPath: (projectId: string) => Promise<string>;
	};
}

/** Project JSON auto-sync (write project.json to disk). */
export interface ProjectJsonAPI {
	projectJson?: {
		write: (projectId: string) => Promise<{ ok: boolean }>;
	};
}

/** Project folder operations (scan, list, ensure structure). */
export interface ProjectFolderAPI {
	projectFolder?: {
		getRoot: (projectId: string) => Promise<string>;
		scan: (
			projectId: string,
			subPath?: string,
			options?: { recursive?: boolean; mediaOnly?: boolean }
		) => Promise<{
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
		list: (
			projectId: string,
			subPath?: string
		) => Promise<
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
		ensureStructure: (
			projectId: string
		) => Promise<{ created: string[]; existing: string[] }>;
		/** Copies `media/` and `project.qcut` from one project folder into another. */
		copyContents: (
			sourceProjectId: string,
			targetProjectId: string
		) => Promise<{
			sourceRoot: string;
			targetRoot: string;
			copiedMedia: boolean;
			copiedSettings: boolean;
		}>;
	};
}
