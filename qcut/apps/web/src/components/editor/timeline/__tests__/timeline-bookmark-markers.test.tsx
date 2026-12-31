import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { storageService } from "@/lib/storage/storage-service";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useProjectStore } from "@/stores/project-store";
import { TimelineBookmarkMarkers } from "../timeline-bookmark-markers";

beforeEach(() => {
	vi.spyOn(storageService, "saveProject").mockResolvedValue(undefined as never);
	usePlaybackStore.setState({ currentTime: 0, duration: 60 });
	useProjectStore.setState({
		loadAllProjects: async () => {},
		activeProject: {
			id: "project",
			fps: 30,
			bookmarks: [2, 5],
			bookmarkDetails: [{ time: 5, name: "Hook", color: "red" }],
		} as ReturnType<typeof useProjectStore.getState>["activeProject"],
	});
	render(<TimelineBookmarkMarkers zoomLevel={1} />);
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

describe("timeline markers", () => {
	it("labels each marker with its name or its time", () => {
		const labels = screen
			.getAllByTestId("timeline-marker")
			.map((marker) => marker.getAttribute("aria-label"));
		expect(labels[0]).toContain("2.0");
		expect(labels[0]).not.toContain("{");
		expect(labels[1]).toBe("Hook");
	});

	it("goes to the marker on one click without opening the editor", () => {
		fireEvent.click(screen.getAllByTestId("timeline-marker")[1]);
		expect(usePlaybackStore.getState().currentTime).toBe(5);
		expect(screen.queryByTestId("timeline-marker-editor")).toBeNull();
	});

	it("opens on a double-click even though the playhead takes the second click", async () => {
		fireEvent.click(screen.getAllByTestId("timeline-marker")[0]);
		fireEvent.doubleClick(document.body);
		const editor = await screen.findByTestId("timeline-marker-editor");
		const input = editor.querySelector("input");
		if (!input) throw new Error("Name field missing");
		fireEvent.change(input, { target: { value: "Intro" } });
		fireEvent.keyDown(input, { key: "Enter" });
		await waitFor(() =>
			expect(
				useProjectStore.getState().activeProject?.bookmarkDetails
			).toContainEqual({ time: 2, name: "Intro" })
		);
	});
});
