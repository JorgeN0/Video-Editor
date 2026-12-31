import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { MediaElement } from "@/types/timeline";
import { closeGapInTracks } from "@/stores/timeline/gap-store";
import { useTimelineStore } from "../timeline-store";
import { clearAutoSaveTimer } from "../timeline-store-autosave";

/** What repeated cuts and moves leave behind in a clip's start time. */
const ROUNDING = 1e-9;

const clip = (
	id: string,
	startTime: number,
	duration: number
): MediaElement => ({
	id,
	name: id,
	type: "media",
	mediaId: id,
	startTime,
	duration,
	trimStart: 0,
	trimEnd: 0,
});

const starts = () =>
	Object.fromEntries(
		useTimelineStore
			.getState()
			.tracks.flatMap((track) => track.elements)
			.map((element) => [element.id, Number(element.startTime.toFixed(3))])
	);

describe("ripple edits with a clip starting a rounding error early", () => {
	beforeEach(() => {
		useTimelineStore.getState().clearTimeline();
		useTimelineStore.getState().restoreTracks([
			{
				id: "audio",
				name: "Audio",
				type: "audio",
				elements: [
					clip("first", 1, 0.9),
					clip("second", 1.9 - ROUNDING, 0.8),
					clip("third", 2.7, 3),
				],
			},
		]);
	});
	afterEach(() => clearAutoSaveTimer());

	it("moves every later clip when the selected clip is deleted", () => {
		useTimelineStore
			.getState()
			.deleteSelectedElementsWithRipple([
				{ trackId: "audio", elementId: "first" },
			]);
		expect(starts()).toEqual({ second: 1, third: 1.8 });
	});

	it("moves every later clip when a time range is deleted", () => {
		useTimelineStore
			.getState()
			.deleteTimeRange({ startTime: 1, endTime: 1.9, ripple: true });
		expect(starts()).toEqual({ second: 1, third: 1.8 });
	});

	it("moves every later clip when a range is closed on all tracks", () => {
		useTimelineStore.getState().removeElementFromTrack("audio", "first");
		useTimelineStore.getState().rippleDeleteAcrossTracks(1, 1.9);
		expect(starts()).toEqual({ second: 1, third: 1.8 });
	});

	it("moves every later clip when the gap is closed", () => {
		useTimelineStore.getState().removeElementFromTrack("audio", "first");
		const tracks = closeGapInTracks(useTimelineStore.getState().tracks, {
			trackId: "audio",
			startTime: 1,
			endTime: 1.9,
		});
		const [second, third] = tracks.flatMap((track) => track.elements);
		expect(second.startTime).toBeCloseTo(1);
		expect(third.startTime).toBeCloseTo(1.8);
	});
});
