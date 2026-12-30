/**
 * Types for main IPC handlers.
 * @module electron/main-ipc/types
 */

import type { BrowserWindow } from "electron";

export interface Logger {
	log(message?: any, ...optionalParams: any[]): void;
	error(message?: any, ...optionalParams: any[]): void;
	warn(message?: any, ...optionalParams: any[]): void;
	info(message?: any, ...optionalParams: any[]): void;
}

/** Dependencies injected from main.ts */
export interface MainIpcDeps {
	getMainWindow: () => BrowserWindow | null;
	logger: Logger;
}
