import { app, ipcMain, shell } from "electron";
import { setAssistantSeenListener } from "./seen.js";
import { createAssistantConnectService, isAssistantTarget } from "./service.js";
import { connectorLocation } from "./terminal.js";

export function setupAssistantConnectIPC(): void {
	const connect = createAssistantConnectService(
		connectorLocation({
			isPackaged: app.isPackaged,
			resourcesPath: process.resourcesPath,
			appPath: app.getAppPath(),
			execPath: process.execPath,
			appImage: process.env.APPIMAGE,
		})
	);
	setAssistantSeenListener(connect.noteAssistant);

	ipcMain.handle("assistant-connect:status", () => connect.status());
	ipcMain.handle("assistant-connect:connect", (_event, request: unknown) => {
		const target = (request as { target?: unknown } | null)?.target;
		if (!isAssistantTarget(target)) throw new Error("Unknown assistant.");
		return connect.connect({ target });
	});
	ipcMain.handle("assistant-connect:show-file", () =>
		shell.showItemInFolder(connect.extensionFile)
	);
}
