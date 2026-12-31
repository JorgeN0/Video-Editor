/**
 * Electron Main Process
 *
 * Entry point for the Offcut desktop application. Handles window management,
 * IPC communication, protocol registration, and integration with system features.
 *
 * @module electron/main
 */

import {
	app,
	BrowserWindow,
	ipcMain,
	protocol,
	session,
	screen,
	shell,
	OnHeadersReceivedListenerDetails,
	HeadersReceivedResponse,
} from "electron";
import * as path from "path";
import * as fs from "fs";
import * as http from "http";
import {
	registerMainIpcHandlers,
	refreshInstalledCliLauncher,
} from "./main-ipc.js";
import { setupApplicationMenu } from "./app-menu.js";
import { registerAppProtocol } from "./app-protocol-handler.js";
import {
	startUtilityProcess,
	stopUtilityProcess,
	setupUtilityPtyIPC,
	cleanupUtilityProcess,
} from "./utility/utility-bridge.js";
import { registerMainWindowFactory } from "./main-window-recovery.js";
import { resolveStaticFile } from "./static-file.js";
import { DOCUMENTS_FOLDER_ENV } from "./claude/utils/helpers.js";
import { setupAssistantConnectIPC } from "./assistant-connect/ipc.js";
import {
	EDITOR_CSP,
	isSafeExternalLink,
	keepSessionOffline,
} from "./local-only-network.js";
import { watchEditorRenderer } from "./editor-renderer-watch.js";
import {
	ensureClaudeApiToken,
	removeClaudeInstanceInfo,
	writeClaudeInstanceInfo,
} from "./claude/http/claude-api-token.js";
import { resolveQCutRuntimeEndpoint } from "./claude/runtime-endpoint.js";
import { findFreePort } from "./headless-recorder/find-port.js";
import {
	clampBoundsToWorkArea,
	resolveInitialWindowSize,
	resolveRequestedDisplay,
} from "./window-sizing.js";
import { toReleaseVersion } from "./update-version.js";
import {
	setupJianyingEnvelopeKeyIPC,
	type JianyingEnvelopeKeyIPCController,
} from "./jianying-draft/jianying-envelope-key-handler.js";
import {
	setupJianyingDraftImportIPC,
	type JianyingDraftImportIPCController,
} from "./jianying-draft/jianying-draft-import-handler.js";
import {
	setupJianyingDraftExportIPC,
	type JianyingDraftExportIPCController,
} from "./jianying-draft/jianying-draft-export-handler.js";
import { setupJianyingEffectIPC } from "./jianying-effect/jianying-effect-handler.js";
import { setupIndependentFilterIPC } from "./qcut-independent-filter/ipc.js";
import { setupJianyingTransitionIPC } from "./jianying-transition/jianying-transition-handler.js";
import {
	setupJianyingFilterLabIPC,
	type JianyingFilterLabIPCController,
} from "./jianying-filter/jianying-filter-lab-handler.js";
import {
	setupJianyingPortraitAdjustmentIPC,
	type JianyingPortraitAdjustmentIPCController,
} from "./jianying-portrait-adjustment-runtime/jianying-portrait-adjustment-handler.js";
import { setupBeautyLabIPC } from "./beauty-lab/beauty-lab-handler.js";
import { setupBodyPhotoLabIPC } from "./body-photo/body-photo-handler.js";
import { createBodyPhotoLabService } from "./body-photo/body-photo-service.js";
import { resolveBeautyLabResearchPaths } from "./beauty-lab/beauty-lab-research-config.js";
import { createBeautyLabCandidateProvider } from "./beauty-lab/beauty-lab-candidate-provider.js";
import { createIndependentBeautyServices } from "./beauty-lab/beauty-lab-independent-services.js";
import { createBeautyLabLiveCandidateBackend } from "./beauty-lab/beauty-lab-live-candidate.js";
import { createBeautyLabQuitGuard } from "./beauty-lab/beauty-lab-quit.js";
import { setupJianyingPersonCutoutIPC } from "./jianying-person-cutout/jianying-person-cutout-handler.js";
import {
	setupJianyingMotionTrackingIPC,
	type JianyingMotionTrackingIPCController,
} from "./jianying-motion-tracking/jianying-motion-tracking-handler.js";
import {
	setupJianyingBasicVideoIPC,
	type JianyingBasicVideoIPCController,
} from "./jianying-basic-video-runtime/jianying-basic-video-handler.js";
import { watchJianyingFilterCaches } from "./jianying-filter/jianying-filter-cache-watcher.js";
import {
	setupJianyingFontLabIPC,
	type JianyingFontLabIPCController,
} from "./jianying-font/jianying-font-lab-handler.js";
import {
	setupJianyingTextStyleLabIPC,
	type JianyingTextStyleLabIPCController,
} from "./jianying-text/jianying-text-style-lab-handler.js";
import {
	setupJianyingTextRuntimeIPC,
	type JianyingTextRuntimeIPCController,
} from "./jianying-text-runtime/jianying-text-runtime-handler.js";
import {
	setupJianyingSameProfileWritebackIPC,
	type JianyingSameProfileWritebackIPCController,
} from "./jianying-draft/jianying-same-profile-writeback-handler.js";
import {
	setupJianyingProjectExportIPC,
	type JianyingProjectExportIPCController,
} from "./jianying-draft/jianying-project-export-handler.js";

