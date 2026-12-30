/**
 * PTY terminal and MCP sub-interfaces for ElectronAPI.
 */

export interface ElectronPtyOps {
	pty?: {
		spawn: (options?: {
			cols?: number;
			rows?: number;
			cwd?: string;
			command?: string;
			env?: Record<string, string>;
		}) => Promise<{ success: boolean; sessionId?: string; error?: string }>;
		write: (
			sessionId: string,
			data: string
		) => Promise<{ success: boolean; error?: string }>;
		resize: (
			sessionId: string,
			cols: number,
			rows: number
		) => Promise<{ success: boolean; error?: string }>;
		kill: (sessionId: string) => Promise<{ success: boolean; error?: string }>;
		killAll: () => Promise<{ success: boolean }>;
		onData: (
			callback: (data: { sessionId: string; data: string }) => void
		) => void;
		onExit: (
			callback: (data: {
				sessionId: string;
				exitCode: number;
				signal?: number;
			}) => void
		) => void;
		removeListeners: () => void;
	};
}

export interface ElectronMcpOps {
	mcp?: {
		onAppHtml: (
			callback: (data: { html: string; toolName?: string }) => void
		) => void;
		removeListeners: () => void;
	};
}
