import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { dispatchMediaKeyframeCommand } from "@/lib/editor-shortcut-events";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import type { MediaElement } from "@/types/timeline";
import { useMediaKeyframeShortcuts } from "../use-media-keyframe-shortcuts";

const clip: MediaElement = {
	id: "clip",
	type: "media",
	mediaId: "media",
	name: "Clip",
	startTime: 0,
	duration: 8,
	trimStart: 0,
	trimEnd: 0,
	rotation: 45,
};

const element = () =>
	useTimelineStore
		.getState()
		._tracks.flatMap((track) => track.elements)
		.find((item) => item.id === "clip") as MediaElement;

const undoSteps = () => useTimelineStore.getState().history.length;

/** The playhead sits past the clip, so the frame is clamped to its last one. */
function press(command: "add" | "ease-in" | "ease-out" | "linear") {
	const { unmount } = renderHook(() =>
		useMediaKeyframeShortcuts({
			currentTime: 12,
			currentFrame: 240,
			element: element(),
			fps: 30,
			keyframeProperty: "rotation",
			onExpandKeyframes: () => {},
			onOpenBasic: () => {},
			trackId: "track",
		})
	);
	act(() => dispatchMediaKeyframeCommand({ elementId: "clip", command }));
	unmount();
}

describe("keyframe shortcuts and undo", () => {
	beforeEach(() => {
		useTimelineStore.getState().clearTimeline();
		useTimelineStore
			.getState()
			.restoreTracks([
				{ id: "track", name: "Track", type: "media", elements: [clip] },
			]);
		useTimelineStore.setState({ history: [], redoStack: [] });
	});

	it.each([
		"add",
		"ease-in",
		"ease-out",
		"linear",
	] as const)("adds no undo step when %s changes nothing", (command) => {
		press(command);
		expect(undoSteps()).toBe(1);
		press(command);
		expect(undoSteps()).toBe(1);
	});

	it("still records a change of easing", () => {
		press("add");
		press("ease-in");
		expect(undoSteps()).toBe(2);
		expect(element().keyframes?.rotation?.[0].easing).toBe("easeIn");
	});
});