// Type definitions
interface Logger {
	log(message?: any, ...optionalParams: any[]): void;
	error(message?: any, ...optionalParams: any[]): void;
	warn(message?: any, ...optionalParams: any[]): void;
	info(message?: any, ...optionalParams: any[]): void;
}

interface MimeTypeMap {
	[key: string]: string;
}

type HandlerFunction = () => void;

// Initialize electron-log early
let log: any = null;
try {
	log = require("electron-log");
} catch (error) {
	// electron-log not available, will use fallback
}
const logger: Logger = log || console;

/** Port whose instance file this process published; retracted on quit. */
let claudeInstancePort: number | null = null;

// Prevent EPIPE crashes when stdout/stderr pipe is broken during lifecycle events.
import { installEpipeGuard } from "./safe-console.js";
installEpipeGuard();

let jianyingEnvelopeKeyController: JianyingEnvelopeKeyIPCController | null =
	null;
let jianyingDraftImportController: JianyingDraftImportIPCController | null =
	null;
let jianyingDraftExportController: JianyingDraftExportIPCController | null =
	null;
let jianyingSameProfileWritebackController: JianyingSameProfileWritebackIPCController | null =
	null;
let jianyingProjectExportController: JianyingProjectExportIPCController | null =
	null;
let jianyingFilterLabController: JianyingFilterLabIPCController | null = null;
let independentFilterController: ReturnType<
	typeof setupIndependentFilterIPC
> | null = null;
let jianyingPortraitAdjustmentController: JianyingPortraitAdjustmentIPCController | null =
	null;
let beautyLabController: ReturnType<typeof setupBeautyLabIPC> | null = null;
let bodyPhotoLabController: ReturnType<typeof setupBodyPhotoLabIPC> | null =
	null;
let jianyingMotionTrackingController: JianyingMotionTrackingIPCController | null =
	null;
let jianyingBasicVideoController: JianyingBasicVideoIPCController | null = null;
let jianyingFontLabController: JianyingFontLabIPCController | null = null;
let jianyingTextStyleLabController: JianyingTextStyleLabIPCController | null =
	null;
let jianyingTextRuntimeController: JianyingTextRuntimeIPCController | null =
	null;

// Import handlers (compiled TypeScript - relative to dist/electron output)
const {
	setupFFmpegIPC,
	initFFmpegHealthCheck,
} = require("./ffmpeg-handler.js");
const { setupThemeIPC } = require("./theme-handler.js");
const {
	registerAIVideoHandlers,
	migrateAIVideosToDocuments,
} = require("./ai-video-save-handler.js");
const {
	setupFillerIPC,
} = require("./claude/handlers/claude-filler-handler.js");
// PTY and HTTP server now run in utility process via utility-bridge (imported at top)
const { setupSkillsIPC } = require("./skills-handler.js");
const { setupSkillsSyncIPC } = require("./skills-sync-handler.js");
const { setupMediaImportIPC } = require("./media-import-handler.js");
const { setupWallpaperIPC } = require("./wallpaper-handler.js");
const { setupProjectFolderIPC } = require("./project-folder-handler.js");
const { setupProjectJsonIPC } = require("./project-json-handler.js");
const { setupAllClaudeIPC } = require("./claude/index.js");
const { setupRemotionFolderIPC } = require("./remotion-folder-handler.js");
const {
	registerDefaultHyperframesProtocol,
	setupHyperframesIPC,
	HYPERFRAMES_CSP,
} = require("./hyperframes/index.js");
const { setupScreenRecordingIPC } = require("./screen-recording-handler.js");
const {
	captureScreenshot,
	captureFullScreenToClipboard,
	listScreenshotDisplays,
} = require("./claude/handlers/claude-screenshot-handler.js");
const {
	attachConsoleCapture,
} = require("./claude/handlers/claude-console-handler.js");
// Note: font-resolver-handler removed - not implemented

let mainWindow: BrowserWindow | null = null;
let staticServer: http.Server | null = null;
let staticServerPort = 8080;
let pendingOpenMediaFilePaths: string[] = [];

// Video containers Offcut registers as an "Open With" target (see
// build.fileAssociations in package.json). Project files (.qcut) are
// excluded — they need a dedicated open flow, not a media import.
const OPENABLE_MEDIA_EXTENSIONS = new Set([
	".mp4",
	".mov",
	".avi",
	".mkv",
	".webm",
]);

