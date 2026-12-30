/**
 * Handler Registry Map — maps command names to handler functions.
 *
 * Replaces the monolithic switch statement in runner.ts with a
 * typed lookup table. Handler functions are unchanged; only the
 * dispatch mechanism is different.
 *
 * @module electron/native-pipeline/cli/cli-runner/handler-map
 */

import type { CLIRunOptions, CLIResult, ProgressFn } from "./types.js";

import {
	handleAnalyzeIndex,
	handleAnalyzeInspect,
	handleEditPlan,
	handleEditVerify,
} from "../cli-handlers-editorial.js";
import { handleAnalyzeShots } from "../cli-handlers-analyze-shots.js";
import { handleStampImage } from "../cli-handlers-stamp.js";
import {
	runCleanAudio,
	parseCleanAudioOptions,
} from "../../editorial/clean-audio-runner.js";
import {
	handleSubtitleStyle,
	handleSubtitleExport,
} from "../cli-handlers-subtitle.js";
import { handleRecord } from "../cli-handlers-record.js";
import { handleRecordDaemon } from "../cli-handlers-record-daemon.js";
import { handleSystemDoctor } from "../cli-handlers-system-doctor.js";
import { handlePortraitFilter } from "../cli-handlers-portrait-filter.js";
import { handleStickerOverlay } from "../cli-handlers-stickers.js";
import {
	handleStickerLabRoot,
	handleStickerLabSetRoot,
	handleStickerLabResetRoot,
	handleStickerLabCatalogs,
	handleStickerLabCategories,
	handleStickerLabItems,
	handleStickerLabSearch,
} from "../cli-handlers-sticker-lab.js";
import { handleInstancesCommand } from "../instance-selection.js";
import {
	handleTransitionDoctor,
	handleTransitionList,
	handleTransitionRender,
} from "../cli-handlers-jianying-transitions.js";
import {
	handleCliInstall,
	handleCliStatus,
} from "../cli-handlers-cli-launcher.js";
import {
	handleInitProject,
	handleOrganizeProject,
	handleStructureInfo,
} from "../cli-handlers-project.js";
import {
	handleFilterLabCompare,
	handleFilterLabList,
	handleFilterLabMatch,
	handleFilterLabVerify,
} from "../cli-handlers-filter-lab.js";
import { handleFilterLabCatalog } from "../cli-handlers-filter-lab-catalog.js";
import { handleFilterLabPipeline } from "../cli-handlers-filter-lab-pipeline.js";
import { handleFilterLabRender } from "../cli-handlers-filter-lab-render.js";
import {
	handleFilterLabIndependent,
	handleIndependentFilterCatalog,
} from "../cli-handlers-filter-lab-independent.js";
import {
	handleFilterLabCoverage,
	handleFilterLabVerifyBatch,
} from "../cli-handlers-filter-lab-batch.js";
import {
	handleTextLabAnimations,
	handleTextLabFonts,
	handleTextLabList,
	handleTextLabRender,
} from "../cli-handlers-text-lab.js";
import {
	handleEffectLabDoctor,
	handleEffectLabList,
	handleEffectLabRender,
	handleEffectLabSearch,
} from "../cli-handlers-effect-lab.js";
import {
	handleComposeProject,
	handleComposeRender,
	handleComposeSchema,
	handleComposeValidate,
} from "../cli-handlers-compose.js";
import {
	handleComposeApply,
	handleComposeSnapshot,
} from "../cli-handlers-compose-editor.js";
import { handleComposePlan } from "../cli-handlers-compose-plan.js";
import { handleVideoLabDeflicker } from "../cli-handlers-video-lab.js";

/**
 * Unified handler signature.
 * Handlers that don't need all params simply ignore them.
 */
export type CommandHandler = (
	options: CLIRunOptions,
	onProgress: ProgressFn,
	signal: AbortSignal
) => Promise<CLIResult>;

/** Wrap a handler that only needs options. */
function wrap(
	fn: (options: CLIRunOptions) => CLIResult | Promise<CLIResult>
): CommandHandler {
	return async (options) => fn(options);
}

/** Wrap a handler that takes no args. */
function wrap0(fn: () => CLIResult | Promise<CLIResult>): CommandHandler {
	return async () => fn();
}

/** Wrap a handler that takes (options, progress). */
function wrapOP(
	fn: (options: CLIRunOptions, onProgress: ProgressFn) => Promise<CLIResult>
): CommandHandler {
	return async (options, onProgress) => fn(options, onProgress);
}

/** Wrap a handler that takes (options, progress, signal). */
function wrapOPS(
	fn: (
		options: CLIRunOptions,
		onProgress: ProgressFn,
		signal: AbortSignal
	) => Promise<CLIResult>
): CommandHandler {
	return async (options, onProgress, signal) =>
		fn(options, onProgress, signal);
}

function wrapTransition(
	handler: (
		options: CLIRunOptions,
		onProgress: ProgressFn,
		signal: AbortSignal
	) => CLIResult | Promise<CLIResult>
): CommandHandler {
	return async (options, onProgress, signal) => {
		try {
			return await handler(options, onProgress, signal);
		} catch (error) {
			return {
				success: false,
				error: error instanceof Error ? error.message : String(error),
			};
		}
	};
}

/**
 * Map of command names to handler functions.
 * Editor commands (editor:*) are NOT in this map — they use
 * the handleEditorCommand dispatcher via wildcard fallback.
 */
