import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { JianyingTextStyleLabListResult } from "@/types/electron";
import { DEFAULT_TEXT_TEMPLATE_CATEGORY_ID } from "@/lib/text/text-template-registry";
import { TextLibraryNav } from "../text";

const RESULT: JianyingTextStyleLabListResult = {
	count: 12,
	styles: [],
	categories: [
		{ id: "popular", label: "Trending", count: 7 },
		{ id: "latest", label: "Latest", count: 4 },
		{ id: "purple", label: "Violet", count: 1 },
	],
	categoryGroups: [
		{
			id: "charts",
			label: "Charts",
			count: 11,
			categoryIds: ["popular", "latest"],
		},
		{
			id: "colors",
			label: "Color",
			count: 1,
			categoryIds: ["purple"],
		},
	],
	packageCount: 12,
	invalidPackageCount: 0,
};

function renderNav({ styleLabOpen }: { styleLabOpen: boolean }) {
	const onSelectStyleLabView = vi.fn();
	render(
		<TextLibraryNav
			activeCategoryId={DEFAULT_TEXT_TEMPLATE_CATEGORY_ID}
			expandedGroupIds={new Set()}
			onSelectCategory={vi.fn()}
			onSelectGroup={vi.fn()}
			onOpenStyleLab={vi.fn()}
			onSelectStyleLabView={onSelectStyleLabView}
			styleLabOpen={styleLabOpen}
			styleLabResult={RESULT}
			styleLabView="trial"
		/>
	);
	return { onSelectStyleLabView };
}

describe("TextLibraryNav", () => {
	it("keeps the lab categories out of the rail until the lab is open", () => {
		renderNav({ styleLabOpen: false });
		expect(
			screen.getByRole("button", { name: "Styled Text Lab" })
		).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: /All/ })).toBeNull();
		expect(screen.queryByRole("button", { name: /Trending/ })).toBeNull();
	});

	it("lists the extra styles shelf at the end of the rail", () => {
		renderNav({ styleLabOpen: false });
		const buttons = screen.getAllByRole("button");
		expect(buttons.at(-1)).toHaveAccessibleName(/More styles|更多样式/);
	});

	it("shows every lab category directly under the lab entry", () => {
		const { onSelectStyleLabView } = renderNav({
			styleLabOpen: true,
		});
		const labEntry = screen.getByRole("button", { name: "Styled Text Lab" });
		const category = screen.getByRole("button", {
			name: "Trending, local styled text: 7",
		});
		// The categories belong to the lab, so they must follow its rail entry
		// rather than sitting beside the template groups above it.
		expect(
			labEntry.compareDocumentPosition(category) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();

		fireEvent.click(category);
		expect(onSelectStyleLabView).toHaveBeenCalledWith("popular");

		const purple = screen.getByRole("button", {
			name: "Violet, local styled text: 1",
		});
		expect(
			category.compareDocumentPosition(purple) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(screen.queryByRole("button", { name: /Charts/ })).toBeNull();
	});
});
