/**
 * Main Process IPC Handlers — barrel re-export.
 * Split into electron/main-ipc/ directory for maintainability.
 *
 * @module electron/main-ipc
 */

export {
	registerMainIpcHandlers,
	refreshInstalledCliLauncher,
	type MainIpcDeps,
	type Logger,
} from "./main-ipc/index.js";
