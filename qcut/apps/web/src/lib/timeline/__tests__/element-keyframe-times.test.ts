import { describe, expect, it } from "vitest";
import type { MediaElement, MediaPropertyKeyframe } from "@/types/timeline";
import {
	listElementKeyframes,
	listElementKeyframeTimes,
} from "../element-keyframe-times";

function keyframes(...frames: number[]): MediaPropertyKeyframe[] {
	return frames.map((frame) => ({
		id: `k${frame}`,
		frame,
		value: 1,
		easing: "linear",
	}));
}

function clip(overrides: Partial<MediaElement> = {}): MediaElement {
	return {
		id: "clip",
		name: "Clip",
		type: "media",
		mediaId: "media",
		startTime: 5,
		duration: 10,
		trimStart: 0,
		trimEnd: 0,
		...overrides,
	};
}

describe("listElementKeyframeTimes", () => {
	it("drops keyframes hidden by trimming", () => {
		const element = clip({
			trimStart: 2,
			trimEnd: 4,
			keyframes: { x: keyframes(0, 60, 120, 150) },
		});

		expect(listElementKeyframeTimes({ element, fps: 30 })).toEqual([0, 2, 4]);
	});

	it("keeps timeline time on a speed-changed clip", () => {
		const element = clip({
			playbackRate: 2,
			keyframes: { opacity: keyframes(90, 180) },
			speedKeyframes: [],
		});

		expect(listElementKeyframeTimes({ element, fps: 30 })).toEqual([3]);
	});

	it("merges properties that share a frame, sorted", () => {
		const element = clip({
			keyframes: { x: keyframes(60, 30), y: keyframes(30) },
			audio: {
				keyframes: { volumeDb: keyframes(30) },
			} as MediaElement["audio"],
		});

		expect(listElementKeyframes({ element, fps: 30 })).toEqual([
			{ time: 1, properties: ["position", "volume"] },
			{ time: 2, properties: ["position"] },
		]);
	});

	it("returns nothing without keyframes, ignoring speed keyframes", () => {
		const element = clip({ speedKeyframes: keyframes(30) });

		expect(listElementKeyframeTimes({ element, fps: 30 })).toEqual([]);
	});
});
