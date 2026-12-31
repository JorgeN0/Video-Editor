import { fireEvent, render, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { type ActionWithNoArgs, invokeAction } from "@/constants/actions";
import { useClipEditorActions } from "@/hooks/keyboard/use-clip-editor-actions";
import { useProfessionalEditorActions } from "@/hooks/keyboard/use-professional-editor-actions";
import { useEditorActions } from "@/hooks/use-editor-actions";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useTimelineClipboardStore } from "@/stores/timeline/timeline-clipboard-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import type { MediaElement } from "@/types/timeline";
import { TimelineRazorOverlay } from "../timeline-razor-overlay";

const clip: MediaElement = {
	id: "clip",
	type: "media",
	mediaId: "media",
	name: "Clip",
	startTime: 0.1,
	duration: 0.2,
	trimStart: 0,
	trimEnd: 0,
	rotation: 45,
};

const track = () =>
	useTimelineStore.getState()._tracks.find((item) => item.id === "track")!;

const undoSteps = () => useTimelineStore.getState().history.length;

function setUp({ locked = false }: { locked?: boolean } = {}) {
	useTimelineStore.getState().clearTimeline();
	useTimelineStore
		.getState()
		.restoreTracks([
			{ id: "track", name: "Track", type: "media", locked, elements: [clip] },
		]);
	useTimelineStore.setState({
		history: [],
		redoStack: [],
		selectedElements: [{ trackId: "track", elementId: "clip" }],
	});
}

function run(action: ActionWithNoArgs) {
	renderHook(() => {
		useEditorActions();
		useClipEditorActions();
		useProfessionalEditorActions();
	});
	invokeAction(action);
}

beforeEach(() => {
	setUp();
	usePlaybackStore.setState({ currentTime: 0, duration: 60, isPlaying: false });
});

describe("a playhead that is on a clip edge but for rounding", () => {
	// 0.1 + 0.2 is a hair past 0.3.
	beforeEach(() => usePlaybackStore.getState().seek(0.3));

	it.each([
		"split-element",
		"trim-start-to-playhead",
		"trim-end-to-playhead",
	] as const)("does not cut on %s", (action) => {
		run(action);
		expect(track().elements).toEqual([expect.objectContaining(clip)]);
		expect(undoSteps()).toBe(0);
	});

	it("does not cut with the razor", () => {
		const view = render(
			<TimelineRazorOverlay element={clip} track={track()} zoomLevel={1} />
		);
		fireEvent.click(view.getByTestId("timeline-razor-overlay"), { detail: 0 });
		expect(track().elements).toHaveLength(1);
		expect(undoSteps()).toBe(0);
	});
});

describe("paste attributes", () => {
	const copy = (overrides: Partial<MediaElement> = {}) =>
		useTimelineClipboardStore
			.getState()
			.copyMediaAttributes({ ...clip, ...overrides });

	it("adds no undo step when the clip already has them", () => {
		copy();
		run("paste-attributes-selected");
		expect(undoSteps()).toBe(0);
	});

	it("adds no undo step on a locked track", () => {
		setUp({ locked: true });
		copy({ rotation: 90 });
		run("paste-attributes-selected");
		expect(undoSteps()).toBe(0);
	});

	it("still pastes what differs as one undo step", () => {
		copy({ rotation: 90 });
		run("paste-attributes-selected");
		expect(track().elements[0]).toMatchObject({ rotation: 90 });
		expect(undoSteps()).toBe(1);
	});
});

describe("clip actions on a locked track", () => {
	it.each([
		"toggle-element-enabled",
		"mirror-selected",
		"rotate-selected",
		"group-selected",
		"ungroup-selected",
		"duplicate-selected",
		"cut-selected",
	] as const)("%s adds no undo step", (action) => {
		setUp({ locked: true });
		run(action);
		expect(undoSteps()).toBe(0);
	});
});
