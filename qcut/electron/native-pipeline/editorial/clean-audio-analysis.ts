/**
 * Clean Audio Analysis: filler/silence detection by pattern matching.
 *
 * @module electron/native-pipeline/editorial/clean-audio-analysis
 */

// ── Types (shared with clean-audio-runner) ────────────────────────────

export interface WordItem {
	id: string;
	text: string;
	start: number;
	end: number;
	type: "word" | "spacing";
	speaker_id?: string;
}

export interface FilterDecision {
	id: string;
	reason: string;
	scope?: "word" | "sentence";
}

// ── Constants ─────────────────────────────────────────────────────────

const FILLER_WORDS = new Set([
	"um",
	"uh",
	"ah",
	"er",
	"erm",
	"hmm",
	"mmm",
	"uhh",
	"umm",
	// Chinese fillers
	"嗯",
	"啊",
	"呃",
	"哦",
	"额",
	"那个",
	"就是",
	"然后",
]);

// ── Public API ────────────────────────────────────────────────────────

export function analyzeFillersForCLI({
	words,
	removeFillers,
	removeSilences,
	silenceThreshold,
}: {
	words: WordItem[];
	removeFillers: boolean;
	removeSilences: boolean;
	silenceThreshold: number;
}): FilterDecision[] {
	const decisions: FilterDecision[] = [];

	// Silence detection
	if (removeSilences) {
		// Check spacing items
		for (const word of words) {
			if (word.type === "spacing") {
				const gap = word.end - word.start;
				if (gap > silenceThreshold) {
					decisions.push({
						id: word.id,
						reason: `${gap.toFixed(1)}s silence`,
						scope: "word",
					});
				}
			}
		}

		// Check gaps between consecutive items (any type)
		for (let i = 0; i < words.length - 1; i++) {
			const gap = words[i + 1].start - words[i].end;
			if (gap > silenceThreshold) {
				const gapId = `gap-${i}`;
				decisions.push({
					id: gapId,
					reason: `${gap.toFixed(1)}s silence gap`,
					scope: "word",
				});
				words.splice(i + 1, 0, {
					id: gapId,
					text: "",
					start: words[i].end,
					end: words[i + 1].start,
					type: "spacing",
				});
				i++;
			}
		}

		// Detect punctuation/events that represent long pauses
		// (scribe_v2 marks silences as long-duration punctuation like "。", "[笑]")
		const PAUSE_PATTERN = /^[。，、！？…\s]*$|^\[.*\]$/;
		for (const word of words) {
			if (word.type !== "word") continue;
			const dur = word.end - word.start;
			if (dur > silenceThreshold && PAUSE_PATTERN.test(word.text)) {
				decisions.push({
					id: word.id,
					reason: `${dur.toFixed(1)}s pause (${word.text})`,
					scope: "word",
				});
			}
		}
	}

	if (!removeFillers) return decisions;

	decisions.push(...patternMatchFillers(words));
	return deduplicateDecisions(decisions);
}

// ── Pattern matching ──────────────────────────────────────────────────

function patternMatchFillers(words: WordItem[]): FilterDecision[] {
	const decisions: FilterDecision[] = [];
	const wordItems = words.filter((w) => w.type === "word");

	for (const word of words) {
		if (word.type === "word") {
			const cleaned = word.text
				.toLowerCase()
				.replace(/[^\p{L}\p{N}'-]+/gu, "")
				.trim();
			if (FILLER_WORDS.has(cleaned)) {
				decisions.push({
					id: word.id,
					reason: "filler word",
					scope: "word",
				});
			}
		}
	}

	// Stutter detection
	for (let i = 0; i < wordItems.length - 1; i++) {
		const curr = wordItems[i].text
			.toLowerCase()
			.replace(/[^\p{L}\p{N}]+/gu, "");
		const next = wordItems[i + 1].text
			.toLowerCase()
			.replace(/[^\p{L}\p{N}]+/gu, "");
		if (curr && curr === next) {
			const gap = wordItems[i + 1].start - wordItems[i].end;
			if (gap <= 0.5) {
				decisions.push({
					id: wordItems[i].id,
					reason: "stutter repetition",
					scope: "word",
				});
			}
		}
	}

	return decisions;
}

function deduplicateDecisions(decisions: FilterDecision[]): FilterDecision[] {
	const seen = new Map<string, FilterDecision>();
	for (const d of decisions) {
		if (!seen.has(d.id)) seen.set(d.id, d);
	}
	return Array.from(seen.values());
}
