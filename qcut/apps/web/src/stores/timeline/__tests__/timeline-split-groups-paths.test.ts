import { afterEach, describe, expect, it } from "vitest";
import { resolveMediaColorAtTime } from "@/lib/color/color-properties";
import type {
	AdjustmentElement,
	MediaElement,
	TimelineElement,
	TimelineTrack,
} from "@/types/timeline";
import { splitOnBeats } from "../split-operations";
import { clearAutoSaveTimer } from "../timeline-store-autosave";
import {
	insertGapInElements,
	overwriteRangeInElements,
} from "../timeline-collision-utils";
import { useTimelineStore } from "../timeline-store";
import type { OperationContext } from "../types";

const clip: MediaElement = {
	id: "video",
	name: "video",
	type: "media",
	mediaId: "m",
	startTime: 0,
	duration: 10,
	trimStart: 0,
	trimEnd: 0,
	groupId: "g",
};
const audio: MediaElement = { ...clip, id: "audio" };

function setPair() {
	const tracks: TimelineTrack[] = [
		{ id: "v", name: "v", type: "media", elements: [clip] },
		{ id: "a", name: "a", type: "audio", elements: [audio] },
	];
	useTimelineStore.setState({
		_tracks: tracks,
		tracks,
		history: [],
		redoStack: [],
		selectedElements: [],
	});
}

const groupIds = (elements: readonly TimelineElement[]) =>
	elements.map((element) => element.groupId);

afterEach(() => clearAutoSaveTimer());

describe("one-track splits of a linked pair", () => {
	it("does not add the piece after an overwrite to the pair", () => {
		const { elements } = overwriteRangeInElements({
			elements: [clip],
			range: { startTime: 4, endTime: 6 },
			fps: 30,
		});
		expect(groupIds(elements)).toEqual(["g", undefined]);
	});

	it("does not add the piece after an insert to the pair", () => {
		const elements = insertGapInElements({
			elements: [clip],
			insertTime: 4,
			insertDuration: 2,
			fps: 30,
		});
		expect(groupIds(elements)).toEqual(["g", undefined]);
	});

	it("leaves only the first beat piece in the pair", () => {
		setPair();
		const store = () => useTimelineStore.getState();
		const ctx = {
			getTracks: () => store().tracks,
			getSelectedElements: () => store().selectedElements,
			getProjectFps: () => 30,
			updateTracksAndSave: (tracks: TimelineTrack[]) =>
				store().restoreTracks(tracks),
			pushHistory: () => {},
		} as unknown as OperationContext;

		expect(splitOnBeats(ctx, "v", "video", [3, 6])).toBe(2);
		const video = store().tracks.find((track) => track.id === "v")!;
		const pieces = [...video.elements].sort(
			(a, b) => a.startTime - b.startTime
		);
		expect(groupIds(pieces)).toEqual(["g", undefined, undefined]);
	});

	it("gives the right piece no group when the caller cuts one clip only", () => {
		setPair();
		useTimelineStore.setState({
			selectedElements: [
				{ trackId: "v", elementId: "video" },
				{ trackId: "a", elementId: "audio" },
			],
		});
		useTimelineStore.getState().splitElement("v", "video", 4, true, []);

		const video = useTimelineStore
			.getState()
			.tracks.find((track) => track.id === "v")!;
		expect(groupIds(video.elements)).toEqual(["g", undefined]);
	});
});

describe("cuts on an edge", () => {
	// Half a frame at the default 30 fps is 1/60 s.
	it.each([
		"splitElement",
		"splitAndKeepLeft",
		"splitAndKeepRight",
	] as const)("%s neither cuts nor adds an undo step", (action) => {
		setPair();
		for (const time of [0.001, 9.999]) {
			useTimelineStore.getState()[action]("v", "video", time);
		}

		const { tracks, history } = useTimelineStore.getState();
		expect(tracks.find((track) => track.id === "v")?.elements).toEqual([clip]);
		expect(history).toHaveLength(0);
	});
});

describe("adjustment layer keyframes at a split", () => {
	it("keeps grade, curve shape and mask animation continuous", () => {
		const points = (middle: number) => [
			{ x: 0, y: 0 },
			{ x: 0.5, y: middle },
			{ x: 1, y: 1 },
		];
		const layer = {
			id: "layer",
			name: "layer",
			type: "adjustment",
			startTime: 0,
			duration: 10,
			trimStart: 0,
			trimEnd: 0,
			color: {
				keyframes: {
					"basic.contrast": [
						{ id: "a", frame: 30, value: 0, easing: "linear" },
						{ id: "b", frame: 270, value: 80, easing: "linear" },
					],
				},
				curveShapeKeyframes: {
					"curves.master": [
						{ id: "c", frame: 30, points: points(0.2), easing: "linear" },
						{ id: "d", frame: 270, points: points(0.8), easing: "easeIn" },
					],
				},
			},
			masks: [
				{
					type: "rectangle",
					keyframes: {
						centerX: [
							{ id: "e", frame: 30, value: 0, easing: "linear" },
							{ id: "f", frame: 270, value: 100, easing: "linear" },
						],
					},
				},
			],
		} as unknown as AdjustmentElement;
		const tracks: TimelineTrack[] = [
			{ id: "adj", name: "adj", type: "adjustment", elements: [layer] },
		];
		useTimelineStore.setState({ _tracks: tracks, tracks, history: [] });
		const read = (element: AdjustmentElement, time: number) => {
			const color = resolveMediaColorAtTime({
				element,
				currentTime: time,
				fps: 30,
			});
			return [color.basic.contrast, color.curves.master[1].y];
		};

		useTimelineStore.getState().splitElement("adj", "layer", 4);
		const [left, right] = useTimelineStore.getState().tracks[0]
			.elements as AdjustmentElement[];

		for (const time of [0, 2, 3.9, 4, 4.1, 6, 9.5]) {
			const actual = read(time < 4 ? left : right, time);
			const expected = read(layer, time);
			// A cut eased curve is baked to keys on whole frames.
			expect(actual[0]).toBeCloseTo(expected[0], 4);
			expect(actual[1]).toBeCloseTo(expected[1], 2);
		}
		expect(left.masks?.[0].keyframes?.centerX?.at(-1)).toMatchObject({
			frame: 120,
			value: 37.5,
		});
		expect(right.masks?.[0].keyframes?.centerX?.[0]).toMatchObject({
			frame: 0,
			value: 37.5,
		});
	});
});
