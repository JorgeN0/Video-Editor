/**
 * Pure helpers behind the razor tool, "split all tracks", jumping between
 * cuts, and fitting the timeline to the window. Nothing here touches a store,
 * so every rule can be tested with plain track data.
 */

import { TIMELINE_CONSTANTS } from "@/constants/timeline-constants";
import { MIN_TIMELINE_ZOOM } from "@/hooks/timeline/use-timeline-zoom";
import {
	collectTimelineSnapPoints,
	resolveTimelineSnap,
} from "@/hooks/timeline/use-timeline-snapping";
import { getTimelineElementEndTime } from "@/lib/timeline";
import type { TimelineElement, TimelineTrack } from "@/types/timeline";

/** Fitting a two-second clip should not blow it up past a useful size. */
export const MAX_FIT_ZOOM = 4;
/** Room kept free after the last clip, so its end handle stays reachable. */
const FIT_END_PADDING_PX = 48;

const roundToFrame = ({ time, fps }: { time: number; fps: number }) =>
	Math.round(time * fps) / fps;

/**
 * True when a cut at `time` leaves a piece on both sides. With `fps`, each
 * piece must be at least half a frame, so rounding noise on an edge is no cut.
 */
export function isInsideClip({
	element,
	time,
	fps,
}: {
	element: TimelineElement;
	time: number;
	fps?: number;
}): boolean {
	const shortest = fps ? 0.5 / fps : Number.MIN_VALUE;
	return (
		time - element.startTime >= shortest &&
		getTimelineElementEndTime({ element }) - time >= shortest
	);
}

/**
 * Where a razor click lands: the nearest snap point when snapping is on,
 * otherwise the nearest frame. Null when that would not cut the clip in two.
 */
export function resolveRazorTime({
	element,
	pointerTime,
	tracks,
	zoomLevel,
	fps,
	snappingEnabled,
	playheadTime,
	bookmarks,
}: {
	element: TimelineElement;
	pointerTime: number;
	tracks: TimelineTrack[];
	zoomLevel: number;
	fps: number;
	snappingEnabled: boolean;
	playheadTime: number;
	bookmarks?: readonly number[];
}): number | null {
	if (snappingEnabled) {
		const { snapPoint, snappedTime } = resolveTimelineSnap({
			targetTime: pointerTime,
			// Points on the clip's own edges cannot cut it, and would swallow
			// clicks close to them.
			snapPoints: collectTimelineSnapPoints({
				tracks,
				playheadTime,
				bookmarks,
				excludeElementId: element.id,
			}).filter((point) => isInsideClip({ element, time: point.time, fps })),
			zoomLevel,
		});
		if (snapPoint) return snappedTime;
	}
	const frameTime = roundToFrame({ time: pointerTime, fps });
	return isInsideClip({ element, time: frameTime, fps }) ? frameTime : null;
}

/** Every clip on an unlocked track that a cut at `time` would divide. */
export function findClipsAtTime({
	tracks,
	time,
	fps,
}: {
	tracks: TimelineTrack[];
	time: number;
	fps?: number;
}): Array<{ trackId: string; elementId: string }> {
	return tracks
		.filter((track) => !track.locked)
		.flatMap((track) =>
			track.elements
				.filter((element) => isInsideClip({ element, time, fps }))
				.map((element) => ({ trackId: track.id, elementId: element.id }))
		);
}

/**
 * The next clip start or end before or after `time`, or null at either end of
 * the project. Half a frame of slack keeps rounding from trapping the playhead
 * on the cut it already stands on.
 */
export function findAdjacentEditPoint({
	tracks,
	time,
	direction,
	fps,
}: {
	tracks: TimelineTrack[];
	time: number;
	direction: "next" | "previous";
	fps: number;
}): number | null {
	const slack = 0.5 / fps;
	const points = tracks.flatMap((track) =>
		track.elements.flatMap((element) => [
			element.startTime,
			getTimelineElementEndTime({ element }),
		])
	);
	if (direction === "next") {
		const later = points.filter((point) => point > time + slack);
		return later.length > 0 ? Math.min(...later) : null;
	}
	const earlier = points.filter((point) => point < time - slack);
	if (earlier.length > 0) return Math.max(...earlier);
	return time > slack ? 0 : null;
}

/** Same rule for a sorted or unsorted list of plain times (markers). */
export function findAdjacentTime({
	times,
	time,
	direction,
	fps,
}: {
	times: readonly number[];
	time: number;
	direction: "next" | "previous";
	fps: number;
}): number | null {
	const slack = 0.5 / fps;
	const candidates = times.filter((candidate) =>
		direction === "next" ? candidate > time + slack : candidate < time - slack
	);
	if (candidates.length === 0) return null;
	return direction === "next"
		? Math.min(...candidates)
		: Math.max(...candidates);
}

/** Zoom level at which the whole project fills the visible timeline. */
export function resolveFitZoom({
	contentDuration,
	viewportWidth,
}: {
	contentDuration: number;
	viewportWidth: number;
}): number | null {
	const available = viewportWidth - FIT_END_PADDING_PX;
	if (!(contentDuration > 0) || !(available > 0)) return null;
	const zoom =
		available / (contentDuration * TIMELINE_CONSTANTS.PIXELS_PER_SECOND);
	return Math.min(MAX_FIT_ZOOM, Math.max(MIN_TIMELINE_ZOOM, zoom));
}
