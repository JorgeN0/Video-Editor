import type { SelectedElement } from "./types";
import type { TimelineElement, TimelineTrack } from "@/types/timeline";
import {
	getTimelineElementDuration,
	getTimelineElementEndTime,
} from "@/lib/timeline";
import { generateUUID } from "@/lib/utils";
import {
	findOccupyingElement,
	getSeamToleranceSeconds,
	startsAtOrAfter,
} from "@/lib/timeline-occupancy";

export function groupTimelineElements({
	tracks,
	selectedElements,
	groupId,
}: {
	tracks: TimelineTrack[];
	selectedElements: SelectedElement[];
	groupId: string;
}): { tracks: TimelineTrack[]; groupedCount: number } {
	const selected = new Set(
		selectedElements.map(({ trackId, elementId }) => `${trackId}:${elementId}`)
	);
	let groupedCount = 0;
	const nextTracks = tracks.map((track) => {
		let changed = false;
		const elements = track.elements.map((element) => {
			if (!selected.has(`${track.id}:${element.id}`)) return element;
			changed = true;
			groupedCount += 1;
			return { ...element, groupId };
		});
		return changed ? { ...track, elements } : track;
	});
	return { tracks: nextTracks, groupedCount };
}

export function ungroupTimelineElements({
	tracks,
	groupId,
}: {
	tracks: TimelineTrack[];
	groupId: string;
}): { tracks: TimelineTrack[]; ungroupedCount: number } {
	let ungroupedCount = 0;
	const nextTracks = tracks.map((track) => {
		let changed = false;
		const elements = track.elements.map((element) => {
			if (element.groupId !== groupId) return element;
			changed = true;
			ungroupedCount += 1;
			const { groupId: _groupId, ...ungrouped } = element;
			return ungrouped;
		});
		return changed ? { ...track, elements } : track;
	});
	return { tracks: nextTracks, ungroupedCount };
}

/**
 * Ids of groups made by cutting `groupId` start with this. It is a short hash,
 * so ids keep one length however often a clip is cut.
 */
function rightGroupPrefix({ groupId }: { groupId: string }): string {
	let hash = 5381;
	for (let index = 0; index < groupId.length; index += 1) {
		hash = (Math.imul(hash, 33) ^ groupId.charCodeAt(index)) >>> 0;
	}
	return `${hash.toString(36)}~`;
}

/**
 * The groupId for the right piece of a cut, so it stops being grouped with the
 * left pieces. Right pieces of one action share an id: the first is linked by
 * `splitWithIds` (what is being cut along with it), later ones join it. A piece
 * cut on its own gets no group.
 */
export function resolveRightSplitGroupId({
	tracks,
	element,
	splitTime,
	splitWithIds,
}: {
	tracks: TimelineTrack[];
	element: TimelineElement;
	splitTime: number;
	splitWithIds: readonly string[];
}): string | undefined {
	const { groupId } = element;
	if (!groupId) return;

	const prefix = rightGroupPrefix({ groupId });
	const sibling = tracks
		.flatMap((track) => track.elements)
		.find(
			(other) =>
				other.startTime === splitTime && other.groupId?.startsWith(prefix)
		);
	if (sibling) return sibling.groupId;

	const hasPartner = tracks.some(
		(track) =>
			!track.locked &&
			track.elements.some(
				(other) =>
					other.id !== element.id &&
					other.groupId === groupId &&
					// Cut along with this one, or already wholly right of the cut.
					(other.startTime >= splitTime ||
						(splitWithIds.includes(other.id) &&
							getTimelineElementEndTime({ element: other }) > splitTime))
			)
	);
	return hasPartner ? `${prefix}${generateUUID()}` : undefined;
}

/**
 * For an action that cuts several tracks at once: the new groupId of each
 * group whose right-hand side gets two members or more. Made once, before any
 * track is cut, so every right piece of a group gets the same id. An opened gap
 * has `startTime` equal to `endTime`.
 */
export function planRightGroups({
	tracks,
	cutTrackIds,
	startTime,
	endTime,
	fps,
}: {
	tracks: TimelineTrack[];
	cutTrackIds: ReadonlySet<string>;
	startTime: number;
	endTime: number;
	fps: number;
}): Map<string, string> {
	const tolerance = getSeamToleranceSeconds(fps);
	const cutGroups = new Set<string>();
	const rightCounts = new Map<string, number>();
	for (const track of tracks) {
		if (track.locked) continue;
		for (const element of track.elements) {
			const { groupId } = element;
			if (!groupId) continue;
			const after = startsAtOrAfter({
				startTime: element.startTime,
				time: endTime,
				fps,
			});
			if (!after) {
				const reachesPast =
					getTimelineElementEndTime({ element }) - endTime > tolerance;
				if (!(cutTrackIds.has(track.id) && reachesPast)) continue;
				// A clip that only loses its head is not cut in two.
				if (startTime - element.startTime > tolerance) cutGroups.add(groupId);
			}
			rightCounts.set(groupId, (rightCounts.get(groupId) ?? 0) + 1);
		}
	}
	return new Map(
		[...cutGroups]
			.filter((groupId) => (rightCounts.get(groupId) ?? 0) > 1)
			.map((groupId) => [
				groupId,
				`${rightGroupPrefix({ groupId })}${generateUUID()}`,
			])
	);
}

