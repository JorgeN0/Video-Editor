import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeAllGapsOnTrack } from "@/components/editor/timeline/gap-actions";
import {
	deleteSelectedClips,
	goToEditPoint,
	goToMarker,
	splitAllTracksAt,
} from "@/lib/timeline/edit-commands";
import { normalizeMediaAudioSettings } from "@/lib/audio/audio-properties";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useProjectStore } from "@/stores/project-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import type { MediaElement, TimelineTrack } from "@/types/timeline";

function clip(id: string, overrides: Partial<MediaElement> = {}): MediaElement {
	return {
		id,
		type: "media",
		name: id,
		mediaId: "media",
		startTime: 0,
		duration: 4,
		trimStart: 0,
		trimEnd: 0,
		...overrides,
	};
}

function setTracks(
	tracks: Array<Pick<TimelineTrack, "id" | "elements"> & { locked?: boolean }>
) {
	useTimelineStore.getState().restoreTracks(
		tracks.map((track) => ({
			name: track.id,
			type: "media" as const,
			...track,
		}))
	);
}

const elementsOf = (trackId: string) =>
	[
		...(useTimelineStore
			.getState()
			._tracks.find((track) => track.id === trackId)?.elements ?? []),
	].sort((left, right) => left.startTime - right.startTime);

const undoSteps = () => useTimelineStore.getState().history.length;

beforeAll(async () => {
	await vi.dynamicImportSettled();
});

beforeEach(() => {
	useTimelineStore.getState().clearTimeline();
	useTimelineStore.getState().clearSelectedElements();
	usePlaybackStore.setState({ currentTime: 0, duration: 60, isPlaying: false });
	useProjectStore.setState({
		activeProject: {
			id: "project",
			fps: 30,
			bookmarks: [3, 7],
		} as ReturnType<typeof useProjectStore.getState>["activeProject"],
	});
});

describe("splitAllTracksAt", () => {
	it("cuts every unlocked clip in one undo step", () => {
		setTracks([
			{ id: "a", elements: [clip("a1")] },
			{ id: "b", elements: [clip("b1", { startTime: 1 })] },
			{ id: "c", locked: true, elements: [clip("c1")] },
		]);
		const before = undoSteps();

		expect(splitAllTracksAt({ time: 2 })).toBe(2);
		expect(elementsOf("a").map(({ startTime }) => startTime)).toEqual([0, 2]);
		expect(elementsOf("b").map(({ startTime }) => startTime)).toEqual([1, 2]);
		expect(elementsOf("c")).toHaveLength(1);
		expect(undoSteps()).toBe(before + 1);

		useTimelineStore.getState().undo();
		expect(elementsOf("a")).toHaveLength(1);
		expect(elementsOf("b")).toHaveLength(1);
	});

	it("keeps a fade-in on the first piece only and a fade-out on the last", () => {
		const audio = {
			...normalizeMediaAudioSettings({ element: clip("a1") }),
			fadeIn: 1,
			fadeOut: 0.5,
		};
		setTracks([{ id: "a", elements: [clip("a1", { audio })] }]);
		splitAllTracksAt({ time: 2 });
		expect(
			elementsOf("a").map((element) => {
				const { fadeIn, fadeOut } = normalizeMediaAudioSettings({
					element: element as MediaElement,
				});
				return [fadeIn, fadeOut];
			})
		).toEqual([
			[1, 0],
			[0, 0.5],
		]);
	});

	it("leaves no undo step when nothing is under the playhead", () => {
		setTracks([{ id: "a", elements: [clip("a1")] }]);
		const before = undoSteps();
		expect(splitAllTracksAt({ time: 30 })).toBe(0);
		expect(undoSteps()).toBe(before);
	});
});

describe("deleteSelectedClips", () => {
	const setup = () => {
		setTracks([
			{
				id: "a",
				elements: [
					clip("a1"),
					clip("a2", { startTime: 4 }),
					clip("a3", { startTime: 8 }),
				],
			},
		]);
		useTimelineStore.setState({
			selectedElements: [
				{ trackId: "a", elementId: "a1" },
				{ trackId: "a", elementId: "a2" },
			],
		});
	};

	it("leaves the gap without ripple, in one undo step", () => {
		setup();
		const before = undoSteps();
		expect(deleteSelectedClips({ ripple: false })).toBe(2);
		expect(elementsOf("a")).toMatchObject([{ id: "a3", startTime: 8 }]);
		expect(undoSteps()).toBe(before + 1);
		useTimelineStore.getState().undo();
		expect(elementsOf("a")).toHaveLength(3);
	});

	it("closes the gap with ripple, in one undo step", () => {
		setup();
		const before = undoSteps();
		deleteSelectedClips({ ripple: true });
		expect(elementsOf("a")).toMatchObject([{ id: "a3", startTime: 0 }]);
		expect(undoSteps()).toBe(before + 1);
	});
});

describe("jumping", () => {
	it("moves the playhead between cuts and between markers", () => {
		setTracks([{ id: "a", elements: [clip("a1", { startTime: 1 })] }]);
		goToEditPoint({ direction: "next" });
		expect(usePlaybackStore.getState().currentTime).toBe(1);
		goToEditPoint({ direction: "next" });
		expect(usePlaybackStore.getState().currentTime).toBe(5);
		goToMarker({ direction: "next" });
		expect(usePlaybackStore.getState().currentTime).toBe(7);
		goToMarker({ direction: "previous" });
		expect(usePlaybackStore.getState().currentTime).toBe(3);
	});
});

describe("closeAllGapsOnTrack", () => {
	it("packs the clips together using their played length, as one undo step", () => {
		setTracks([
			{
				id: "a",
				elements: [
					clip("a1", { startTime: 1, playbackRate: 2 }),
					clip("a2", { startTime: 6 }),
					clip("a3", { startTime: 14 }),
				],
			},
			{ id: "b", elements: [clip("b1"), clip("b2", { startTime: 6.5 })] },
			{ id: "c", locked: true, elements: [clip("c1", { startTime: 6 })] },
		]);
		const before = undoSteps();
		closeAllGapsOnTrack({ trackId: "a" });

		const [first, second, third] = elementsOf("a");
		expect(second.startTime - first.startTime).toBeCloseTo(2);
		expect(third.startTime - second.startTime).toBeCloseTo(4);
		// Follows along to stay in sync, but stops where the clip before it ends.
		expect(elementsOf("b").map(({ startTime }) => startTime)).toEqual([0, 4]);
		expect(elementsOf("c")[0].startTime).toBe(6);
		expect(undoSteps()).toBe(before + 1);
	});
});
