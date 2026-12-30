/**
 * Claude Analyze Handler
 *
 * IPC handlers for local scene detection.
 *
 * @module electron/claude/handlers/claude-analyze-handler
 */

import { ipcMain } from "electron";
import { claudeLog } from "../utils/logger.js";
import { detectScenes, inspectSceneEngines } from "./claude-scene-handler.js";
import type { SceneDetectionRequest } from "../../types/claude-api";

const HANDLER_NAME = "Analyze";

/**
 * Setup IPC handlers for video analysis.
 */
export function setupClaudeAnalyzeIPC(): void {
	ipcMain.handle(
		"claude:analyze:scenes",
		async (_event, projectId: string, request: SceneDetectionRequest) =>
			detectScenes(projectId, request)
	);

	ipcMain.handle("claude:analyze:engines", async () => inspectSceneEngines());

	claudeLog.info(HANDLER_NAME, "IPC handlers registered");
}

// CommonJS export for compatibility
module.exports = {
	setupClaudeAnalyzeIPC,
};
