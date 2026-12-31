import { getTimelineElementEndTime } from "@/lib/timeline";
import type { TimelineHistorySnapshot } from "@/stores/timeline/timeline-history";
import type { TimelineElement, TimelineTrack } from "@/types/timeline";

// Highest priority first: one edit often changes several things at once.
const PRIORITY = [
	"split",
	"addClip",
	"removeClip",
	"addTrack",
	"removeTrack",
	"trim",
	"move",
	"transition",
	"audio",
	"text",
	"adjust",
	"track",
] as const;

export type HistoryChangeKey = (typeof PRIORITY)[number] | "none";

export interface HistoryChange {
	key: HistoryChangeKey;
	count: number;
	name?: string;
}

export interface HistoryEntry {
	id: string;
	state: "undone" | "current" | "done";
	change: HistoryChange | { key: "open"; count: number; name?: string };
	/** undo() calls (negative) or redo() calls (positive) to reach this state. */
	steps: number;
}

type Affected = Record<(typeof PRIORITY)[number], string[]>;
type Placed = { element: TimelineElement; trackId: string };
type Fields = Record<string, unknown>;

const TRIM_FIELDS = ["trimStart", "trimEnd", "duration"];
const AUDIO_FIELDS = [
	"audio",
	"volume",
	"volumeDb",
	"fadeIn",
	"fadeOut",
	"pan",
	"muted",
	"audioFadeIn",
	"audioFadeOut",
	"audioPan",
	"audioNormalize",
	"audioDenoise",
];
const TEXT_FIELDS =
	/^(content|color|curve|language|textAlign|textDecoration|verticalAlign|letterSpacing|lineHeight|stylePresetId|textTemplateId|jianyingTextStyle|(font|background|stroke|shadow|glow|animation|textAnimation)\w*)$/;
const SPLIT_TOLERANCE_SECONDS = 0.05;

/** Structural equality that treats an undefined field like a missing one. */
function isSame(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
	const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
	return [...keys].every((key) =>
		isSame((a as Fields)[key], (b as Fields)[key])
	);
}

function changedFields({ before, after }: { before: object; after: object }) {
	const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
	return [...keys].filter(
		(key) => !isSame((before as Fields)[key], (after as Fields)[key])
	);
}

function placeElements(tracks: TimelineTrack[]): Map<string, Placed> {
	return new Map(
		tracks.flatMap((track) =>
			track.elements.map(
				(element) => [element.id, { element, trackId: track.id }] as const
			)
		)
	);
}

function isNear(a: number, b: number) {
	return Math.abs(a - b) <= SPLIT_TOLERANCE_SECONDS;
}

/** Whether the pieces run back to back over exactly the original's time. */
function coversSameTime({
	original,
	pieces,
}: {
	original: TimelineElement;
	pieces: TimelineElement[];
}): boolean {
	let time = original.startTime;
	for (const piece of [...pieces].sort((a, b) => a.startTime - b.startTime)) {
		if (!isNear(piece.startTime, time)) return false;
		time = getTimelineElementEndTime({ element: piece });
	}
	return isNear(time, getTimelineElementEndTime({ element: original }));
}

/** New pieces cut from `original`, or none when this was not a split. */
function findSplitPieces({
	original,
	kept,
	added,
}: {
	original: Placed;
	kept: Placed;
	added: Placed[];
}): Placed[] {
	const start = original.element.startTime - SPLIT_TOLERANCE_SECONDS;
	const end =
		getTimelineElementEndTime({ element: original.element }) +
		SPLIT_TOLERANCE_SECONDS;
	const pieces = added.filter(
		({ element, trackId }) =>
			trackId === original.trackId &&
			element.type === original.element.type &&
			element.startTime >= start &&
			getTimelineElementEndTime({ element }) <= end
	);
	const covers =
		pieces.length > 0 &&
		kept.trackId === original.trackId &&
		coversSameTime({
			original: original.element,
			pieces: [kept, ...pieces].map((piece) => piece.element),
		});
	return covers ? pieces : [];
}

function classifyElement({
	before,
	after,
	affected,
}: {
	before: Placed;
	after: Placed;
	affected: Affected;
}) {
	const fields = changedFields({
		before: before.element,
		after: after.element,
	});
	const { name, type } = after.element;
	const isTrim = fields.some((field) => TRIM_FIELDS.includes(field));
	const isMove =
		before.trackId !== after.trackId || fields.includes("startTime");
	if (isTrim) affected.trim.push(name);
	else if (isMove) affected.move.push(name);

	const rest = fields.filter(
		(field) => field !== "startTime" && !TRIM_FIELDS.includes(field)
	);
	const isAudio = (field: string) => AUDIO_FIELDS.includes(field);
	const isText = (field: string) => type === "text" && TEXT_FIELDS.test(field);
	if (rest.some(isAudio)) affected.audio.push(name);
	if (rest.some(isText)) affected.text.push(name);
	if (rest.some((field) => !isAudio(field) && !isText(field))) {
		affected.adjust.push(name);
	}
}

