import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { storageService } from "@/lib/storage/storage-service";
import { useProjectStore } from "@/stores/project-store";

type ActiveProject = ReturnType<
	typeof useProjectStore.getState
>["activeProject"];

const project = () => useProjectStore.getState().activeProject;

beforeEach(() => {
	vi.spyOn(storageService, "saveProject").mockResolvedValue(undefined as never);
	useProjectStore.setState({
		loadAllProjects: async () => {},
		activeProject: {
			id: "project",
			fps: 30,
			bookmarks: [1, 2],
		} as ActiveProject,
	});
});

afterEach(() => vi.restoreAllMocks());

describe("marker details", () => {
	it("saves a name and colour, and drops them with the marker", async () => {
		const { updateBookmark, removeBookmark } = useProjectStore.getState();
		await updateBookmark({ time: 2, changes: { name: "Hook", color: "red" } });
		expect(project()?.bookmarkDetails).toEqual([
			{ time: 2, name: "Hook", color: "red" },
		]);
		expect(storageService.saveProject).toHaveBeenCalledWith(
			expect.objectContaining({
				project: expect.objectContaining({
					bookmarkDetails: [{ time: 2, name: "Hook", color: "red" }],
				}),
			})
		);

		await removeBookmark(2);
		expect(project()?.bookmarks).toEqual([1]);
		expect(project()?.bookmarkDetails).toEqual([]);
	});

	it("keeps both changes when one follows before the other is saved", async () => {
		const { updateBookmark } = useProjectStore.getState();
		await Promise.all([
			updateBookmark({ time: 1, changes: { name: "Intro" } }),
			updateBookmark({ time: 1, changes: { color: "green" } }),
		]);
		expect(project()?.bookmarkDetails).toEqual([
			{ time: 1, name: "Intro", color: "green" },
		]);
	});

	it("ignores a time that has no marker", async () => {
		await useProjectStore
			.getState()
			.updateBookmark({ time: 5, changes: { name: "Nothing" } });
		expect(storageService.saveProject).not.toHaveBeenCalled();
	});
});

describe("markers added at another frame rate", () => {
	const added = 1 / 30;

	beforeEach(() => {
		useProjectStore.setState({
			activeProject: {
				id: "project",
				fps: 24,
				bookmarks: [added],
			} as ActiveProject,
		});
	});

	it("can still be removed", async () => {
		await useProjectStore.getState().removeBookmark(added);
		expect(project()?.bookmarks).toEqual([]);
	});

	it.each([
		added,
		1 / 24,
		0.055,
	])("is toggled off, not doubled, from %s s", async (time) => {
		expect(useProjectStore.getState().isBookmarked(time)).toBe(true);
		await useProjectStore.getState().toggleBookmark(time);
		expect(project()?.bookmarks).toEqual([]);
	});

	it("rounds only a newly added marker", async () => {
		await useProjectStore.getState().toggleBookmark(1.01);
		expect(project()?.bookmarks).toEqual([added, 1]);
	});
});