function extractOpenableMediaPath(arg: string): string | null {
	if (!arg || arg.startsWith("-") || arg.includes("://")) {
		return null;
	}
	if (!OPENABLE_MEDIA_EXTENSIONS.has(path.extname(arg).toLowerCase())) {
		return null;
	}
	try {
		return fs.existsSync(arg) ? arg : null;
	} catch {
		return null;
	}
}

// Push events are lost until the renderer's FileOpenHandler has mounted
// and pulled the buffer — did-finish-load fires before React subscribes.
let rendererFileOpenReady = false;

function deliverOpenMediaFileToRenderer(filePath: string): void {
	try {
		if (rendererFileOpenReady && mainWindow && !mainWindow.isDestroyed()) {
			mainWindow.webContents.send("app:open-media-file", filePath);
			logger.info(
				`[OpenFile] Sent app:open-media-file to renderer: ${filePath}`
			);
			return;
		}
	} catch (error) {
		logger.warn("[OpenFile] Failed to deliver media file immediately:", error);
	}

	logger.info(
		`[OpenFile] Renderer not ready — buffering media path: ${filePath}`
	);
	pendingOpenMediaFilePaths.push(filePath);
}

// Renderer pulls the buffer once its handler is mounted; from then on new
// opens are pushed directly.
ipcMain.handle("app:get-pending-open-media-files", () => {
	rendererFileOpenReady = true;
	const paths = pendingOpenMediaFilePaths;
	pendingOpenMediaFilePaths = [];
	return paths;
});

function consumeOpenMediaPathsFromArgs(args: string[]): void {
	for (const arg of args) {
		const mediaPath = extractOpenableMediaPath(arg);
		if (mediaPath) {
			deliverOpenMediaFileToRenderer(mediaPath);
		}
	}
}

ipcMain.handle("get-app-version", () =>
	toReleaseVersion({ packageVersion: app.getVersion() })
);

// Suppress Electron DevTools Autofill errors
app.commandLine.appendSwitch("disable-features", "Autofill");

// macOS About panel (menu → About Offcut) shows the date-based release
// version (e.g. 2026.07.26.5) instead of the raw package version.
app.setAboutPanelOptions({
	applicationName: "Offcut",
	applicationVersion: toReleaseVersion({ packageVersion: app.getVersion() }),
	version: toReleaseVersion({ packageVersion: app.getVersion() }),
});

// ① Register app:// protocol with required privileges
protocol.registerSchemesAsPrivileged([
	{
		scheme: "app",
		privileges: {
			secure: true,
			standard: true,
			supportFetchAPI: true,
			corsEnabled: true,
			bypassCSP: false,
			allowServiceWorkers: true,
			stream: true,
		},
	},
	{
		scheme: "qcut-hyperframes",
		privileges: {
			secure: true,
			standard: true,
			supportFetchAPI: true,
			corsEnabled: true,
			bypassCSP: false,
			stream: true,
		},
	},
]);

/** Create a local HTTP server to serve FFmpeg WASM and other static assets. */
function createStaticServer(): Promise<http.Server> {
	const server = http.createServer((req, res) => {
		const fullPath = resolveStaticFile({
			root: path.join(__dirname, "../../apps/web/dist"),
			requestUrl: req.url ?? "",
		});
		if (!fullPath) {
			res.writeHead(404, { "Content-Type": "text/plain" });
			res.end("File not found");
			return;
		}

		// Determine content type
		const ext = path.extname(fullPath).toLowerCase();
		const mimeTypes: MimeTypeMap = {
			".js": "application/javascript",
			".wasm": "application/wasm",
			".json": "application/json",
			".css": "text/css",
			".html": "text/html",
		};
		const contentType = mimeTypes[ext] || "application/octet-stream";

		// Set CORS headers to allow cross-origin requests
		res.setHeader("Access-Control-Allow-Origin", "*");
		res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
		res.setHeader("Access-Control-Allow-Headers", "Content-Type");
		res.setHeader("Content-Type", contentType);

		// Add Cross-Origin-Resource-Policy for COEP compatibility
		res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");

		// Stream the file
		const fileStream = fs.createReadStream(fullPath);
		fileStream.pipe(res);

		fileStream.on("error", (error: Error) => {
			logger.error("[Static Server] Error reading file:", error);
			res.writeHead(500, { "Content-Type": "text/plain" });
			res.end("Internal server error");
		});
	});

	return new Promise<http.Server>((resolve, reject) => {
		const BASE_PORT = 8080;
		const MAX_PORT = 8090;

		function tryListen(port: number): void {
			const errorHandler = (err: NodeJS.ErrnoException) => {
				if (err.code === "EADDRINUSE" && port < MAX_PORT) {
					logger.log(
						`[Static Server] Port ${port} in use, trying ${port + 1}...`
					);
					tryListen(port + 1);
				} else {
					reject(err);
				}
			};

			server.once("error", errorHandler);
			server.listen(port, "localhost", () => {
				// Remove the error listener on successful bind
				server.removeListener("error", errorHandler);
				staticServerPort = port;
				logger.log(`[Static Server] Started on http://localhost:${port}`);
				resolve(server);
			});
		}

		tryListen(BASE_PORT);
	});
}

