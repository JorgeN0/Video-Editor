import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TransitionSidebar } from "../transition-sidebar";

describe("TransitionSidebar", () => {
	it("nests Transition Lab categories under their own collapsible section", () => {
		render(
			<TransitionSidebar
				category="lab"
				labGroup="camera"
				labSource="jianying-local"
				onSelect={vi.fn()}
				onSelectLabGroup={vi.fn()}
			/>
		);

		const effectsToggle = screen.getByRole("button", { name: "Transitions" });
		const labButton = screen.getByRole("button", { name: "Transition Lab" });
		const labCategories = screen.getByTestId("transition-lab-categories");
		expect(effectsToggle).toHaveAttribute("aria-expanded", "false");
		expect(labButton).toHaveAttribute("aria-expanded", "true");
		expect(
			within(labCategories).getByRole("button", {
				name: /Camera moves, transitions: 40/,
			})
		).toHaveAttribute("aria-pressed", "true");

		fireEvent.click(labButton);

		expect(labButton).toHaveAttribute("aria-expanded", "false");
		expect(screen.queryByTestId("transition-lab-categories")).toBeNull();
	});

	it("selects ordinary categories from the expanded effect group", () => {
		const onSelect = vi.fn();
		render(
			<TransitionSidebar
				category="all"
				labGroup="all"
				labSource="all"
				onSelect={onSelect}
				onSelectLabGroup={vi.fn()}
			/>
		);

		fireEvent.click(screen.getByRole("button", { name: "Blur" }));

		expect(onSelect).toHaveBeenCalledWith({ category: "blur" });
	});

	it("selects a laboratory category from the expanded laboratory section", () => {
		const onSelectLabGroup = vi.fn();
		render(
			<TransitionSidebar
				category="lab"
				labGroup="all"
				labSource="jianying-local"
				onSelect={vi.fn()}
				onSelectLabGroup={onSelectLabGroup}
			/>
		);

		fireEvent.click(
			screen.getByRole("button", { name: /Slideshow, transitions: 40/ })
		);

		expect(onSelectLabGroup).toHaveBeenCalledWith({ group: "slideshow" });
	});
});
