import {
	createEditorEffectRenderer,
	independentDefinition,
	independentEditorStatus,
} from "../qcut-independent-effect/editor.js";
import { renderIndependentEffect } from "../qcut-independent-effect/render.js";
import { access, constants } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { app, ipcMain } from "electron";
import {
	INDEPENDENT_EFFECT_FRAME_CHANNEL,
	type IndependentEffectFrameRequest,
	JIANYING_EFFECT_COVER_CHANNEL,
	JIANYING_EFFECT_DOWNLOAD_CHANNEL,
	JIANYING_EFFECT_PREVIEW_CHANNEL,
	JIANYING_EFFECT_RENDER_CHANNEL,
	JIANYING_EFFECT_STATUS_CHANNEL,
	type JianyingEffectCoverRequest,
	type JianyingEffectCoverResult,
	type JianyingEffectDownloadRequest,
	type JianyingEffectDownloadResult,
	type JianyingEffectPreviewRequest,
	type JianyingEffectRenderRequest,
	type JianyingEffectRenderResult,
} from "./jianying-effect-contract.js";
import { getJianyingEffectCover } from "./cover-cache.js";
import {
	downloadJianyingEffectPackage,
	ensureQCutManagedEffectPackage,
} from "./download.js";
import { getJianyingEffectPreview } from "./preview-cache.js";
import { renderJianyingEffectClip } from "./render.js";
import { inspectJianyingEffectRuntime } from "./runtime-discovery.js";

const PREVIEW_ERROR_MESSAGE =
	"Could not generate the local JianYing effect preview. Check the local runtime and effect package.";
const MAX_DIMENSION = 16_384;
const MAX_FRAME_RATE = 240;
/** Long enough for any real clip, short of the range that breaks llround. */
const MAX_TIMELINE_SECONDS = 24 * 60 * 60;

/**
 * Renders are written into scratch space, so the destination is confined to
 * the directories Offcut itself uses — otherwise a renderer could name any path
 * and ffmpeg's -y would overwrite it.
 */
function writableRoots(): string[] {
	const roots = [os.tmpdir()];
	try {
		roots.push(app.getPath("userData"), app.getPath("temp"));
	} catch {
		// getPath throws before the app is ready; tmpdir alone still bounds it.
	}
	return roots.map((root) => path.resolve(root));
}

function isInsideWritableRoot({ target }: { target: string }): boolean {
	const resolved = path.resolve(target);
	return writableRoots().some(
		(root) => resolved === root || resolved.startsWith(root + path.sep)
	);
}

/**
 * The renderer supplies these paths, so they are checked here rather than
 * handed straight to ffmpeg and the native bridge.
 */
async function validateRenderRequest({
	request,
}: {
	request: JianyingEffectRenderRequest;
}): Promise<void> {
	if (!path.isAbsolute(request.inputPath)) {
		throw new Error("Effect render input must be an absolute path.");
	}
	if (!path.isAbsolute(request.outputPath)) {
		throw new Error("Effect render output must be an absolute path.");
	}
	if (path.resolve(request.inputPath) === path.resolve(request.outputPath)) {
		throw new Error("Effect render output cannot overwrite the input.");
	}
	if (!isInsideWritableRoot({ target: request.outputPath })) {
		throw new Error(
			"Effect render output must be inside Offcut's temporary directory."
		);
	}
	await access(request.inputPath, constants.R_OK).catch(() => {
		throw new Error(`Could not read effect render input: ${request.inputPath}`);
	});

	const { width, height, frameRate } = request;
	if (
		!Number.isInteger(width) ||
		!Number.isInteger(height) ||
		width <= 0 ||
		height <= 0 ||
		width > MAX_DIMENSION ||
		height > MAX_DIMENSION
	) {
		throw new Error("Invalid effect render size.");
	}
	if (
		!Number.isFinite(frameRate) ||
		frameRate <= 0 ||
		frameRate > MAX_FRAME_RATE
	) {
		throw new Error("Invalid effect render frame rate.");
	}
	// Unbounded seconds reach std::llround in the native probe, where a value
	// like 1e300 is undefined behaviour.
	for (const [label, value] of [
		["start time", request.startSeconds ?? 0],
		["Duration", request.durationSeconds ?? 1],
	] as const) {
		if (!Number.isFinite(value) || value < 0 || value > MAX_TIMELINE_SECONDS) {
			throw new Error(`Invalid effect ${label}.`);
		}
	}
	if (request.durationSeconds !== undefined && request.durationSeconds <= 0) {
		throw new Error("Effect duration must be greater than 0.");
	}

	for (const entry of request.adjustValues ?? []) {
		// The bridge receives these as a "key=value,…" env string.
		if (!/^[a-z0-9_]+$/i.test(entry.key)) {
			throw new Error(`Invalid effect parameter name: ${entry.key}`);
		}
		if (!Number.isFinite(entry.value)) {
			throw new Error(`Invalid effect parameter value: ${entry.key}`);
		}
	}
}