/** Create the main BrowserWindow with CSP headers and protocol handling. */
function createWindow(): void {
	const isDev = !app.isPackaged && process.env.NODE_ENV === "development";
	// ③ "Replace" rather than "append" CSP - completely override all existing CSP policies
	session.defaultSession.webRequest.onHeadersReceived(
		(
			details: OnHeadersReceivedListenerDetails,
			callback: (response: HeadersReceivedResponse) => void
		) => {
			const responseHeaders = { ...details.responseHeaders };

			// Delete all existing CSP-related headers to ensure no conflicts
			Object.keys(responseHeaders).forEach((key: string) => {
				if (key.toLowerCase().includes("content-security-policy")) {
					delete responseHeaders[key];
				}
			});

			if (details.url.startsWith("qcut-hyperframes:")) {
				responseHeaders["Content-Security-Policy"] = [HYPERFRAMES_CSP];
				responseHeaders["Cross-Origin-Resource-Policy"] = ["cross-origin"];
				callback({ responseHeaders });
				return;
			}

			responseHeaders["Content-Security-Policy"] = [EDITOR_CSP];

			// Add COOP/COEP headers to support SharedArrayBuffer (required for FFmpeg WASM)
			responseHeaders["Cross-Origin-Opener-Policy"] = ["same-origin"];
			responseHeaders["Cross-Origin-Embedder-Policy"] = ["credentialless"];

			callback({ responseHeaders });
		}
	);

	// Create the main window
	mainWindow = new BrowserWindow({
		show: !process.env.QCUT_E2E_OFFSCREEN,
		width: 1600,
		height: 1000,
		minWidth: 960,
		minHeight: 640,
		icon: path.join(
			app.isPackaged ? process.resourcesPath : __dirname,
			process.platform === "darwin"
				? app.isPackaged
					? "icon.png"
					: "../../build/icon.png"
				: app.isPackaged
					? "icon.ico"
					: "../../build/icon.ico"
		),
		webPreferences: {
			nodeIntegration: false,
			contextIsolation: true,
			preload: path.join(__dirname, "./preload.js"),
			webSecurity: true,
			// Allow CORS for external APIs while maintaining security
			webviewTag: false,
		},
	});
	attachConsoleCapture({ window: mainWindow });

	// Size window to 80% of the screen and center it
	try {
		const { width: screenW, height: screenH } =
			screen.getPrimaryDisplay().workAreaSize;
		const { width: w, height: h } = resolveInitialWindowSize({
			workAreaWidth: screenW,
			workAreaHeight: screenH,
		});
		mainWindow.setSize(w, h);
		mainWindow.center();
		// Developer/E2E affordance: QCUT_WINDOW_DISPLAY="secondary" (or a
		// 1-based display index) opens the window centred on that display so a
		// test instance can stay off the user's primary screen.
		const targetDisplay = resolveRequestedDisplay({
			requested: process.env.QCUT_WINDOW_DISPLAY,
			displays: screen.getAllDisplays(),
			primaryId: screen.getPrimaryDisplay().id,
		});
		if (targetDisplay) {
			const area = targetDisplay.workArea;
			const size = resolveInitialWindowSize({
				workAreaWidth: area.width,
				workAreaHeight: area.height,
			});
			mainWindow.setBounds({
				x: area.x + Math.round((area.width - size.width) / 2),
				y: area.y + Math.round((area.height - size.height) / 2),
				width: size.width,
				height: size.height,
			});
			logger.log(
				`[window] QCUT_WINDOW_DISPLAY=${process.env.QCUT_WINDOW_DISPLAY} → display ${targetDisplay.id}, bounds ${JSON.stringify(mainWindow.getBounds())}`
			);
		}
	} catch {
		// Fallback for headless/CI environments without a display
	}

	// A window keeps its pixel size when dragged across displays, so one
	// sized on a large monitor overflows a smaller one. Re-fit it to
	// whichever display it lands on.
	{
		const window = mainWindow;
		let refitTimer: NodeJS.Timeout | null = null;
		const refitWindowToDisplay = () => {
			if (window.isDestroyed()) return;
			if (window.isFullScreen() || window.isMaximized()) return;
			const bounds = window.getBounds();
			const clamped = clampBoundsToWorkArea({
				bounds,
				workArea: screen.getDisplayMatching(bounds).workArea,
			});
			if (
				clamped.width !== bounds.width ||
				clamped.height !== bounds.height ||
				clamped.x !== bounds.x ||
				clamped.y !== bounds.y
			) {
				window.setBounds(clamped);
			}
		};
		const scheduleRefit = () => {
			if (refitTimer) clearTimeout(refitTimer);
			refitTimer = setTimeout(refitWindowToDisplay, 250);
		};
		// "move" fires for user drags and programmatic moves alike (macOS's
		// "moved" skips the latter); the debounce collapses the continuous
		// stream so the refit lands once the window comes to rest.
		window.on("move", scheduleRefit);
		screen.on("display-metrics-changed", scheduleRefit);
		screen.on("display-removed", scheduleRefit);
		window.on("closed", () => {
			if (refitTimer) clearTimeout(refitTimer);
			screen.removeListener("display-metrics-changed", scheduleRefit);
			screen.removeListener("display-removed", scheduleRefit);
		});
	}

	// E2E invisible mode: make window fully transparent so tests run
	// without stealing focus. Activated by QCUT_E2E_OFFSCREEN env var,
	// set automatically by `bun run test:e2e:bg`.
	if (process.env.QCUT_E2E_OFFSCREEN) {
		mainWindow.setOpacity(0);
		mainWindow.setIgnoreMouseEvents(true);
		logger.log("[E2E] Window hidden (opacity=0, ignoreMouseEvents=true)");
	}

	// Load the app: the dev server, or the custom app protocol (which
	// avoids file:// restrictions).
	const startUrl = isDev ? "http://localhost:5173" : "app://./index.html";
	{
		// A lost renderer process is logged, reported to editor commands and
		// `editor health`, and the window reloaded.
		const window = mainWindow;
		watchEditorRenderer({
			win: window,
			logger,
			loadStartPage: () => {
				window.loadURL(startUrl).catch((error: unknown) => {
					logger.error("[EditorWindow] Loading the start page failed:", error);
				});
			},
		});
	}
	mainWindow.loadURL(startUrl);
	if (isDev) {
		// Open DevTools in development
		mainWindow.webContents.openDevTools();
	}

	mainWindow.webContents.on("did-finish-load", () => {
		// Fresh page: buffer opened files until its FileOpenHandler pulls them.
		rendererFileOpenReady = false;
	});

	// Handle external links
	mainWindow.webContents.setWindowOpenHandler(({ url }) => {
		if (isSafeExternalLink({ url })) shell.openExternal(url);
		return { action: "deny" };
	});

	// Window event handlers
	mainWindow.on("closed", () => {
		mainWindow = null;
	});
}

