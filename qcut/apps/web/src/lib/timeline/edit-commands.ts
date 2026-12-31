/**
 * Editing commands shared by the toolbar, the keyboard and the clips
 * themselves. Each command is one undo step, however many clips it touches.
 */

import {
	findAdjacentEditPoint,
	findAdjacentTime,
	findClipsAtTime,
} from "@/lib/timeline/edit-points";
import {
	getPlayheadTime,
	usePlaybackStore,
} from "@/stores/editor/playback-store";
import { useProjectStore } from "@/stores/project-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";

const DEFAULT_FPS = 30;

const getProjectFps = () =>
	useProjectStore.getState().activeProject?.fps ?? DEFAULT_FPS;

/** Cut every clip under `time` on unlocked tracks. Returns how many were cut. */
export function splitAllTracksAt({ time }: { time: number }): number {
	const timeline = useTimelineStore.getState();
	const clips = findClipsAtTime({ tracks: timeline.tracks, time });
	if (clips.length === 0) return 0;

	timeline.pushHistory();
	for (const { trackId, elementId } of clips) {
		timeline.splitElement(trackId, elementId, time, false);
	}
	return clips.length;
}

/**
 * Remove the selected clips. With ripple, whatever follows moves up to close
 * the gap. Returns how many clips were selected.
 */
export function deleteSelectedClips({ ripple }: { ripple: boolean }): number {
	const timeline = useTimelineStore.getState();
	const selection = [...timeline.selectedElements];
	if (selection.length === 0) return 0;

	if (ripple) {
		timeline.deleteSelectedElementsWithRipple(selection);
		return selection.length;
	}
	timeline.pushHistory();
	for (const { trackId, elementId } of selection) {
		timeline.removeElementFromTrack(trackId, elementId, false);
	}
	timeline.clearSelectedElements();
	return selection.length;
}

/** Move the playhead to the clip start or end before or after it. */
export function goToEditPoint({
	direction,
}: {
	direction: "next" | "previous";
}): void {
	const { seek } = usePlaybackStore.getState();
	const target = findAdjacentEditPoint({
		tracks: useTimelineStore.getState().tracks,
		time: getPlayheadTime(),
		direction,
		fps: getProjectFps(),
	});
	if (target !== null) seek(target);
}

/** Move the playhead to the marker before or after it. */
export function goToMarker({
	direction,
}: {
	direction: "next" | "previous";
}): void {
	const { seek } = usePlaybackStore.getState();
	const target = findAdjacentTime({
		times: useProjectStore.getState().activeProject?.bookmarks ?? [],
		time: getPlayheadTime(),
		direction,
		fps: getProjectFps(),
	});
	if (target !== null) seek(target);
}
