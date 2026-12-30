/**
 * Claude Filler Detection HTTP Handler
 * Pattern-based filler word and stutter detection, fully offline.
 * Serves both the renderer (IPC) and the HTTP API.
 */

import { ipcMain } from "electron";
import { claudeLog } from "../utils/logger.js";
import { sanitizeProjectId } from "../utils/helpers.js";
import type {
	FillerAnalysisRequest,
	FillerAnalysisResult,
	FillerWord,
	SilenceGap,
} from "../../types/claude-api";

const HANDLER_NAME = "Filler";
const LONG_SILENCE_THRESHOLD = 1.0; // seconds
const LONG_SILENCE_SECONDS = 1.5;

interface AnalyzeWordItem {
	id: string;
	text: string;
	start: number;
	end: number;
	type: "word" | "spacing";
	speaker_id?: string;
}

interface AnalyzeFillersResult {
	filteredWordIds: FilterDecision[];
	provider: "pattern";
}

interface FilterDecision {
	id: string;
	reason: string;
	scope?: "word" | "sentence";
}

/** Detect filler words and stutters using regex pattern matching */
function analyzeWithPatternMatch({
	words,
}: {
	words: AnalyzeWordItem[];
}): AnalyzeFillersResult {
	try {
		const fillerWords = new Set([
			"um",
			"uh",
			"ah",
			"er",
			"erm",
			"hmm",
			"mmm",
			"uhh",
			"umm",
			"嗯",
			"呃",
			"额",
			"呃呃",
			"那个",
			"就是",
			"然后",
			"对吧",
			"你知道吧",
		]);

		const decisions: FilterDecision[] = [];
		const wordItems = words.filter((word) => word.type === "word");

		for (const word of words) {
			if (word.type === "word") {
				const cleaned = normalizeWordText({ text: word.text });
				if (fillerWords.has(cleaned)) {
					decisions.push({
						id: word.id,
						reason: "common filler word",
						scope: "word",
					});
				}
			}

			if (word.type === "spacing") {
				const gapDuration = Math.max(0, word.end - word.start);
				if (gapDuration > LONG_SILENCE_SECONDS) {
					decisions.push({
						id: word.id,
						reason: `${gapDuration.toFixed(1)}s silence gap`,
						scope: "word",
					});
				}
			}
		}

		for (let index = 0; index < wordItems.length - 1; index += 1) {
			const current = wordItems[index];
			const next = wordItems[index + 1];
			const currentText = normalizeWordText({ text: current.text });
			const nextText = normalizeWordText({ text: next.text });
			if (!currentText || currentText !== nextText) {
				continue;
			}

			const gap = Math.max(0, next.start - current.end);
			if (gap <= 0.5) {
				decisions.push({
					id: current.id,
					reason: "stutter repetition",
					scope: "word",
				});
			}
		}

		return {
			filteredWordIds: mergeDecisions({ decisions }),
			provider: "pattern",
		};
	} catch (error) {
		claudeLog.error(HANDLER_NAME, "Pattern analysis failed:", error);
		return {
			filteredWordIds: [],
			provider: "pattern",
		};
	}
}

/** Lowercase and strip punctuation from word text for comparison. */
function normalizeWordText({ text }: { text: string }): string {
	try {
		return text
			.toLowerCase()
			.replace(/[^\p{L}\p{N}'-]+/gu, "")
			.trim();
	} catch {
		return text.toLowerCase().trim();
	}
}

/** Deduplicate filter decisions by word ID, keeping the first occurrence. */
function mergeDecisions({
	decisions,
}: {
	decisions: FilterDecision[];
}): FilterDecision[] {
	try {
		const reasonById = new Map<string, FilterDecision>();
		for (const decision of decisions) {
			if (!decision.id || reasonById.has(decision.id)) {
				continue;
			}
			reasonById.set(decision.id, {
				id: decision.id,
				reason: decision.reason || "AI suggestion",
				scope: decision.scope || "word",
			});
		}
		return Array.from(reasonById.values());
	} catch {
		return [];
	}
}

/** Validate and normalize word items, filtering out invalid entries. */
function sanitizeWords({
	words,
}: {
	words: AnalyzeWordItem[];
}): AnalyzeWordItem[] {
	try {
		return words
			.filter((word) => Boolean(word?.id))
			.map((word) => ({
				id: String(word.id),
				text: String(word.text || ""),
				start: Number.isFinite(word.start) ? word.start : 0,
				end: Number.isFinite(word.end) ? word.end : 0,
				type: word.type === "word" ? "word" : "spacing",
				speaker_id: word.speaker_id,
			}));
	} catch {
		return [];
	}
}

/** Register the IPC handler for filler word analysis. */
export function setupFillerIPC(): void {
	ipcMain.handle(
		"ai:analyze-fillers",
		async (_event, request: { words?: AnalyzeWordItem[] }) =>
			analyzeWithPatternMatch({
				words: sanitizeWords({ words: request.words || [] }),
			})
	);
}

/**
 * Analyze words for fillers and silence gaps.
 * Also reports long silence gaps with their durations.
 */
export async function analyzeFillers(
	projectId: string,
	request: FillerAnalysisRequest
): Promise<FillerAnalysisResult> {
	const safeProjectId = sanitizeProjectId(projectId);

	claudeLog.info(
		HANDLER_NAME,
		`Filler analysis: project=${safeProjectId}, words=${request.words.length}`
	);

	if (!request.words || request.words.length === 0) {
		return {
			fillers: [],
			silences: [],
			totalFillerTime: 0,
			totalSilenceTime: 0,
		};
	}

	const result = analyzeWithPatternMatch({ words: request.words });

	claudeLog.info(HANDLER_NAME, `Filtered: ${result.filteredWordIds.length}`);

	// Build lookup of filtered word IDs
	const filteredIds = new Set(result.filteredWordIds.map((d) => d.id));
	const reasonMap = new Map(
		result.filteredWordIds.map((d) => [d.id, d.reason])
	);

	// Separate fillers and silences
	const fillers: FillerWord[] = [];
	const silences: SilenceGap[] = [];

	for (const word of request.words) {
		if (word.type === "spacing") {
			const duration = Math.max(0, word.end - word.start);
			if (duration > LONG_SILENCE_THRESHOLD) {
				silences.push({
					start: word.start,
					end: word.end,
					duration: Math.round(duration * 100) / 100,
				});
			}
			continue;
		}

		if (filteredIds.has(word.id)) {
			fillers.push({
				word: word.text,
				start: word.start,
				end: word.end,
				reason: reasonMap.get(word.id) || "AI suggestion",
			});
		}
	}

	const totalFillerTime = fillers.reduce(
		(sum, f) => sum + Math.max(0, f.end - f.start),
		0
	);
	const totalSilenceTime = silences.reduce((sum, s) => sum + s.duration, 0);

	return {
		fillers,
		silences,
		totalFillerTime: Math.round(totalFillerTime * 100) / 100,
		totalSilenceTime: Math.round(totalSilenceTime * 100) / 100,
	};
}

// CommonJS export for compatibility
module.exports = { analyzeFillers, setupFillerIPC };
