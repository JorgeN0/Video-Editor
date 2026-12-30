/**
 * Gap Store
 *
 * Zustand store for timeline gap selection, plus gap detection and closing.
 *
 * Gap detection scans media tracks for empty spaces > 50ms between elements.
 *
 * @module stores/timeline/gap-store
 */

import { create } from "zustand";
import type { TimelineTrack } from "@/types/timeline";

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
			const endOfCurrent =
				sorted[i].startTime +
				sorted[i].duration -
				sorted[i].trimStart -
				sorted[i].trimEnd;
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
 * Returns a new tracks array (immutable).
 */
export function closeGapInTracks(
	tracks: TimelineTrack[],
	gap: TimelineGap
): TimelineTrack[] {
	const gapDuration = gap.endTime - gap.startTime;

	return tracks.map((track) => ({
		...track,
		elements: track.elements.map((el) => {
			if (el.startTime >= gap.endTime) {
				return { ...el, startTime: Math.max(0, el.startTime - gapDuration) };
			}
			return el;
		}),
	}));
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useGapStore = create<GapStore>((set) => ({
	selectedGap: null,

	selectGap: (gap) => set({ selectedGap: gap }),
	clearGapSelection: () => set({ selectedGap: null }),
}));
