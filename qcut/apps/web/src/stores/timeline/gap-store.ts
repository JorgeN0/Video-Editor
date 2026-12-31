/**
 * Gap Store
 *
 * Zustand store for timeline gap selection, plus gap detection and closing.
 *
 * Gap detection scans media tracks for empty spaces > 50ms between elements.
 *
 * @module stores/timeline/gap-store
 */

import { startsAtOrAfter } from "@/lib/timeline-occupancy";
import { create } from "zustand";
import { getTimelineElementEndTime } from "@/lib/timeline";
import type { TimelineElement, TimelineTrack } from "@/types/timeline";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface TimelineGap {
	trackId: string;
	startTime: number;
	endTime: number;
}

interface GapStore {
	// Selection
	selectedGap: TimelineGap | null;

	// Actions
	selectGap: (gap: TimelineGap) => void;
	clearGapSelection: () => void;
}

// ---------------------------------------------------------------------------
// Gap detection (pure function, called from components)
// ---------------------------------------------------------------------------

const GAP_THRESHOLD = 0.05; // 50ms minimum gap

/**
 * Detect gaps between elements on media tracks.
 * Returns gaps sorted by startTime per track.
 */
export function detectTimelineGaps(tracks: TimelineTrack[]): TimelineGap[] {
	const gaps: TimelineGap[] = [];

	for (const track of tracks) {
		if (track.type !== "media") continue;

		const sorted = [...track.elements]
			.filter((e) => e.type === "media")
			.sort((a, b) => a.startTime - b.startTime);

		if (sorted.length === 0) continue;

		// Gap at track start
		if (sorted[0].startTime > GAP_THRESHOLD) {
			gaps.push({
				trackId: track.id,
				startTime: 0,
				endTime: sorted[0].startTime,
			});
		}

		// Gaps between consecutive elements
		for (let i = 0; i < sorted.length - 1; i++) {
			// Speed changes make a clip shorter or longer than its trimmed source.
			const endOfCurrent = getTimelineElementEndTime({ element: sorted[i] });
			const startOfNext = sorted[i + 1].startTime;
			if (startOfNext - endOfCurrent > GAP_THRESHOLD) {
				gaps.push({
					trackId: track.id,
					startTime: endOfCurrent,
					endTime: startOfNext,
				});
			}
		}
	}

	return gaps;
}

// ---------------------------------------------------------------------------
// Close gap (ripple delete)
// ---------------------------------------------------------------------------

/**
 * Produce new tracks with all elements after the gap shifted earlier to close it.
 * Other tracks move along to stay in sync, but only as far as they have room,
 * so clips never land on top of each other. Locked tracks stay put.
 * Returns a new tracks array (immutable).
 */
export function closeGapInTracks(
	tracks: TimelineTrack[],
	gap: TimelineGap & { fps?: number }
): TimelineTrack[] {
	const gapDuration = gap.endTime - gap.startTime;

	return tracks.map((track) => {
		if (track.locked) return track;
		const isAfterGap = (el: TimelineElement) =>
			startsAtOrAfter({
				startTime: el.startTime,
				time: gap.endTime,
				fps: gap.fps,
			});
		const firstMovedStart = Math.min(
			...track.elements.filter(isAfterGap).map((el) => el.startTime)
		);
		const lastFixedEnd = Math.max(
			0,
			...track.elements
				.filter((el) => !isAfterGap(el))
				.map((element) => getTimelineElementEndTime({ element }))
		);
		const shift = Math.min(
			gapDuration,
			Math.max(0, firstMovedStart - lastFixedEnd)
		);
		return {
			...track,
			elements: track.elements.map((el) =>
				isAfterGap(el)
					? { ...el, startTime: Math.max(0, el.startTime - shift) }
					: el
			),
		};
	});
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useGapStore = create<GapStore>((set) => ({
	selectedGap: null,

	selectGap: (gap) => set({ selectedGap: gap }),
	clearGapSelection: () => set({ selectedGap: null }),
}));
