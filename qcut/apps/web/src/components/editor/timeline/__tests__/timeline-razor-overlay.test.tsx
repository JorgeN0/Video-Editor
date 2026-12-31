import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import type { MediaElement, TimelineTrack } from "@/types/timeline";
import { TimelineRazorOverlay } from "../timeline-razor-overlay";

const clip = (id: string): MediaElement => ({
	id,
	type: "media",
	name: id,
	mediaId: "media",
	startTime: 0,
	duration: 10,
	trimStart: 0,
	trimEnd: 0,
});

const elementCount = (trackId: string) =>
	useTimelineStore.getState()._tracks.find((track) => track.id === trackId)
		?.elements.length;

function renderOverlay({ locked = false }: { locked?: boolean } = {}) {
	const tracks: TimelineTrack[] = ["a", "b"].map((id) => ({
		id,
		name: id,
		type: "media",
		locked: locked && id === "a",
		elements: [clip(`${id}1`)],
	}));
	useTimelineStore.getState().restoreTracks(tracks);
	render(
		<TimelineRazorOverlay
			element={tracks[0].elements[0]}
			track={tracks[0]}
			zoomLevel={1}
		/>
	);
	const overlay = screen.getByTestId("timeline-razor-overlay");
	vi.spyOn(overlay, "getBoundingClientRect").mockReturnValue({
		left: 100,
		width: 500,
	} as DOMRect);
	return overlay;
}

beforeEach(() => {
	usePlaybackStore.setState({ currentTime: 0, duration: 60 });
});

afterEach(() => {
	cleanup();
	useTimelineStore.getState().clearTimeline();
});

describe("razor tool", () => {
	it("previews the cut, then splits the clip under the pointer", () => {
		const overlay = renderOverlay();
		fireEvent.mouseMove(overlay, { clientX: 350 });
		expect(screen.getByTestId("timeline-razor-line").style.left).toBe("50%");
		fireEvent.click(overlay, { clientX: 350, detail: 1 });
		expect(elementCount("a")).toBe(2);
		expect(elementCount("b")).toBe(1);
	});

	it("leaves the right piece ungrouped when one selected member is cut", () => {
		const overlay = renderOverlay();
		const grouped = useTimelineStore.getState()._tracks.map((track) => ({
			...track,
			elements: track.elements.map((element) => ({
				...element,
				groupId: "g",
			})),
		}));
		useTimelineStore.getState().restoreTracks(grouped);
		useTimelineStore.setState({
			selectedElements: ["a", "b"].map((id) => ({
				trackId: id,
				elementId: `${id}1`,
			})),
		});

		fireEvent.click(overlay, { clientX: 350, detail: 1 });

		const groupIds = useTimelineStore
			.getState()
			._tracks.find((track) => track.id === "a")
			?.elements.map((element) => element.groupId);
		expect(groupIds).toEqual(["g", undefined]);
	});

	it("cuts every track with Shift held", () => {
		fireEvent.click(renderOverlay(), {
			clientX: 350,
			detail: 1,
			shiftKey: true,
		});
		expect(elementCount("a")).toBe(2);
		expect(elementCount("b")).toBe(2);
	});

	it("cuts at the playhead when used from the keyboard", () => {
		usePlaybackStore.setState({ currentTime: 3 });
		fireEvent.click(renderOverlay(), { detail: 0 });
		const starts = useTimelineStore
			.getState()
			._tracks.find((track) => track.id === "a")
			?.elements.map((element) => element.startTime);
		expect(starts).toEqual([0, 3]);
	});

	it("does not cut or preview on a locked track", () => {
		const overlay = renderOverlay({ locked: true });
		fireEvent.mouseMove(overlay, { clientX: 350 });
		expect(screen.queryByTestId("timeline-razor-line")).toBeNull();
		fireEvent.click(overlay, { clientX: 350, detail: 1 });
		expect(elementCount("a")).toBe(1);
	});
});