/**
 * Moves whatever lies right of the cut into its group's new id, on every
 * unlocked track, and drops an old group that is left with one member.
 */
export function applyRightGroups({
	tracks,
	rightGroups,
	time,
	fps,
}: {
	tracks: TimelineTrack[];
	rightGroups: ReadonlyMap<string, string>;
	time: number;
	fps: number;
}): TimelineTrack[] {
	if (rightGroups.size === 0) return tracks;
	const moved = tracks.map((track) =>
		track.locked
			? track
			: {
					...track,
					elements: track.elements.map((element) => {
						const groupId = rightGroups.get(element.groupId ?? "");
						return groupId &&
							startsAtOrAfter({ startTime: element.startTime, time, fps })
							? { ...element, groupId }
							: element;
					}),
				}
	);

	const counts = new Map<string, number>();
	for (const { groupId } of moved.flatMap((track) => track.elements)) {
		if (groupId) counts.set(groupId, (counts.get(groupId) ?? 0) + 1);
	}
	return moved.map((track) => ({
		...track,
		elements: track.elements.map((element) =>
			element.groupId &&
			rightGroups.has(element.groupId) &&
			counts.get(element.groupId) === 1
				? { ...element, groupId: undefined }
				: element
		),
	}));
}

function collidesOnTrack({
	track,
	movedElements,
	excludeIds,
	fps,
}: {
	track: TimelineTrack;
	movedElements: readonly TimelineElement[];
	excludeIds: ReadonlySet<string>;
	fps?: number;
}): boolean {
	const others = {
		...track,
		elements: track.elements.filter((element) => !excludeIds.has(element.id)),
	};
	return movedElements.some(
		(element) =>
			findOccupyingElement({
				track: others,
				startTime: element.startTime,
				duration: getTimelineElementDuration({ element, fps }),
				fps,
			}) !== null
	);
}

/**
 * Move an element (and its whole group) to a new start time. Returns the
 * unchanged input array when the move would create a same-track overlap
 * (QTL-002) — callers detect the rejection by reference equality.
 */
export function moveTimelineElementGroup({
	tracks,
	trackId,
	elementId,
	startTime,
	fps,
}: {
	tracks: TimelineTrack[];
	trackId: string;
	elementId: string;
	startTime: number;
	fps?: number;
}): TimelineTrack[] {
	const target = tracks
		.find((track) => track.id === trackId)
		?.elements.find((element) => element.id === elementId);
	if (!target) return tracks;
	if (!target.groupId) {
		const nextTracks = tracks.map((track) =>
			track.id === trackId
				? {
						...track,
						elements: track.elements.map((element) =>
							element.id === elementId
								? { ...element, startTime: Math.max(0, startTime) }
								: element
						),
					}
				: track
		);
		const movedTrack = nextTracks.find((track) => track.id === trackId);
		const movedElement = movedTrack?.elements.find(
			(element) => element.id === elementId
		);
		if (
			movedTrack &&
			movedElement &&
			collidesOnTrack({
				track: movedTrack,
				movedElements: [movedElement],
				excludeIds: new Set([elementId]),
				fps,
			})
		) {
			return tracks;
		}
		return nextTracks;
	}

	const groupElements = tracks.flatMap((track) =>
		track.elements.filter((element) => element.groupId === target.groupId)
	);
	const requestedDelta = startTime - target.startTime;
	const earliestStart = Math.min(
		...groupElements.map((element) => element.startTime)
	);
	const delta = Math.max(requestedDelta, -earliestStart);

	const groupElementIds = new Set(groupElements.map((element) => element.id));
	const nextTracks = tracks.map((track) => {
		let changed = false;
		const elements = track.elements.map((element) => {
			if (element.groupId !== target.groupId) return element;
			changed = true;
			return { ...element, startTime: element.startTime + delta };
		});
		return changed ? { ...track, elements } : track;
	});

	const wouldCollide = nextTracks.some((track) =>
		collidesOnTrack({
			track,
			movedElements: track.elements.filter((element) =>
				groupElementIds.has(element.id)
			),
			excludeIds: groupElementIds,
			fps,
		})
	);
	return wouldCollide ? tracks : nextTracks;
}
