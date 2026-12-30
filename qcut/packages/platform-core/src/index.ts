/**
 * @qcut/platform-core — Platform-agnostic API contract for Offcut.
 *
 * @module @qcut/platform-core
 */

// Base types and capability enum
export {
	PlatformCapability,
	type ThemeSource,
	type FileDialogFilter,
	type FileInfo,
	type SaveBlobResult,
} from "./types/base.js";

// Core API namespaces
export type {
	PlatformFilesAPI,
	PlatformStorageAPI,
	PlatformThemeAPI,
	PlatformShellAPI,
} from "./types/core-api.js";

// Media API namespaces
export type {
	PlatformAudioAPI,
	PlatformVideoAPI,
	PlatformScreenshotAPI,
	PlatformScreenRecordingAPI,
	PlatformFFmpegAPI,
	PlatformVideoEnhancements,
	PlatformVideoFramePreviewOptions,
	PlatformVideoFramePreviewResult,
	PlatformVideoCompositionFramePreviewOptions,
	PlatformVideoCompositionFramePreviewResult,
	PlatformVideoPreviewProxyOptions,
	PlatformVideoPreviewProxyResult,
	PlatformVideoPreviewProxyProgress,
	PlatformAlphaPlaybackProxyResult,
	PlatformAudioWaveformOptions,
	PlatformAudioWaveformResult,
} from "./types/media-api.js";

// Integration API namespaces
export type {
	PlatformPtyAPI,
	PlatformMcpAPI,
	PlatformSkillsAPI,
	PlatformMediaImportAPI,
	PlatformProjectFolderAPI,
	PlatformProjectJsonAPI,
	PlatformRemotionFolderAPI,
	PlatformHyperframesAPI,
	PlatformHyperframesRenderProgress,
	PlatformHyperframesVariableValue,
	PlatformUpdatesAPI,
	PlatformCliLauncherAPI,
	PlatformCliLauncherInstallOutcome,
	PlatformCliLauncherState,
	PlatformCliLauncherTarget,
	PlatformFillerAnalysisAPI,
} from "./types/integration-api.js";

export type {
	LocalStickerLabMimeType,
	LocalStickerLabSourceKind,
	LocalStickerLabPlayback,
	LocalStickerLabAsset,
	LocalStickerLabReference,
	LocalStickerLabCategory,
	LocalStickerLabCatalog,
	LocalStickerLabWarning,
	LocalStickerLabDiscovery,
	LocalStickerLabReadResult,
	PlatformStickerLabAPI,
} from "./types/sticker-lab-api.js";

// Claude API namespaces
export type {
	PlatformClaudeAPI,
	PlatformClaudeMediaAPI,
	PlatformClaudeTimelineAPI,
	PlatformClaudeTransactionAPI,
	PlatformClaudeProjectAPI,
	PlatformClaudeExportAPI,
	PlatformClaudeDiagnosticsAPI,
	PlatformClaudeAnalyzeAPI,
	PlatformSceneEngine,
	PlatformSceneEngineChoice,
	PlatformSceneEngineAvailability,
	PlatformSceneEnginesStatus,
	PlatformClaudeEventsAPI,
	PlatformClaudeNotificationsAPI,
	PlatformClaudeNavigatorAPI,
	PlatformClaudeScreenRecordingBridgeAPI,
	PlatformClaudeUiAPI,
	PlatformAgentPointerAction,
	PlatformAgentPointerVisualState,
	PlatformClaudePointerAPI,
	PlatformClaudeStateAPI,
	PlatformClaudeProjectCrudAPI,
} from "./types/claude-api.js";

// Root PlatformAPI
export type { PlatformAPI } from "./types/platform.js";

// Capabilities
export {
	PlatformUnsupportedError,
	PLATFORM_CAPABILITIES,
	isPlatformCapable,
	getMissingCapabilities,
} from "./capabilities.js";

// Provider
export { initPlatform, platform } from "./provider.js";
