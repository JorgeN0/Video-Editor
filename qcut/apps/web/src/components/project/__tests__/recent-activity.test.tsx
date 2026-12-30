import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { RecentActivity } from "../recent-activity";
import type { TProject } from "@/types/project";

const mockExportStore = {
	exportHistory: [] as Array<{
		success: boolean;
		timestamp: Date;
		filename: string;
	}>,
};
vi.mock("@/stores/export-store", () => ({
	useExportStore: (selector: (s: typeof mockExportStore) => unknown) =>
		selector(mockExportStore),
}));

vi.mock("lucide-react", () => ({
	Film: () => <svg data-testid="film-icon" />,
	Pencil: () => <svg data-testid="pencil-icon" />,
}));

const makeProject = (overrides: Partial<TProject> = {}): TProject => ({
	id: "p1",
	name: "Test Project",
	thumbnail: "",
	createdAt: new Date("2025-01-01"),
	updatedAt: new Date("2025-06-15"),
	scenes: [],
	currentSceneId: "s1",
	canvasSize: { width: 1920, height: 1080 },
	canvasMode: "preset",
	...overrides,
});

describe("RecentActivity", () => {
	beforeEach(() => {
		mockExportStore.exportHistory = [];
	});

	it("shows empty message when no activity", () => {
		render(<RecentActivity projects={[]} />);
		expect(screen.getByText(/No recent activity/)).toBeTruthy();
	});

	it("shows last edited project name", () => {
		render(<RecentActivity projects={[makeProject({ name: "My Video" })]} />);
		expect(screen.getByText(/Last edited: My Video/)).toBeTruthy();
	});

	it("shows last render time", () => {
		mockExportStore.exportHistory = [
			{ success: true, timestamp: new Date(), filename: "output.mp4" },
		];
		render(<RecentActivity projects={[makeProject()]} />);
		expect(screen.getByText(/Last render: just now/)).toBeTruthy();
	});
});