function classifyElements({
	before,
	after,
	affected,
}: {
	before: TimelineTrack[];
	after: TimelineTrack[];
	affected: Affected;
}) {
	const old = placeElements(before);
	const next = placeElements(after);
	let added = [...next.values()].filter(({ element }) => !old.has(element.id));
	for (const [id, original] of old) {
		const kept = next.get(id);
		if (!kept) {
			affected.removeClip.push(original.element.name);
			continue;
		}
		if (isSame(original, kept)) continue;
		const pieces = findSplitPieces({ original, kept, added });
		if (pieces.length === 0) {
			classifyElement({ before: original, after: kept, affected });
			continue;
		}
		affected.split.push(original.element.name);
		added = added.filter((piece) => !pieces.includes(piece));
	}
	affected.addClip.push(...added.map(({ element }) => element.name));
}

function classifyTracks({
	before,
	after,
	affected,
}: {
	before: TimelineTrack[];
	after: TimelineTrack[];
	affected: Affected;
}) {
	const old = new Map(before.map((track) => [track.id, track]));
	const next = new Map(after.map((track) => [track.id, track]));
	for (const track of before) {
		if (!next.has(track.id)) affected.removeTrack.push(track.name);
	}
	const keptOrder = before.filter((track) => next.has(track.id));
	let position = 0;
	for (const track of after) {
		const previous = old.get(track.id);
		if (!previous) {
			affected.addTrack.push(track.name);
			continue;
		}
		const reordered = keptOrder[position++]?.id !== track.id;
		const fields = changedFields({ before: previous, after: track }).filter(
			(field) => field !== "elements"
		);
		const isAudio = (field: string) =>
			field === "audio" || field === "audioCrossfades";
		if (fields.includes("transitions")) affected.transition.push(track.name);
		if (fields.some(isAudio)) affected.audio.push(track.name);
		if (
			reordered ||
			fields.some((field) => field !== "transitions" && !isAudio(field))
		) {
			affected.track.push(track.name);
		}
	}
}

/** Name the most significant difference between two track lists. */
export function describeTimelineChange({
	before,
	after,
}: {
	before: TimelineTrack[];
	after: TimelineTrack[];
}): HistoryChange {
	const affected = Object.fromEntries(
		PRIORITY.map((key) => [key, [] as string[]])
	) as Affected;
	classifyElements({ before, after, affected });
	classifyTracks({ before, after, affected });

	let key = PRIORITY.find((candidate) => affected[candidate].length > 0);
	if (!key) return { key: "none", count: 0 };
	// Replacing several clips with fewer reads as a removal.
	if (
		key === "addClip" &&
		affected.removeClip.length > affected.addClip.length
	) {
		key = "removeClip";
	}
	const names = affected[key];
	return {
		key,
		count: names.length,
		...(names.length === 1 ? { name: names[0] } : {}),
	};
}

/**
 * The undo timeline, newest first. Only `limit` states around the current one
 * are listed, because diffing deep copies is not free.
 */
export function buildHistoryEntries({
	history,
	current,
	redoStack,
	limit = 60,
}: {
	history: TimelineHistorySnapshot[];
	current: TimelineTrack[];
	redoStack: TimelineHistorySnapshot[];
	limit?: number;
}): HistoryEntry[] {
	// Oldest first. The last redo item is the next one, so reverse the stack.
	const states = [
		...history.map((snapshot) => snapshot.tracks),
		current,
		...redoStack.map((snapshot) => snapshot.tracks).reverse(),
	];
	const now = history.length;
	const first = Math.max(
		0,
		Math.min(now - Math.floor(limit / 2), states.length - limit)
	);
	return states
		.slice(first, first + limit)
		.map((tracks, offset): HistoryEntry => {
			const index = first + offset;
			const steps = index - now;
			return {
				id: `history-${index}`,
				state: steps > 0 ? "undone" : steps < 0 ? "done" : "current",
				change:
					index === 0
						? { key: "open", count: 0 }
						: describeTimelineChange({
								before: states[index - 1],
								after: tracks,
							}),
				steps,
			};
		})
		.reverse();
}
