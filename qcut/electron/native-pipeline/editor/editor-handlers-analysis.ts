/**
 * Editor Handlers — Analysis
 *
 * CLI handlers for editor:analyze:* commands.
 * Each handler proxies to the Offcut HTTP API via EditorApiClient.
 *
 * @module electron/native-pipeline/editor-handlers-analysis
 */

import type { EditorApiClient } from "../editor/editor-api-client.js";
import type { CLIRunOptions, CLIResult } from "../cli/cli-runner/types.js";
import { resolveJsonInput } from "./editor-api-types.js";
// ---------------------------------------------------------------------------
// Dispatcher
// ---------------------------------------------------------------------------

/** Dispatch analysis sub-commands to their handlers. */
export async function handleAnalysisCommand(
	client: EditorApiClient,
	options: CLIRunOptions
): Promise<CLIResult> {
	const action = options.command.split(":").slice(2).join(":");

	try {
		return await dispatchAnalyze(client, action, options);
	} catch (err) {
		return {
			success: false,
			error: err instanceof Error ? err.message : String(err),
		};
	}
}

// ---------------------------------------------------------------------------
// Analyze dispatcher
// ---------------------------------------------------------------------------

async function dispatchAnalyze(
	client: EditorApiClient,
	action: string,
	opts: CLIRunOptions
): Promise<CLIResult> {
	switch (action) {
		case "scenes":
			return analyzeScenes(client, opts);
		case "engines":
			return analyzeEngines(client);
		case "fillers":
			return analyzeFillers(client, opts);
		case "beats":
			return analyzeBeats(client, opts);
		default:
			return { success: false, error: `Unknown analyze action: ${action}` };
	}
}

// ---------------------------------------------------------------------------
// Analyze handlers
// ---------------------------------------------------------------------------

async function analyzeScenes(
	client: EditorApiClient,
	opts: CLIRunOptions
): Promise<CLIResult> {
	if (!opts.projectId) return { success: false, error: "Missing --project-id" };
	if (!opts.mediaId) return { success: false, error: "Missing --media-id" };

	const body: Record<string, unknown> = { mediaId: opts.mediaId };
	if (opts.engine) body.engine = opts.engine;
	if (opts.threshold !== undefined) body.threshold = opts.threshold;
	const data = await client.post(
		`/api/claude/analyze/${opts.projectId}/scenes`,
		body
	);
	return { success: true, data };
}

/** Which shot-detection engines this machine can run. */
async function analyzeEngines(client: EditorApiClient): Promise<CLIResult> {
	const data = await client.get("/api/claude/analyze/engines");
	return { success: true, data };
}

async function analyzeFillers(
	client: EditorApiClient,
	opts: CLIRunOptions
): Promise<CLIResult> {
	if (!opts.projectId) return { success: false, error: "Missing --project-id" };

	if (!opts.data) return { success: false, error: "Missing --data (words)" };

	const body: Record<string, unknown> = {};
	if (opts.mediaId) body.mediaId = opts.mediaId;

	// Words to analyze, via --data
	{
		const parsed = await resolveJsonInput(opts.data);
		if (Array.isArray(parsed)) {
			body.words = parsed;
		} else if (
			typeof parsed === "object" &&
			parsed !== null &&
			"words" in parsed
		) {
			body.words = (parsed as { words: unknown }).words;
		}
	}

	const data = await client.post(
		`/api/claude/analyze/${opts.projectId}/fillers`,
		body
	);
	return { success: true, data };
}

/** Analyze audio beats and BPM for a media file. */
async function analyzeBeats(
	client: EditorApiClient,
	opts: CLIRunOptions
): Promise<CLIResult> {
	if (!opts.projectId) return { success: false, error: "Missing --project-id" };
	if (!opts.mediaId) return { success: false, error: "Missing --media-id" };

	const body: Record<string, unknown> = { mediaId: opts.mediaId };
	if (opts.threshold !== undefined) body.threshold = opts.threshold;

	const data = await client.post(
		`/api/claude/analyze/${opts.projectId}/beats`,
		body
	);
	return { success: true, data };
}
