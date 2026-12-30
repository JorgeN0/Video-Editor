/** App shell operations. */
import type {
	CliLauncherInstallResult,
	CliLauncherState,
} from "../../cli-launcher.js";

export interface UpdatesAPI {
	updates?: {
		/** The `offcut` launcher on PATH that runs this app's bundled command. */
		cliLauncher?: {
			getState: () => Promise<CliLauncherState>;
			install: (options?: { replaceForeign?: boolean }) => Promise<
				| { success: true; state: CliLauncherInstallResult }
				| {
						success: false;
						reason: "foreign-file" | "write-failed";
						error: string;
				  }
			>;
		};
	};
}

/** App-level shell integration: version info and OS "Open With" events. */
export interface AppShellAPI {
	/** Date-based release version, e.g. "2026.07.26.5". */
	getAppVersion: () => Promise<string>;
	/** Fired when the OS opens a video file with Offcut ("Open With"). */
	onOpenMediaFile: (callback: (filePath: string) => void) => () => void;
	/** Drains files opened before the renderer handler mounted. */
	getPendingOpenMediaFiles: () => Promise<string[]>;
}
