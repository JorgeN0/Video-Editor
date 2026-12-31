import { afterEach, describe, expect, it } from "vitest";
import { resolveMediaAudioSettings } from "@/lib/audio/audio-keyframe-properties";
import { resolveTextKeyframes } from "@/lib/text/text-keyframes";
import { splitAllTracksAt } from "@/lib/timeline/edit-commands";
import { resolveMediaKeyframes } from "@/lib/video/video-properties";
import type {
	MediaElement,
	TextElement,
	TimelineElement,
	TimelineTrack,
} from "@/types/timeline";
import { clearAutoSaveTimer } from "../timeline-store-autosave";
import { useTimelineStore } from "../timeline-store";

const FPS = 30;

const clip: MediaElement = {
	id: "clip",
	name: "clip",
	type: "media",
	mediaId: "m",
	startTime: 0,
	duration: 10,
	trimStart: 0,
	trimEnd: 0,
};

function setElements(...elements: TimelineElement[]) {
	const tracks = elements.map(
		(element): TimelineTrack => ({
			id: `track-${element.id}`,
			name: element.id,
			type: element.type === "text" ? "text" : "media",
			elements: [element],
		})
	);
	useTimelineStore.setState({
		_tracks: tracks,
		tracks,
		history: [],
		redoStack: [],
		selectedElements: [],
	});
}

const all = () =>
	useTimelineStore.getState().tracks.flatMap((track) => track.elements);
const at = (startTime: number) =>
	all().filter((element) => element.startTime === startTime);
const groups = (startTime: number) =>
	at(startTime).map((element) => element.groupId);

afterEach(() => clearAutoSaveTimer());

describe("split and groups", () => {
	function separatePair() {
		setElements(clip);
		useTimelineStore.getState().separateAudio("track-clip", "clip");
		const [video, audio] = all();
		return { video, audio, groupId: video.groupId };
	}

	it("keeps each half of a separated pair as its own pair on split-all", () => {
		const { groupId } = separatePair();
		splitAllTracksAt({ time: 4 });

		expect(groups(0)).toEqual([groupId, groupId]);
		const [first, second] = groups(4);
		expect(first).toBeDefined();
		expect(first).toBe(second);
		expect(first).not.toBe(groupId);

		// Selecting one half of a pair must not drag the other half with it.
		useTimelineStore.getState().selectElement("track-clip", at(4)[0].id);
		expect(useTimelineStore.getState().selectedElements).toHaveLength(1);
	});

	it("does not grow the pair when only the video is split", () => {
		const { groupId } = separatePair();
		useTimelineStore.getState().splitElement("track-clip", "clip", 4);

		expect(groups(4)).toEqual([undefined]);
		expect(groups(0)).toEqual([groupId, groupId]);
	});

	it("links right pieces of a selected user group split one by one", () => {
		setElements(
			{ ...clip, id: "a", groupId: "g" },
			{ ...clip, id: "b", mediaId: "n", groupId: "g" },
			{ ...clip, id: "c", mediaId: "o", groupId: "g" }
		);
		const selected = ["a", "b", "c"].map((id) => ({
			trackId: `track-${id}`,
			elementId: id,
		}));
		useTimelineStore.setState({ selectedElements: selected });
		for (const { trackId, elementId } of selected) {
			useTimelineStore.getState().splitElement(trackId, elementId, 4);
		}

		expect(groups(0)).toEqual(["g", "g", "g"]);
		expect(new Set(groups(4)).size).toBe(1);
		expect(groups(4)[0]).not.toBe("g");
		expect(groups(4)[0]).toBeDefined();
	});
});

const ramp = (from: number, to: number, easing = "linear" as const) => [
	{ id: "a", frame: 30, value: from, easing: "linear" as const },
	{ id: "b", frame: 270, value: to, easing },
];

/** What playback shows at `time`, from whichever piece covers it. */
function pieceAt(time: number) {
	return all()
		.filter((element) => element.startTime <= time)
		.sort((left, right) => right.startTime - left.startTime)[0];
}

const TIMES = [0, 0.5, 2, 3.9, 4, 4.1, 6, 9.5];

describe("split and keyframes", () => {
	const media: MediaElement = {
		...clip,
		keyframes: {
			x: ramp(0, 240),
			opacity: [
				{ id: "c", frame: 0, value: 0, easing: "linear" },
				{ id: "d", frame: 200, value: 1, easing: "easeIn" },
			],
		},
		audio: { keyframes: { volumeDb: ramp(-30, 0) } } as MediaElement["audio"],
		color: {
			keyframes: { "basic.exposure": ramp(0, 80) },
		} as unknown as MediaElement["color"],
		chromaKey: {
			enabled: true,
			keyframes: { similarity: ramp(0.1, 0.9) },
		} as unknown as MediaElement["chromaKey"],
		masks: [
			{ type: "rectangle", keyframes: { centerX: ramp(0, 100) } },
		] as unknown as MediaElement["masks"],
	};

	function sample(element: MediaElement, time: number) {
		const visual = resolveMediaKeyframes({
			element,
			currentTime: time,
			fps: FPS,
		});
		return [
			visual.x,
			visual.opacity,
			visual.color.basic.exposure,
			visual.chromaKey.similarity,
			visual.masks[0].centerX,
			resolveMediaAudioSettings({ element, currentTime: time, fps: FPS })
				.volumeDb,
		];
	}

	it("plays a split media clip exactly as before the cut", () => {
		setElements(media);
		const expected = TIMES.map((time) => sample(media, time));
		useTimelineStore.getState().splitElement("track-clip", "clip", 4);

		for (const [index, time] of TIMES.entries()) {
			const actual = sample(pieceAt(time) as MediaElement, time);
			for (const [property, value] of actual.entries()) {
				expect(value).toBeCloseTo(expected[index][property], 4);
			}
		}
		const [left] = at(0) as MediaElement[];
		expect(left.keyframes?.x?.at(-1)?.frame).toBe(120);
	});

	it("shifts keyframes when only the right side is kept", () => {
		setElements(media);
		const expected = sample(media, 6);
		useTimelineStore.getState().splitAndKeepRight("track-clip", "clip", 4);

		const [right] = all() as MediaElement[];
		for (const [property, value] of sample(right, 6).entries()) {
			expect(value).toBeCloseTo(expected[property], 4);
		}
	});

	it("plays a split text clip as before the cut", () => {
		const text = {
			...clip,
			type: "text",
			keyframes: { x: ramp(0, 240) },
		} as unknown as TextElement;
		setElements(text);
		const read = (element: TextElement, time: number) =>
			resolveTextKeyframes(element, time, FPS).x;
		const expected = TIMES.map((time) => read(text, time));
		useTimelineStore.getState().splitElement("track-clip", "clip", 4);

		expect(
			TIMES.map((time) => read(pieceAt(time) as TextElement, time))
		).toEqual(expected);
	});
});
