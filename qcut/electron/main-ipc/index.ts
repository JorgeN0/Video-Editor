/**
 * Main Process IPC Handlers
 *
 * All inline ipcMain.handle() registrations extracted from main.ts.
 * Covers: audio/video temp saves, shell ops, file dialogs, file I/O, storage,
 * and FFmpeg resources.
 *
 * @module electron/main-ipc
 */

export type { MainIpcDeps, Logger } from "./types.js";

import type { MainIpcDeps } from "./types.js";
import { registerAudioVideoHandlers } from "./audio-video-handlers.js";
import { registerShellGithubHandlers } from "./shell-github-handlers.js";
import { registerFileDialogHandlers } from "./file-dialog-handlers.js";
import { registerFileIoHandlers } from "./file-io-handlers.js";
import { registerStorageHandlers } from "./storage-handlers.js";
import { registerFfmpegHandlers } from "./ffmpeg-handlers.js";
import { registerWallpaperHandlers } from "./wallpaper-handlers.js";
import { registerAppMaintenanceHandlers } from "./app-maintenance-handlers.js";
import { registerStickerLabHandlers } from "./sticker-lab-handlers.js";
import { registerQcutAudioRuntimeHandlers } from "./qcut-audio-runtime-handlers.js";
import { registerPlanarTrackingStorageHandlers } from "./planar-tracking-storage-handlers.js";
import { registerJianyingCoverHandlers } from "./jianying-cover-handlers.js";
import { registerCliLauncherHandlers } from "./cli-launcher-handlers.js";

export { refreshInstalledCliLauncher } from "./cli-launcher-handlers.js";

export function registerMainIpcHandlers(deps: MainIpcDeps): void {
	registerAudioVideoHandlers(deps);
	registerShellGithubHandlers(deps);
	registerFileDialogHandlers(deps);
	registerFileIoHandlers(deps);
	registerStorageHandlers(deps);
	registerFfmpegHandlers(deps);
	registerWallpaperHandlers();
	registerAppMaintenanceHandlers();
	registerStickerLabHandlers();
	registerQcutAudioRuntimeHandlers();
	registerPlanarTrackingStorageHandlers();
	registerJianyingCoverHandlers(deps);
	registerCliLauncherHandlers();
}
