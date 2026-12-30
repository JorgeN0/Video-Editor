/**
 * Shell IPC handlers.
 * @module electron/main-ipc/shell-github-handlers
 */

import { ipcMain, shell, type IpcMainInvokeEvent } from "electron";
import type { MainIpcDeps } from "./types.js";

export function registerShellGithubHandlers(deps: MainIpcDeps): void {
	const { logger } = deps;

	ipcMain.handle(
		"shell:showItemInFolder",
		async (_event: IpcMainInvokeEvent, filePath: string): Promise<void> => {
			shell.showItemInFolder(filePath);
		}
	);

	ipcMain.handle(
		"shell:openExternal",
		async (_event: IpcMainInvokeEvent, url: string): Promise<void> => {
			// Only allow http/https URLs to prevent shell injection
			if (!/^https?:\/\//i.test(url)) {
				logger.warn("shell:openExternal blocked non-http(s) URL");
				throw new Error("Only http/https URLs are allowed");
			}
			await shell.openExternal(url);
		}
	);
}
