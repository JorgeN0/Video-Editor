/**
 * Gap Store Tests
 *
 * Unit tests for gap detection and close gap logic.
 */

import { describe, it, expect } from "vitest";
import {
	detectTimelineGaps,
	closeGapInTracks,
} from "../timeline/gap-store";
import type { TimelineTrack } from "@/types/timeline";

// Helper to build a minimal media track with elements
function makeTrack(
	id: string,
	elements: Array<{ startTime: number; duration: number }>
): TimelineTrack {
	return {
		id,
		name: "V1",
		type: "media",
		elements: elements.map((e, i) => ({
			id: `el-${i}`,
			type: "media" as const,
			mediaId: `media-${i}`,
			name: `Clip ${i}`,
			startTime: e.startTime,
			duration: e.duration,
			trimStart: 0,
			trimEnd: 0,
		})),
	};
}

// ---------------------------------------------------------------------------
// detectTimelineGaps
// ---------------------------------------------------------------------------

describe("detectTimelineGaps", () => {
	it("returns empty array for empty tracks", () => {
		const track = makeTrack("t1", []);
		expect(detectTimelineGaps([track])).toEqual([]);
	});

	it("detects gap at start of track", () => {
		const track = makeTrack("t1", [{ startTime: 2, duration: 3 }]);
		const gaps = detectTimelineGaps([track]);
		expect(gaps).toHaveLength(1);
		expect(gaps[0]).toEqual({ trackId: "t1", startTime: 0, endTime: 2 });
	});

	it("detects gap between two clips", () => {
		const track = makeTrack("t1", [
			{ startTime: 0, duration: 3 },
			{ startTime: 5, duration: 2 },
		]);
		const gaps = detectTimelineGaps([track]);
		expect(gaps).toHaveLength(1);
		expect(gaps[0]).toEqual({ trackId: "t1", startTime: 3, endTime: 5 });
	});

	it("ignores gaps smaller than 50ms", () => {
		const track = makeTrack("t1", [
			{ startTime: 0, duration: 3 },
			{ startTime: 3.04, duration: 2 },
		]);
		expect(detectTimelineGaps([track])).toHaveLength(0);
	});

	it("detects multiple gaps", () => {
		const track = makeTrack("t1", [
			{ startTime: 1, duration: 2 },
			{ startTime: 5, duration: 1 },
			{ startTime: 8, duration: 2 },
		]);
		const gaps = detectTimelineGaps([track]);
		// Gap at start (0-1), between clips (3-5), between clips (6-8)
		expect(gaps).toHaveLength(3);
	});

	it("skips non-media tracks", () => {
		const textTrack: TimelineTrack = {
			id: "t-text",
			name: "T1",
			type: "text",
			elements: [],
		};
		expect(detectTimelineGaps([textTrack])).toHaveLength(0);
	});

	it("handles trimmed elements", () => {
		const track: TimelineTrack = {
			id: "t1",
			name: "V1",
			type: "media",
			elements: [
				{
					id: "el-0",
					type: "media",
					mediaId: "m0",
					name: "Clip 0",
					startTime: 0,
					duration: 5,
					trimStart: 0,
					trimEnd: 2, // effective end = 0 + 5 - 0 - 2 = 3
				},
				{
					id: "el-1",
					type: "media",
					mediaId: "m1",
					name: "Clip 1",
					startTime: 6, // gap from 3 to 6
					duration: 3,
					trimStart: 0,
					trimEnd: 0,
				},
			],
		};
		const gaps = detectTimelineGaps([track]);
		expect(gaps).toHaveLength(1);
		expect(gaps[0].startTime).toBe(3);
		expect(gaps[0].endTime).toBe(6);
	});
});

// ---------------------------------------------------------------------------
// closeGapInTracks
// ---------------------------------------------------------------------------

describe("closeGapInTracks", () => {
	it("shifts elements after gap earlier", () => {
		const track = makeTrack("t1", [
			{ startTime: 0, duration: 2 },
			{ startTime: 5, duration: 3 },
		]);
		const gap = { trackId: "t1", startTime: 2, endTime: 5 };
		const result = closeGapInTracks([track], gap);
		// Second clip should move from 5 to 2
		expect(result[0].elements[1].startTime).toBe(2);
		// First clip should stay
		expect(result[0].elements[0].startTime).toBe(0);
	});

	it("shifts elements on ALL tracks", () => {
		const tracks = [
			makeTrack("t1", [
				{ startTime: 0, duration: 2 },
				{ startTime: 5, duration: 3 },
			]),
			makeTrack("t2", [{ startTime: 6, duration: 2 }]),
		];
		const gap = { trackId: "t1", startTime: 2, endTime: 5 };
		const result = closeGapInTracks(tracks, gap);
		// Track 2 element at 6 should shift to 3
		expect(result[1].elements[0].startTime).toBe(3);
	});

	it("does not shift elements before gap", () => {
		const track = makeTrack("t1", [
			{ startTime: 0, duration: 2 },
			{ startTime: 5, duration: 3 },
		]);
		const gap = { trackId: "t1", startTime: 2, endTime: 5 };
		const result = closeGapInTracks([track], gap);
		expect(result[0].elements[0].startTime).toBe(0);
	});
});
