import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	act,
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

	it("leaves a double-click elsewhere alone", () => {
		const elsewhere = vi.fn();
		document.body.addEventListener("dblclick", elsewhere);
		fireEvent.click(screen.getAllByTestId("timeline-marker")[0], {
			clientX: 100,
			clientY: 10,
		});
		fireEvent.doubleClick(document.body, { clientX: 100, clientY: 200 });
		document.body.removeEventListener("dblclick", elsewhere);
		expect(elsewhere).toHaveBeenCalledTimes(1);
		expect(screen.queryByTestId("timeline-marker-editor")).toBeNull();
	});

	it.each([
		"Enter",
		"Escape",
	])("ignores %s while an input method is composing", (key) => {
		const input = typeName("Intro");
		fireEvent.keyDown(input, { key, isComposing: true });
		expect(screen.queryByTestId("timeline-marker-editor")).not.toBeNull();
		expect(storageService.saveProject).not.toHaveBeenCalled();
	});

	it("saves the typed name once when a click outside closes the editor", async () => {
		typeName("Intro");
		await pressOutside();
		expect(screen.queryByTestId("timeline-marker-editor")).toBeNull();
		expect(storageService.saveProject).toHaveBeenCalledTimes(1);
		expect(
			useProjectStore.getState().activeProject?.bookmarkDetails
		).toContainEqual({ time: 2, name: "Intro" });
	});

	it("saves once when Enter closes the editor", () => {
		fireEvent.keyDown(typeName("Intro"), { key: "Enter" });
		expect(storageService.saveProject).toHaveBeenCalledTimes(1);
	});

	it("drops the typed name on Escape", () => {
		const input = typeName("Intro");
		fireEvent.keyDown(input, { key: "Escape" });
		fireEvent.blur(input);
		expect(screen.queryByTestId("timeline-marker-editor")).toBeNull();
		expect(storageService.saveProject).not.toHaveBeenCalled();
	});

	it("does not save the name after the marker is removed", () => {
		typeName("Intro");
		fireEvent.click(screen.getByRole("button", { name: /remove/i }));
		expect(storageService.saveProject).toHaveBeenCalledTimes(1);
		expect(storageService.saveProject).toHaveBeenCalledWith({
			project: expect.objectContaining({ bookmarks: [5] }),
		});
	});

	it("never writes the typed name into another project", () => {
		typeName("Intro");
		act(() => {
			useProjectStore.setState({
				activeProject: {
					id: "other",
					fps: 30,
					bookmarks: [2],
				} as ReturnType<typeof useProjectStore.getState>["activeProject"],
			});
		});
		expect(screen.queryByTestId("timeline-marker-editor")).toBeNull();
		expect(storageService.saveProject).not.toHaveBeenCalled();
	});
});

/** Open the first marker's editor and type a name, without committing it. */
function typeName(value: string) {
	fireEvent.contextMenu(screen.getAllByTestId("timeline-marker")[0]);
	const input = screen
		.getByTestId("timeline-marker-editor")
		.querySelector("input");
	if (!input) throw new Error("Name field missing");
	fireEvent.change(input, { target: { value } });
	return input;
}

/** A press the ruler swallows: the popover closes but focus never moves. */
async function pressOutside() {
	// The popover starts watching for outside presses one tick after it opens.
	await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
	fireEvent.pointerDown(document.body);
}
