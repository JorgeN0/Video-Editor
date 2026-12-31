import "@/test/fix-radix-ui";
import { fireEvent, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bindAction, unbindAction } from "@/constants/actions";
import { useKeybindingsListener } from "@/hooks/keyboard/use-keybindings";
import { deleteSelectedClips } from "@/lib/timeline/edit-commands";
import { useGapStore } from "@/stores/timeline/gap-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import type { MediaElement } from "@/types/timeline";
import { GapIndicator } from "../gap-indicator";

const clip = (id: string, startTime: number): MediaElement => ({
	id,
	type: "media",
	mediaId: id,
	name: id,
	startTime,
	duration: 2,
	trimStart: 0,
	trimEnd: 0,
});

const remove = () => {
	deleteSelectedClips({ ripple: false });
};

describe("Delete with a gap and a clip selected", () => {
	beforeEach(() => {
		useTimelineStore.getState().clearTimeline();
		useTimelineStore.getState().restoreTracks([
			{
				id: "a",
				name: "a",
				type: "media",
				elements: [clip("a1", 0), clip("a2", 5)],
			},
			{ id: "b", name: "b", type: "media", elements: [clip("b1", 0)] },
		]);
		useTimelineStore.setState({
			history: [],
			selectedElements: [{ trackId: "b", elementId: "b1" }],
		});
		bindAction("delete-selected", remove);
	});

	afterEach(() => {
		unbindAction("delete-selected", remove);
		useGapStore.getState().clearGapSelection();
	});

	it("closes the gap and leaves the clip alone", () => {
		renderHook(() => useKeybindingsListener());
		const gap = { trackId: "a", startTime: 2, endTime: 5 };
		useGapStore.getState().selectGap(gap);
		render(<GapIndicator gap={gap} trackHeight={48} zoomLevel={1} />);

		fireEvent.keyDown(document.body, { key: "Delete", code: "Delete" });

		const tracks = useTimelineStore.getState()._tracks;
		expect(tracks.find((track) => track.id === "b")?.elements).toHaveLength(1);
		expect(
			tracks
				.find((track) => track.id === "a")
				?.elements.map((element) => element.startTime)
		).toEqual([0, 2]);
		expect(useTimelineStore.getState().history).toHaveLength(1);
	});
});
