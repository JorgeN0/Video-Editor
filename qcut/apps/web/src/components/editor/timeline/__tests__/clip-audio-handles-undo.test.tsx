import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useLocaleStore } from "@/stores/locale-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import type { MediaElement, TimelineTrack } from "@/types/timeline";
import { ClipAudioHandles } from "../clip-audio-handles";

const clipIn = (tracks: TimelineTrack[]) =>
	tracks.find((track) => track.id === "audio")?.elements[0] as MediaElement;
const element = () => clipIn(useTimelineStore.getState().tracks);
const history = () => useTimelineStore.getState().history;
const redoStack = () => useTimelineStore.getState().redoStack;

function Harness() {
	const current = useTimelineStore((state) => clipIn(state.tracks));
	return (
		<ClipAudioHandles
			element={current}
			trackId="audio"
			widthPx={400}
			durationSeconds={8}
			isLocked={false}
			interactive
		/>
	);
}

const volume = () => screen.getByRole("button", { name: "Clip volume" });

function drag() {
	fireEvent.pointerDown(volume(), { button: 0, pointerId: 1, clientY: 30 });
	fireEvent.pointerMove(volume(), { pointerId: 1, clientY: 36 });
}

beforeEach(async () => {
	await vi.dynamicImportSettled();
	useLocaleStore.setState({ locale: "en" });
	useTimelineStore.getState().clearTimeline();
	useTimelineStore.getState().restoreTracks([
		{
			id: "audio",
			name: "Audio",
			type: "audio",
			elements: [
				{
					id: "clip",
					type: "media",
					mediaId: "media",
					name: "Clip",
					startTime: 0,
					duration: 8,
					trimStart: 0,
					trimEnd: 0,
				},
			],
		},
	]);
	// One step that can be redone.
	useTimelineStore.getState().pushHistory();
	useTimelineStore.getState().undo();
	render(<Harness />);
});

describe("ClipAudioHandles undo", () => {
	it.each([
		"Escape",
		"pointercancel",
	])("leaves undo and redo alone after %s", (how) => {
		const before = { history: history(), redo: redoStack() };
		drag();
		if (how === "Escape") fireEvent.keyDown(window, { key: "Escape" });
		else fireEvent.pointerCancel(volume(), { pointerId: 1 });

		expect(history()).toEqual(before.history);
		expect(redoStack()).toEqual(before.redo);
		expect(redoStack()).toHaveLength(1);
	});

	it("makes one undo step for a finished drag", () => {
		drag();
		fireEvent.pointerMove(volume(), { pointerId: 1, clientY: 39 });
		fireEvent.pointerUp(volume(), { pointerId: 1 });

		expect(history()).toHaveLength(1);
		useTimelineStore.getState().undo();
		expect(element().volume).toBeUndefined();
		expect(element().audio).toBeUndefined();
	});
});
