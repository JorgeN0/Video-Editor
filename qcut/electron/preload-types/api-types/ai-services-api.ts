/** Shell operations (reveal files in OS, open external URLs). */
export interface ShellAPI {
	shell: {
		showItemInFolder: (filePath: string) => Promise<void>;
		openExternal: (url: string) => Promise<void>;
	};
}
