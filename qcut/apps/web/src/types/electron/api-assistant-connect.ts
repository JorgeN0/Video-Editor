import type {
	AssistantConnectStatus,
	AssistantTarget,
	ConnectResult,
} from "../../../../../electron/assistant-connect/service";

export type { AssistantConnectStatus, AssistantTarget, ConnectResult };

export interface ElectronAssistantConnectOps {
	assistantConnect?: {
		status: () => Promise<AssistantConnectStatus>;
		connect: (request: { target: AssistantTarget }) => Promise<ConnectResult>;
		/** Shows the extension file in its folder, to install it by hand. */
		showFile: () => Promise<void>;
	};
}