// Headless recorder — runs a hidden BrowserWindow that services
// `offcut record` HTTP requests without showing any editor UI.
// See docs/task/recordly/22-cli-standalone-phase1-record-command.md.
const isHeadlessRecorder = process.argv.includes("--headless-recorder");
const isHeadlessRecorderDaemon =
	isHeadlessRecorder && process.argv.includes("--daemon");

// Headless CLI modes have no editor window to open files in.
if (!isHeadlessRecorder) {
	// Windows/Linux "Open With": the video path arrives as a launch argument.
	consumeOpenMediaPathsFromArgs(process.argv);
}

// Keep one running editor (single instance lock); a second launch focuses it.
// Headless-recorder processes deliberately bypass the lock so `offcut record`
// can start its own ephemeral hidden instance even when the desktop Offcut is
// already running. Skip both lock acquisition and the second-instance
// listener for the headless mode — that listener also touches mainWindow,
// which doesn't exist in headless processes.
if (!isHeadlessRecorder) {
	const gotTheLock = app.requestSingleInstanceLock();
	if (gotTheLock) {
		app.on("second-instance", (_event, commandLine) => {
			// "Open With" while Offcut is already running routes the video
			// into the existing instance instead of launching a second one.
			consumeOpenMediaPathsFromArgs(commandLine);

			if (mainWindow) {
				if (mainWindow.isMinimized()) {
					mainWindow.restore();
				}
				mainWindow.focus();
			}
		});
	} else {
		app.quit();
	}
}

// macOS: "Open With" delivers the file via open-file (fires before ready
// on cold launch — the path is buffered until the window finishes loading).
app.on("open-file", (event, filePath) => {
	if (isHeadlessRecorder) {
		return;
	}
	const mediaPath = extractOpenableMediaPath(filePath);
	if (!mediaPath) {
		return;
	}
	event.preventDefault();
	deliverOpenMediaFileToRenderer(mediaPath);
	if (mainWindow) {
		if (mainWindow.isMinimized()) {
			mainWindow.restore();
		}
		mainWindow.focus();
	}
});

if (isHeadlessRecorder) {
	app.whenReady().then(async () => {
		try {
			const { runHeadlessRecorder } = await import(
				"./headless-recorder/index.js"
			);
			await runHeadlessRecorder({ daemon: isHeadlessRecorderDaemon });
			logger.log(
				`[HeadlessRecorder] Ready (daemon=${isHeadlessRecorderDaemon})`
			);
		} catch (err: unknown) {
			const message = err instanceof Error ? err.message : String(err);
			logger.error("[HeadlessRecorder] Failed to start:", message);
			app.exit(1);
		}
	});
}

