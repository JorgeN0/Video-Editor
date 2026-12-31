import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
	closeAllGapsOnTrack,
	closeGapOnTimeline,
} from "@/components/editor/timeline/gap-actions";
import {
	deleteSelectedClips,
	goToMarker,
	splitAllTracksAt,
	splitSelectedAt,
} from "@/lib/timeline/edit-commands";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useProjectStore } from "@/stores/project-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import type { MediaElement, TimelineTrack } from "@/types/timeline";

function clip(
	id: string,
	startTime: number,
	duration: number,
	overrides: Partial<MediaElement> = {}
): MediaElement {
	return {
		id,
		type: "media",
		name: id,
		mediaId: `${id}-media`,
		startTime,
		duration,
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

const layout = (trackId: string) =>
	(
		useTimelineStore.getState()._tracks.find((track) => track.id === trackId)
			?.elements ?? []
	)
		.map((element) => [element.id, element.startTime])
		.sort((left, right) => Number(left[1]) - Number(right[1]));

const select = (...pairs: Array<[string, string]>) =>
	useTimelineStore.setState({
		selectedElements: pairs.map(([trackId, elementId]) => ({
			trackId,
			elementId,
		})),
	});

const undoSteps = () => useTimelineStore.getState().history.length;

beforeAll(async () => {
	await vi.dynamicImportSettled();
});

beforeEach(() => {
	useTimelineStore.getState().clearTimeline();
	useTimelineStore.getState().clearSelectedElements();
	useTimelineStore.setState({ history: [], redoStack: [] });
	usePlaybackStore.setState({ currentTime: 0, duration: 60, isPlaying: false });
	useProjectStore.setState({
		activeProject: {
			id: "project",
			fps: 30,
			bookmarks: [3, 90],
		} as ReturnType<typeof useProjectStore.getState>["activeProject"],
	});
});

describe("multi-selection ripple delete", () => {
	it("removes only the selected clips and closes each track's own space", () => {
		setTracks([
			{ id: "one", elements: [clip("a", 0, 5), clip("d", 20, 5)] },
			{
				id: "two",
				elements: [clip("c", 0, 5), clip("b", 10, 5), clip("e", 20, 5)],
			},
		]);
		select(["one", "a"], ["two", "b"]);
		deleteSelectedClips({ ripple: true });
		expect(layout("one")).toEqual([["d", 15]]);
		expect(layout("two")).toEqual([
			["c", 0],
			["e", 15],
		]);
		expect(undoSteps()).toBe(1);
	});
});

describe("closing gaps on a locked track", () => {
	const setup = () =>
		setTracks([
			{ id: "l", locked: true, elements: [clip("l1", 4, 2)] },
			{ id: "o", elements: [clip("o1", 6, 2)] },
		]);
	const gap = { trackId: "l", startTime: 0, endTime: 4 };

	it("does nothing for one gap", () => {
		setup();
		closeGapOnTimeline({ gap });
		expect(layout("o")).toEqual([["o1", 6]]);
		expect(undoSteps()).toBe(0);
	});

	it("does nothing for all gaps", () => {
		setup();
		closeAllGapsOnTrack({ trackId: "l" });
		expect(layout("o")).toEqual([["o1", 6]]);
		expect(undoSteps()).toBe(0);
	});
});

describe("delete with locked clips selected", () => {
	const setup = () =>
		setTracks([
			{ id: "l", locked: true, elements: [clip("l1", 0, 2)] },
			{ id: "o", elements: [clip("o1", 0, 2)] },
		]);

	it.each([false, true])("does nothing at all (ripple %s)", (ripple) => {
		setup();
		select(["l", "l1"]);
		useTimelineStore.setState({ redoStack: [{} as never] });
		expect(deleteSelectedClips({ ripple })).toBe(0);
		expect(undoSteps()).toBe(0);
		expect(useTimelineStore.getState().redoStack).toHaveLength(1);
		expect(useTimelineStore.getState().selectedElements).toHaveLength(1);
	});

	it.each([false, true])("still deletes the rest (ripple %s)", (ripple) => {
		setup();
		select(["l", "l1"], ["o", "o1"]);
		expect(deleteSelectedClips({ ripple })).toBe(1);
		expect(layout("l")).toHaveLength(1);
		expect(layout("o")).toHaveLength(0);
		expect(undoSteps()).toBe(1);
	});
});

describe("split all at a clip edge with rounding noise", () => {
	it("does not leave a sliver", () => {
		// 0.1 + 0.2 is a hair past 0.3.
		setTracks([{ id: "a", elements: [clip("a1", 0.1, 0.2)] }]);
		expect(splitAllTracksAt({ time: 0.3 })).toBe(0);
		expect(layout("a")).toHaveLength(1);
		expect(undoSteps()).toBe(0);
	});
});

describe("jumping to a marker past the end", () => {
	it("skips it", () => {
		usePlaybackStore.setState({ currentTime: 3 });
		goToMarker({ direction: "next" });
		expect(usePlaybackStore.getState().currentTime).toBe(3);
	});
});

describe("splitting the selection", () => {
	it("cuts a linked video and audio pair together in one undo step", () => {
		setTracks([
			{ id: "video", elements: [clip("v", 0, 10, { groupId: "pair" })] },
			{ id: "audio", elements: [clip("a", 0, 10, { groupId: "pair" })] },
			{ id: "other", elements: [clip("o", 0, 10)] },
		]);
		select(["video", "v"], ["audio", "a"]);
		const steps = undoSteps();

		expect(splitSelectedAt({ time: 4 })).toBe(2);

		expect(undoSteps()).toBe(steps + 1);
		expect(layout("video")).toHaveLength(2);
		expect(layout("audio")).toHaveLength(2);
		expect(layout("other")).toHaveLength(1);
		const right = useTimelineStore
			.getState()
			._tracks.flatMap((track) => track.elements)
			.filter((element) => element.startTime === 4);
		expect(right).toHaveLength(2);
		expect(right[0].groupId).toBeTruthy();
		expect(right[0].groupId).toBe(right[1].groupId);
		expect(right[0].groupId).not.toBe("pair");
	});

	it("does nothing when no selected clip is under the playhead", () => {
		setTracks([{ id: "video", elements: [clip("v", 0, 3), clip("w", 5, 3)] }]);
		select(["video", "w"]);
		const steps = undoSteps();
		expect(splitSelectedAt({ time: 1 })).toBe(0);
		expect(undoSteps()).toBe(steps);
		expect(layout("video")).toHaveLength(2);
	});
});

describe("deleting a clip grouped with a locked one", () => {
	it.each([false, true])("changes nothing (ripple %s)", (ripple) => {
		setTracks([
			{ id: "open", elements: [clip("a", 0, 3, { groupId: "g" })] },
			{ id: "open2", elements: [clip("b", 0, 3, { groupId: "g" })] },
			{
				id: "locked",
				locked: true,
				elements: [clip("c", 0, 3, { groupId: "g" })],
			},
		]);
		select(["open", "a"]);
		const steps = undoSteps();
		expect(deleteSelectedClips({ ripple })).toBe(0);
		expect(undoSteps()).toBe(steps);
		expect(layout("open")).toHaveLength(1);
		expect(useTimelineStore.getState().selectedElements).toHaveLength(1);
	});

	it("still deletes the other selected clips", () => {
		setTracks([
			{
				id: "open",
				elements: [clip("a", 0, 3, { groupId: "g" }), clip("d", 5, 3)],
			},
			{ id: "open2", elements: [clip("b", 0, 3, { groupId: "g" })] },
			{
				id: "locked",
				locked: true,
				elements: [clip("c", 0, 3, { groupId: "g" })],
			},
		]);
		select(["open", "a"], ["open", "d"]);
		expect(deleteSelectedClips({ ripple: false })).toBe(1);
		expect(layout("open").map(([id]) => id)).toEqual(["a"]);
	});
});
