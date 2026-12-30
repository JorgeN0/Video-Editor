/**
 * Shell and storage maintenance operations for ElectronAPI.
 */

export interface ElectronShellOps {
	shell: {
		showItemInFolder: (filePath: string) => Promise<void>;
		openExternal: (url: string) => Promise<void>;
	};
}

export interface ElectronAppMaintenanceOps {
	appMaintenance: {
		getStorageInfo: () => Promise<{
			drafts: string;
			projects: string;
			recordings: string;
			exports: string;
		}>;
		getCacheStats: () => Promise<{
			totalBytes: number;
			entries: Array<{ id: string; path: string; bytes: number }>;
		}>;
		clearCaches: () => Promise<{ freedBytes: number }>;
	};
}