if (!isHeadlessRecorder) {
	app.whenReady().then(async () => {
		// Windows and OneDrive can move the Documents folder, and only this
		// process can ask where it is. The others inherit the answer.
		process.env[DOCUMENTS_FOLDER_ENV] = app.getPath("documents");
		// Another program, or an older QCut, may hold the usual port. Assistants
		// read the real one from the instance file.
		if (!process.env.QCUT_API_PORT) {
			try {
				process.env.QCUT_API_PORT = String(
					await findFreePort({ rangeStart: 8796, rangeEnd: 8898 })
				);
			} catch (error: unknown) {
				logger.warn("⚠️ No free port for the editor API:", String(error));
			}
		}
		// Mint the editor API token before any child process snapshots the
		// environment (utility HTTP server, PTY sessions, MCP server).
		const claudeApiToken = ensureClaudeApiToken();
		ipcMain.handle("claude:api-token:get", () => claudeApiToken.token);
		logger.log(
			claudeApiToken.source === "env"
				? "🔐 Editor API token taken from QCUT_API_TOKEN"
				: "🔐 Editor API token generated for this launch"
		);
		// Set macOS dock icon (requires PNG format)
		if (process.platform === "darwin" && app.dock) {
			const iconPath = app.isPackaged
				? path.join(process.resourcesPath, "icon.png")
				: path.join(__dirname, "../../build/icon.png");
			if (fs.existsSync(iconPath)) {
				app.dock.setIcon(iconPath);
			}
		}

		setupApplicationMenu();

		keepSessionOffline({
			session: session.defaultSession,
			onBlocked: ({ host }) =>
				logger.warn(`[Offline] Blocked a request to ${host}`),
		});

		// Register custom app:// protocol handler. Extracted into its own
		// module so headless-recorder mode can register it too.
		registerAppProtocol({ logger });
		registerDefaultHyperframesProtocol();

		// Start the static server to serve FFmpeg WASM files
		staticServer = await createStaticServer();

		// Register inline IPC handlers (audio/video, dialogs, storage, etc.)
		// before the window opens: it asks for some of them right away.
		registerMainIpcHandlers({
			getMainWindow: () => mainWindow,
			logger,
		});

		createWindow();
		// Editor API requests reopen the window this way after it was closed.
		registerMainWindowFactory(createWindow);
		// Register all IPC handlers with try/catch to prevent cascade failures
		const handlers: [string, () => void | Promise<void>][] = [
			["FFmpegIPC", setupFFmpegIPC],
			["ThemeIPC", setupThemeIPC],
			["FillerIPC", setupFillerIPC],
			["PtyIPC", setupUtilityPtyIPC],
			["AssistantConnectIPC", setupAssistantConnectIPC],
			["AIVideoHandlers", registerAIVideoHandlers],
			["SkillsIPC", setupSkillsIPC],
			["SkillsSyncIPC", setupSkillsSyncIPC],
			["WallpaperIPC", setupWallpaperIPC],
			["MediaImportIPC", setupMediaImportIPC],
			["ProjectFolderIPC", setupProjectFolderIPC],
			["ProjectJsonIPC", setupProjectJsonIPC],
			["ClaudeIPC", setupAllClaudeIPC],
			["RemotionFolderIPC", setupRemotionFolderIPC],
			["HyperframesIPC", setupHyperframesIPC],
			["ScreenRecordingIPC", setupScreenRecordingIPC],
			[
				"JianyingDraftExportIPC",
				() => {
					jianyingDraftExportController = setupJianyingDraftExportIPC({
						getMainWindow: () => mainWindow,
					});
				},
			],
			["JianyingTransitionIPC", setupJianyingTransitionIPC],
			["JianyingEffectIPC", setupJianyingEffectIPC],
			[
				"IndependentFilterIPC",
				() => {
					independentFilterController = setupIndependentFilterIPC({
						getMainWindow: () => mainWindow,
					});
				},
			],
			[
				"JianyingFilterLabIPC",
				() => {
					jianyingFilterLabController = setupJianyingFilterLabIPC({
						getMainWindow: () => mainWindow,
						watchCache: watchJianyingFilterCaches,
					});
				},
			],
			[
				"JianyingPortraitAdjustmentIPC",
				() => {
					jianyingPortraitAdjustmentController =
						setupJianyingPortraitAdjustmentIPC({
							getMainWindow: () => mainWindow,
						});
				},
			],
			["JianyingPersonCutoutIPC", setupJianyingPersonCutoutIPC],
			[
				"BodyPhotoLabIPC",
				() => {
					bodyPhotoLabController = setupBodyPhotoLabIPC({
						getMainWindow: () => mainWindow,
						service: createBodyPhotoLabService({
							getMainWindow: () => mainWindow,
							sourceRoot: app.isPackaged
								? app.getAppPath()
								: path.resolve(__dirname, "../.."),
							resourcesPath: process.resourcesPath,
							userDataPath: app.getPath("userData"),
							isPackaged: app.isPackaged,
							show: !process.env.QCUT_E2E_OFFSCREEN,
						}),
					});
				},
			],
			[
				"BeautyLabIPC",
				async () => {
					const sourceRoot = app.isPackaged
						? app.getAppPath()
						: path.resolve(__dirname, "../..");
					const backend = await createBeautyLabLiveCandidateBackend({
						sourceRoot,
						isPackaged: app.isPackaged,
					}).catch((error: unknown) => {
						logger.warn("Beauty Lab static audit unavailable:", String(error));
						return undefined;
					});
					beautyLabController = setupBeautyLabIPC({
						getMainWindow: () => mainWindow,
						candidateProvider: createBeautyLabCandidateProvider({ backend }),
						...createIndependentBeautyServices({
							sourceRoot,
							isPackaged: app.isPackaged,
							resourcesPath: process.resourcesPath,
							userDataPath: app.getPath("userData"),
							environment: process.env,
						}),
						...resolveBeautyLabResearchPaths({
							sourceRoot,
							isPackaged: app.isPackaged,
							environment: process.env,
						}),
					});
				},
			],
			[
				"JianyingMotionTrackingIPC",
				() => {
					jianyingMotionTrackingController = setupJianyingMotionTrackingIPC({
						getMainWindow: () => mainWindow,
					});
				},
			],
			[
				"JianyingBasicVideoIPC",
				() => {
					jianyingBasicVideoController = setupJianyingBasicVideoIPC({
						getMainWindow: () => mainWindow,
					});
				},
			],
			[
				"JianyingFontLabIPC",
				() => {
					jianyingFontLabController = setupJianyingFontLabIPC({
						getMainWindow: () => mainWindow,
					});
				},
			],
			[
				"JianyingTextStyleLabIPC",
				() => {
					jianyingTextStyleLabController = setupJianyingTextStyleLabIPC({
						getMainWindow: () => mainWindow,
						snapshotCacheFilePath: path.join(
							app.getPath("userData"),
							"jianying-text-lab-catalog-cache.json"
						),
					});
				},
			],
			[
				"JianyingTextRuntimeIPC",
				() => {
					jianyingTextRuntimeController = setupJianyingTextRuntimeIPC();
				},
			],
			[
				"JianyingEnvelopeKeyIPC",
				() => {
					jianyingEnvelopeKeyController = setupJianyingEnvelopeKeyIPC({
						getMainWindow: () => mainWindow,
					});
				},
			],
			[
				"JianyingSameProfileWritebackIPC",
				() => {
					jianyingSameProfileWritebackController =
						setupJianyingSameProfileWritebackIPC({
							getMainWindow: () => mainWindow,
						});
				},
			],
			[
				"JianyingProjectExportIPC",
				() => {
					jianyingProjectExportController = setupJianyingProjectExportIPC({
						getMainWindow: () => mainWindow,
					});
				},
			],
			[
				"JianyingDraftImportIPC",
				() => {
					jianyingDraftImportController = setupJianyingDraftImportIPC({
						getMainWindow: () => mainWindow,
					});
				},
			],
		];

		for (const [name, setup] of handlers) {
			try {
				await Promise.resolve(setup());
				console.log(`✅ ${name} registered`);
			} catch (err: unknown) {
				const message = err instanceof Error ? err.message : String(err);
				const stack = err instanceof Error ? err.stack : undefined;
				console.error(`❌ ${name} FAILED:`, message, stack);
			}
		}

		// Screenshot capture (needs mainWindow reference)
		ipcMain.handle(
			"screenshot:capture",
			async (_event: unknown, options?: { fileName?: string }) => {
				if (!mainWindow) throw new Error("No active window");
				return captureScreenshot(mainWindow, options);
			}
		);

		ipcMain.handle(
			"screenshot:captureFullScreenToClipboard",
			async (_event: unknown, options?: { displayId?: number }) =>
				captureFullScreenToClipboard(mainWindow, options)
		);

		ipcMain.handle("screenshot:listDisplays", () =>
			listScreenshotDisplays(mainWindow)
		);

		initFFmpegHealthCheck();
		migrateAIVideosToDocuments()
			.then(
				(result: {
					copied: number;
					skipped: number;
					projectsProcessed: number;
					errors: string[];
				}) => {
					console.log(
						`[AI Video Migration] Done: copied=${result.copied}, skipped=${result.skipped}, projects=${result.projectsProcessed}, errors=${result.errors.length}`
					);
					if (result.errors.length > 0) {
						console.warn("[AI Video Migration] Errors:", result.errors);
					}
				}
			)
			.catch((err: Error) => {
				console.error("[AI Video Migration] Failed:", err.message);
			});
		// Note: font-resolver removed - handler not implemented

		// Start utility process (HTTP server + PTY sessions)
		try {
			startUtilityProcess();
			logger.log("✅ Utility process started (HTTP server + PTY)");
		} catch (err: any) {
			logger.error("❌ Utility process failed to start:", err.message);
		}
		try {
			const apiPort = resolveQCutRuntimeEndpoint({}).port;
			writeClaudeInstanceInfo({ port: apiPort, token: claudeApiToken.token });
			claudeInstancePort = apiPort;
			logger.log(`🔐 Editor API instance published for port ${apiPort}`);
		} catch (err: any) {
			logger.warn("⚠️ Could not publish the editor API instance:", err.message);
		}

		// An `offcut` launcher the user installed keeps pointing at this app after
		// it moved (an update in place changes nothing, so this is a no-op then).
		refreshInstalledCliLauncher({ logger });
	});
} // end if (!isHeadlessRecorder)

