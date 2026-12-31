/**
 * Editing commands shared by the toolbar, the keyboard and the clips
 * themselves. Each command is one undo step, however many clips it touches.
 */

import {
	findAdjacentEditPoint,
	findAdjacentTime,
	findClipsAtTime,
} from "@/lib/timeline/edit-points";
import { isSeparatedAudioPairGroup } from "@/lib/timeline/separated-audio-pair";
import {
	getPlayheadTime,
	usePlaybackStore,
} from "@/stores/editor/playback-store";
import { useProjectStore } from "@/stores/project-store";
import type { MediaAttributeSnapshot } from "@/stores/timeline/timeline-clipboard-store";
import { blockedByTrackLock } from "@/stores/timeline/timeline-lock-guard";
import { useTimelineStore } from "@/stores/timeline/timeline-store";

const DEFAULT_FPS = 30;

const getProjectFps = () =>
	useProjectStore.getState().activeProject?.fps ?? DEFAULT_FPS;

/** Cut every clip under `time` on unlocked tracks. Returns how many were cut. */
export function splitAllTracksAt({ time }: { time: number }): number {
	return splitClipsAt({
		time,
		clips: findClipsAtTime({
			tracks: useTimelineStore.getState().tracks,
			time,
			fps: getProjectFps(),
		}),
	});
}

/**
 * Cut the selected clips under `time`, such as a video and its linked audio,
 * as one undo step. Returns how many were cut.
 */
export function splitSelectedAt({ time }: { time: number }): number {
	const { tracks, selectedElements } = useTimelineStore.getState();
	const selectedIds = new Set(selectedElements.map((item) => item.elementId));
	return splitClipsAt({
		time,
		clips: findClipsAtTime({ tracks, time, fps: getProjectFps() }).filter(
			(clip) => selectedIds.has(clip.elementId)
		),
	});
}

function splitClipsAt({
	time,
	clips,
}: {
	time: number;
	clips: Array<{ trackId: string; elementId: string }>;
}): number {
	const timeline = useTimelineStore.getState();
	if (clips.length === 0) return 0;

	timeline.pushHistory();
	const splitWithIds = clips.map((clip) => clip.elementId);
	for (const { trackId, elementId } of clips) {
		timeline.splitElement(trackId, elementId, time, false, splitWithIds);
	}
	return clips.length;
}

/**
 * Remove the selected clips. With ripple, whatever follows moves up to close
 * the gap. Clips on locked tracks are left alone. Returns how many it removed.
 */
export function deleteSelectedClips({ ripple }: { ripple: boolean }): number {
	const timeline = useTimelineStore.getState();
	const { tracks, selectedElements } = timeline;
	const lockedTracks = tracks.filter((track) => track.locked);
	const lockedTrackIds = lockedTracks.map((track) => track.id);
	// A group goes as a whole, so one locked member keeps all of it.
	const lockedGroupIds = new Set(
		lockedTracks
			.flatMap((track) => track.elements)
			.map((element) => element.groupId)
			.filter(
				(groupId) =>
					groupId !== undefined &&
					!isSeparatedAudioPairGroup({ tracks, groupId })
			)
	);
	const selection = selectedElements.filter(({ trackId, elementId }) => {
		if (lockedTrackIds.includes(trackId)) return false;
		const element = tracks
			.find((track) => track.id === trackId)
			?.elements.find((candidate) => candidate.id === elementId);
		return !lockedGroupIds.has(element?.groupId);
	});
	if (selection.length === 0) {
		// Say why nothing happened.
		if (selectedElements.length > 0) {
			blockedByTrackLock({
				tracks,
				operation: "Delete Selected Clips",
				trackIds: lockedTrackIds,
			});
		}
		return 0;
	}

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

/**
 * Apply copied or preset attributes to a clip. Does nothing when the clip
 * already has them all, which would otherwise cost an empty undo step.
 */
export function pasteClipAttributes({
	trackId,
	elementId,
	attributes,
}: {
	trackId: string;
	elementId: string;
	attributes: MediaAttributeSnapshot;
}): void {
	const timeline = useTimelineStore.getState();
	const element = timeline.tracks
		.find((track) => track.id === trackId)
		?.elements.find((candidate) => candidate.id === elementId);
	if (element?.type !== "media") return;
	const changes = Object.entries(attributes).some(
		([key, value]) =>
			JSON.stringify(element[key as keyof MediaAttributeSnapshot]) !==
			JSON.stringify(value)
	);
	if (changes) timeline.updateMediaElement(trackId, elementId, attributes);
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
	const { duration } = usePlaybackStore.getState();
	const target = findAdjacentTime({
		// Seeking stops at the end, so a marker past it would hold the playhead there.
		times: (useProjectStore.getState().activeProject?.bookmarks ?? []).filter(
			(time) => time <= duration
		),
		time: getPlayheadTime(),
		direction,
		fps: getProjectFps(),
	});
	if (target !== null) seek(target);
}
