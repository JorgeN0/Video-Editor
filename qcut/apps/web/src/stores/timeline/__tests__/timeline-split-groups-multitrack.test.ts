import { afterEach, describe, expect, it } from "vitest";
import type { MediaElement, TimelineTrack } from "@/types/timeline";
import { clearAutoSaveTimer } from "../timeline-store-autosave";
import { useTimelineStore } from "../timeline-store";

const clip = (id: string, startTime = 0, duration = 10): MediaElement => ({
	id,
	name: id,
	type: "media",
	mediaId: "m",
	startTime,
	duration,
	trimStart: 0,
	trimEnd: 0,
	groupId: "g",
});

function setTracks(...lanes: MediaElement[][]) {
	const tracks: TimelineTrack[] = lanes.map((elements, index) => ({
		id: `t${index}`,
		name: `t${index}`,
		type: index === 1 ? "audio" : "media",
		elements,
	}));
	useTimelineStore.setState({
		_tracks: tracks,
		tracks,
		history: [],
		redoStack: [],
		selectedElements: [],
	});
}

const store = () => useTimelineStore.getState();
/** Group ids per track, by track id then timeline order. */
const groups = () =>
	[...store().tracks]
		.filter((track) => track.elements.length > 0)
		.sort((a, b) => a.id.localeCompare(b.id))
		.map((track) =>
			[...track.elements]
				.sort((a, b) => a.startTime - b.startTime)
				.map((element) => element.groupId)
		);

function expectTwoPairs() {
	const [video, audio] = groups();
	expect(video).toEqual(audio);
	expect(video[0]).toBe("g");
	expect(video[1]).toBeDefined();
	expect(video[1]).not.toBe("g");
}

function deleteRightVideo() {
	const track = store().tracks.find((candidate) => candidate.id === "t0")!;
	const right = [...track.elements].sort(
		(a, b) => b.startTime - a.startTime
	)[0];
	store().selectElement("t0", right.id);
	expect(store().selectedElements).toHaveLength(1);
}

afterEach(() => clearAutoSaveTimer());

describe("cutting several tracks at once", () => {
	it.each([
		true,
		false,
	])("deleting a middle range (ripple %s) leaves two linked pairs", (ripple) => {
		setTracks([clip("v")], [clip("a")]);
		store().deleteTimeRange({ startTime: 4, endTime: 6, ripple });
		expectTwoPairs();
		deleteRightVideo();
	});

	it("opening a gap leaves two linked pairs", () => {
		setTracks([clip("v")], [clip("a")]);
		store().insertTimeGap({ time: 4, duration: 2 });
		expectTwoPairs();
		deleteRightVideo();
	});

	it("gives a piece whose partner was not cut no group", () => {
		setTracks([clip("v")], [clip("a")]);
		store().deleteTimeRange({ startTime: 4, endTime: 6, trackIds: ["t0"] });
		expect(groups()).toEqual([["g", undefined], ["g"]]);
	});

	it.each([
		[
			"delete range",
			() => store().deleteTimeRange({ startTime: 4, endTime: 6 }),
		],
		["open gap", () => store().insertTimeGap({ time: 5, duration: 2 })],
		["split", () => store().splitElement("t0", "v", 5)],
	])("%s: members after the cut join the right group", (_name, cut) => {
		setTracks([clip("v", 0, 10)], [clip("a", 20, 2)], [clip("b", 0, 3)]);
		cut();
		const [video, after, before] = groups();
		expect(video[0]).toBe("g");
		expect(before).toEqual(["g"]);
		expect(video[1]).not.toBe("g");
		expect(after).toEqual([video[1]]);
	});

	it("does not leave one clip grouped on the left", () => {
		setTracks([clip("v")], [clip("a", 20, 2)]);
		store().splitElement("t0", "v", 5);
		const [video, after] = groups();
		expect(video[0]).toBeUndefined();
		expect(video[1]).toBeDefined();
		expect(after).toEqual([video[1]]);
	});
});