// window-all-closed never quits the app on macOS, so the temp cleanup in
// that handler historically never ran there and $TMPDIR/qcut-* grew without
// bound. before-quit fires on every platform.
const deferBeautyLabQuit = createBeautyLabQuitGuard({
	resumeQuit: () => app.quit(),
	onError: (error) => logger.warn("Beauty Lab cleanup failed:", String(error)),
});

app.on("before-quit", (event) => {
	const beautyLab = beautyLabController;
	const bodyPhotoLab = bodyPhotoLabController;
	if (
		!isHeadlessRecorder &&
		deferBeautyLabQuit({
			event,
			dispose:
				beautyLab || bodyPhotoLab
					? async () => {
							const results = await Promise.allSettled([
								beautyLab?.dispose(),
								bodyPhotoLab?.dispose(),
							]);
							const failed = results.find(
								(result) => result.status === "rejected"
							);
							if (failed?.status === "rejected") throw failed.reason;
						}
					: undefined,
		})
	) {
		return;
	}
	if (claudeInstancePort !== null) {
		removeClaudeInstanceInfo({ port: claudeInstancePort });
		claudeInstancePort = null;
	}
	if (isHeadlessRecorder) return;
	jianyingDraftExportController?.dispose();
	jianyingDraftExportController = null;
	jianyingSameProfileWritebackController?.dispose();
	jianyingSameProfileWritebackController = null;
	jianyingProjectExportController?.dispose();
	jianyingProjectExportController = null;
	jianyingEnvelopeKeyController?.dispose();
	jianyingEnvelopeKeyController = null;
	jianyingDraftImportController?.dispose();
	jianyingDraftImportController = null;
	jianyingFilterLabController?.dispose();
	independentFilterController?.dispose();
	independentFilterController = null;
	jianyingFilterLabController = null;
	jianyingPortraitAdjustmentController?.dispose();
	jianyingPortraitAdjustmentController = null;
	beautyLabController?.dispose();
	beautyLabController = null;
	bodyPhotoLabController?.dispose();
	bodyPhotoLabController = null;
	jianyingMotionTrackingController?.dispose();
	jianyingMotionTrackingController = null;
	jianyingBasicVideoController?.dispose();
	jianyingBasicVideoController = null;
	jianyingFontLabController?.dispose();
	jianyingFontLabController = null;
	jianyingTextStyleLabController?.dispose();
	jianyingTextStyleLabController = null;
	jianyingTextRuntimeController?.dispose();
	jianyingTextRuntimeController = null;
	try {
		const { cleanupAllAudioFiles } = require("./audio-temp-handler.js");
		cleanupAllAudioFiles();
		const { cleanupAllVideoFiles } = require("./video-temp-handler.js");
		cleanupAllVideoFiles();
	} catch {
		// Cleanup must never block quitting.
	}
});

app.on("window-all-closed", () => {
	// The headless-recorder process owns no visible window, so a stray
	// window-close event must NOT tear down its daemon — otherwise a
	// transient renderer crash kills `offcut record` on Windows/Linux.
	if (isHeadlessRecorder) return;

	if (process.platform !== "darwin") {
		// Clean up audio temp files
		const { cleanupAllAudioFiles } = require("./audio-temp-handler.js");
		cleanupAllAudioFiles();

		// Clean up video temp files
		const { cleanupAllVideoFiles } = require("./video-temp-handler.js");
		cleanupAllVideoFiles();

		// Clean up utility process (PTY sessions + HTTP server)
		cleanupUtilityProcess();

		// Close the static server when quitting
		if (staticServer) {
			staticServer.close();
		}
		app.quit();
	}
});

app.on("activate", () => {
	if (BrowserWindow.getAllWindows().length === 0) {
		createWindow();
	}
});

// Export types for other modules
export type { Logger, MimeTypeMap, HandlerFunction };
