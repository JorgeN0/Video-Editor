import {
	closeGapInTracks,
	detectTimelineGaps,
	type TimelineGap,
} from "@/stores/timeline/gap-store";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";

export function isSameGap({
	left,
	right,
}: {
	left: TimelineGap | null;
	right: TimelineGap | null;
}) {
	if (!left || !right) return false;

	return (
		left.trackId === right.trackId &&
		Math.abs(left.startTime - right.startTime) < 0.01 &&
		Math.abs(left.endTime - right.endTime) < 0.01
	);
}

/** A locked track's gaps stay, so nothing else may move to "stay in sync". */
export function isGapTrackLocked({ trackId }: { trackId: string }) {
	return useTimelineStore
		.getState()
		._tracks.some((track) => track.id === trackId && track.locked);
}

export function closeGapOnTimeline({ gap }: { gap: TimelineGap }) {
	if (isGapTrackLocked(gap)) return;
	const store = useTimelineStore.getState();
	store.pushHistory();
	const newTracks = closeGapInTracks(store._tracks, gap);
	store.restoreTracks(newTracks);
}

/** Close every gap on one track as a single undo step. */
export function closeAllGapsOnTrack({ trackId }: { trackId: string }) {
	if (isGapTrackLocked({ trackId })) return;
	const store = useTimelineStore.getState();
	const gaps = detectTimelineGaps(store._tracks)
		.filter((gap) => gap.trackId === trackId)
		// Last gap first: closing one only moves what comes after it.
		.sort((left, right) => right.startTime - left.startTime);
	if (gaps.length === 0) return;
	store.pushHistory();
	store.restoreTracks(gaps.reduce(closeGapInTracks, store._tracks));
}

export function pausePlaybackForGapInteraction() {
	const playbackStore = usePlaybackStore.getState();
	if (!playbackStore.isPlaying) return;
	playbackStore.pause();
}