export function setupJianyingEffectIPC(): void {
	const renderers = new WeakMap<
		Electron.WebContents,
		ReturnType<typeof createEditorEffectRenderer>
	>();
	ipcMain.handle(
		INDEPENDENT_EFFECT_FRAME_CHANNEL,
		({ sender }, request: IndependentEffectFrameRequest) => {
			let renderer = renderers.get(sender);
			if (!renderer) {
				const owner = createEditorEffectRenderer();
				sender.once("destroyed", () => {
					void owner.dispose();
				});
				renderers.set(sender, owner);
				renderer = owner;
			}
			return renderer.frame({ request });
		}
	);
	ipcMain.handle(
		JIANYING_EFFECT_STATUS_CHANNEL,
		async (_event, options?: { backend: string }) => {
			if (options?.backend === "independent") return independentEditorStatus();
			if (options?.backend && options.backend !== "native")
				throw new Error("Unknown effect engine.");
			const inspection = await inspectJianyingEffectRuntime();
			return inspection.status;
		}
	);

	ipcMain.handle(
		JIANYING_EFFECT_COVER_CHANNEL,
		async (
			_event,
			request: JianyingEffectCoverRequest
		): Promise<JianyingEffectCoverResult> => {
			if (
				typeof request?.effectId !== "string" ||
				!/^\d{1,32}$/.test(request.effectId)
			) {
				throw new Error("Invalid effect ID.");
			}
			return getJianyingEffectCover({ effectId: request.effectId });
		}
	);

	ipcMain.handle(
		JIANYING_EFFECT_DOWNLOAD_CHANNEL,
		async (
			_event,
			request: JianyingEffectDownloadRequest
		): Promise<JianyingEffectDownloadResult> => {
			// The renderer only names an effect; URL, checksum and destination all
			// come from the main process's own catalog read.
			if (
				typeof request?.effectId !== "string" ||
				!/^\d{1,32}$/.test(request.effectId)
			) {
				throw new Error("Invalid effect ID.");
			}
			return downloadJianyingEffectPackage({ effectId: request.effectId });
		}
	);

	ipcMain.handle(
		JIANYING_EFFECT_PREVIEW_CHANNEL,
		async (_event, request: JianyingEffectPreviewRequest) => {
			try {
				return await getJianyingEffectPreview({ request });
			} catch (cause) {
				// The user-facing reasons ("needs Jianying algorithms", "package
				// missing") are written for them — only unknown failures collapse
				// into the generic message, and the cause is always logged.
				console.error("[jianying-effect] preview failed", cause);
				throw cause instanceof Error && cause.message
					? cause
					: new Error(PREVIEW_ERROR_MESSAGE);
			}
		}
	);

	ipcMain.handle(
		JIANYING_EFFECT_RENDER_CHANNEL,
		async (
			_event,
			request: JianyingEffectRenderRequest
		): Promise<JianyingEffectRenderResult> => {
			if (request.backend === "independent") {
				await validateRenderRequest({ request });
				const definition = independentDefinition(request);
				const counts = await renderIndependentEffect({
					definition,
					inputPath: request.inputPath,
					outputPath: request.outputPath,
					width: request.width,
					height: request.height,
					frameRate: request.frameRate,
					startSeconds: request.startSeconds ?? 0,
					durationSeconds: request.durationSeconds ?? 3,
					adjustValues: request.adjustValues,
				});
				return {
					effectId: request.effectId,
					outputPath: request.outputPath,
					...counts,
				};
			}
			if (request.backend && request.backend !== "native")
				throw new Error("Unknown effect engine.");
			const inspection = await inspectJianyingEffectRuntime();
			const definition = inspection.effects.find(
				(effect) => effect.id === request.effectId
			);
			if (!definition) {
				throw new Error(`Local JianYing effect not found: ${request.effectId}`);
			}
			if (!definition.supported) {
				throw new Error(
					definition.unsupportedReason ??
						"This effect does not support local rendering yet."
				);
			}
			if (!definition.installed) {
				throw new Error(
					`This effect's package has not been downloaded yet: ${definition.name}`
				);
			}
			if (
				request.packageHash &&
				request.packageHash !== definition.packageHash
			) {
				throw new Error(
					`The local JianYing effect package has changed: ${definition.name} (expected ${request.packageHash}, got ${definition.packageHash})`
				);
			}
			await validateRenderRequest({ request });
			const cachedPackage = await ensureQCutManagedEffectPackage({
				effectId: definition.effectId,
			});

			const counts = await renderJianyingEffectClip({
				inspection,
				definition: {
					...definition,
					packagePath: cachedPackage.packagePath,
				},
				inputPath: request.inputPath,
				outputPath: request.outputPath,
				width: request.width,
				height: request.height,
				frameRate: request.frameRate,
				startSeconds: request.startSeconds,
				durationSeconds: request.durationSeconds,
				adjustValues: request.adjustValues,
			});

			return {
				effectId: request.effectId,
				outputPath: request.outputPath,
				...counts,
			};
		}
	);
}