export const HANDLER_MAP: Record<string, CommandHandler> = {
	"cli-install": wrapOPS(handleCliInstall),
	"cli-status": wrapOPS(handleCliStatus),
	"compose-plan": wrapOPS(handleComposePlan),
	"compose-snapshot": wrapOPS(handleComposeSnapshot),
	"compose-apply": wrapOPS(handleComposeApply),
	"compose-validate": wrapOPS(handleComposeValidate),
	"compose-render": wrapOPS(handleComposeRender),
	"compose-project": wrapOPS(handleComposeProject),
	"compose-schema": wrap0(handleComposeSchema),
	"video-lab-deflicker": wrapOPS(handleVideoLabDeflicker),
	"instances-list": wrap(handleInstancesCommand),
	"instances-use": wrap(handleInstancesCommand),
	"filter-lab-list": wrap((options) =>
		handleFilterLabList({ json: options.json })
	),
	"filter-lab-render": wrapOPS((options, onProgress, signal) =>
		handleFilterLabRender({ options, onProgress, signal })
	),
	"filter-lab-render-independent": wrapOPS((options, onProgress, signal) =>
		handleFilterLabIndependent({ options, onProgress, signal })
	),
	"filter-lab-catalog-independent": wrapOPS(() =>
		handleIndependentFilterCatalog()
	),
	"filter-lab-pipeline": wrapOPS((options, onProgress, signal) =>
		handleFilterLabPipeline({ options, onProgress, signal })
	),
	"filter-lab-catalog": wrap((options) =>
		handleFilterLabCatalog({
			json: options.json,
			sample: options.sample ? Number(options.sample) : undefined,
			seed: options.seed ? Number(options.seed) : undefined,
			stratify: options.stratify ? String(options.stratify) : undefined,
		})
	),
	"filter-lab-verify-batch": wrap((options) =>
		handleFilterLabVerifyBatch({
			manifest: options.manifest ? String(options.manifest) : undefined,
		})
	),
	"filter-lab-coverage": wrap((options) =>
		handleFilterLabCoverage({
			stratify: options.stratify ? String(options.stratify) : undefined,
			referenceKind: options.referenceKind
				? String(options.referenceKind)
				: undefined,
			details: options.details,
		})
	),
	"filter-lab-compare": wrap((options) =>
		handleFilterLabCompare({
			resourceId: options.resourceId ? String(options.resourceId) : undefined,
			lutId: options.lutId ? String(options.lutId) : undefined,
			limit: options.limit ? Number(options.limit) : undefined,
			sample: options.sample ? String(options.sample) : undefined,
		})
	),
	"filter-lab-match": wrap((options) =>
		handleFilterLabMatch({
			worst: options.worst ? Number(options.worst) : undefined,
			sample: options.sample ? String(options.sample) : undefined,
		})
	),
	"filter-lab-verify": wrap((options) =>
		handleFilterLabVerify({
			resourceId: options.resourceId,
			filterVersion: options.filterVersion,
			referenceKind: options.referenceKind,
			referenceFrame: options.referenceFrame,
			candidateFrame: options.candidateFrame,
			referenceMask: options.referenceMask,
			candidateMask: options.candidateMask,
			referenceVideo: options.referenceVideo,
			candidateVideo: options.candidateVideo,
		})
	),
	"text-lab-fonts": wrap(handleTextLabFonts),
	"text-lab-list": wrap(handleTextLabList),
	"text-lab-animations": wrap(handleTextLabAnimations),
	"text-lab-render": wrapOP(handleTextLabRender),
	"effect-lab-list": wrap(handleEffectLabList),
	"effect-lab-list-independent": wrap(handleEffectLabList),
	"effect-lab-search": wrap(handleEffectLabSearch),
	"effect-lab-doctor": wrap(handleEffectLabDoctor),
	"effect-lab-render": wrapOP(handleEffectLabRender),
	"effect-lab-render-independent": wrapOPS((options, progress, signal) =>
		handleEffectLabRender(options, progress, undefined, signal)
	),
	"sticker-lab-root": wrap(handleStickerLabRoot),
	"sticker-lab-set-root": wrap(handleStickerLabSetRoot),
	"sticker-lab-reset-root": wrap(handleStickerLabResetRoot),
	"sticker-lab-catalogs": wrap(handleStickerLabCatalogs),
	"sticker-lab-categories": wrap(handleStickerLabCategories),
	"sticker-lab-items": wrap(handleStickerLabItems),
	"sticker-lab-search": wrap(handleStickerLabSearch),
	"transition-list": wrapTransition(handleTransitionList),
	"transition-doctor": wrapTransition(handleTransitionDoctor),
	"transition-render": wrapTransition(handleTransitionRender),
	"stamp-image": wrapOP(handleStampImage),
	// ── Standalone screen recording ──
	record: wrapOPS(handleRecord),
	"record-daemon": wrapOPS(handleRecordDaemon),

	// ── Analysis ──
	"analyze-index": handleAnalyzeIndex,
	"analyze-inspect": handleAnalyzeInspect,
	"analyze-shots": wrapOPS(handleAnalyzeShots),
	"system-doctor": wrap0(handleSystemDoctor),

	// ── Project ──
	"init-project": wrap(handleInitProject),
	"organize-project": wrap(handleOrganizeProject),
	"structure-info": wrap(handleStructureInfo),

	// ── Subtitle ──
	"subtitle-style": wrapOP(handleSubtitleStyle),
	"subtitle-export": wrapOPS(handleSubtitleExport),
	"portrait-filter": wrapOPS(handlePortraitFilter),
	"sticker-overlay": wrapOPS(handleStickerOverlay),

	// ── Editorial ──
	"clean-audio": async (options, onProgress, signal) =>
		runCleanAudio(parseCleanAudioOptions(options), onProgress, signal),
	"edit-plan": handleEditPlan,
	"edit-verify": handleEditVerify,

};
