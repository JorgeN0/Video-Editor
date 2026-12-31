import { afterEach, describe, expect, it, vi } from "vitest";
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { CoverPrivateLibrary } from "./cover-private-library";
import { loadPrivateCoverLibrary } from "@/lib/cover/private-cover-library";
import type { CoverLibraryResult } from "../../../../../../electron/jianying-cover/jianying-cover-contract";

vi.mock("@/lib/i18n", () => ({ useTranslation: () => ({ locale: "zh" }) }));
vi.mock("@/lib/cover/private-cover-library", () => ({
	loadPrivateCoverLibrary: vi.fn(),
}));
const file = {
	path: `objects/${"a".repeat(64)}`,
	sha256: "a".repeat(64),
	bytes: 10,
	logicalPath: "template.json",
};
const entry: CoverLibraryResult["entries"][number] = {
	packageHash: "a".repeat(32),
	previewHash: "b".repeat(32),
	title: "Food fixture",
	categories: ["food", "recommended"],
	evidence: "native-ui-and-template-content",
	definition: file,
	preview: file,
	dependencies: [{ reference: "filter/missing", files: [], status: "missing" }],
	textCount: 3,
	cacheStatus: "missing-dependencies",
	renderStatus: "native-renderer-required",
	previewDataUrl: "data:image/webp;base64,UklGRg==",
};
const catalog: CoverLibraryResult = {
	entries: [entry],
	capturedAt: "2026-09-06",
	coverage: "observed-downloaded-subset",
};

afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

describe("private cover library", () => {
	it("shows the eight native categories, actual previews and dependency status", async () => {
		vi.mocked(loadPrivateCoverLibrary).mockResolvedValue(catalog);
		render(<CoverPrivateLibrary onClear={vi.fn()} disabled={false} />);
		const nav = screen.getByRole("navigation", {
			name: "JianYing cover categories",
		});
		expect(
			within(nav)
				.getAllByRole("button")
				.map((button) => button.textContent)
		).toEqual(["默认", "推荐", "生活", "游戏", "知识", "时尚", "影视", "美食"]);
		const card = await screen.findByTestId(`cover-cached-${entry.packageHash}`);
		expect(card.querySelector("img")?.getAttribute("src")).toBe(
			entry.previewDataUrl
		);
		expect(card.textContent).toContain("Incomplete dependencies");
	});
	it("preserves multi-category membership without showing a card in unrelated categories", async () => {
		vi.mocked(loadPrivateCoverLibrary).mockResolvedValue(catalog);
		render(<CoverPrivateLibrary onClear={vi.fn()} disabled={false} />);
		await screen.findByText("Food fixture");
		fireEvent.click(screen.getByRole("button", { name: "生活" }));
		expect(screen.queryByText("Food fixture")).toBeNull();
		expect(
			screen.getByText("No cached templates in this category yet")
		).toBeDefined();
		fireEvent.click(screen.getByRole("button", { name: "推荐" }));
		expect(screen.getByText("Food fixture")).toBeDefined();
		fireEvent.click(screen.getByRole("button", { name: "美食" }));
		expect(screen.getByText("Food fixture")).toBeDefined();
	});
	it("opens cache details without applying an unsupported template", async () => {
		vi.mocked(loadPrivateCoverLibrary).mockResolvedValue(catalog);
		const onClear = vi.fn();
		render(<CoverPrivateLibrary onClear={onClear} disabled={false} />);
		fireEvent.click(await screen.findByText("Food fixture"));
		expect(screen.getByText("Full template: not integrated")).toBeDefined();
		expect(onClear).not.toHaveBeenCalled();
		fireEvent.click(screen.getByRole("button", { name: "No template" }));
		expect(onClear).toHaveBeenCalledOnce();
	});
	it("shows lab provenance, mapped versions and unresolved catalog IDs", async () => {
		vi.mocked(loadPrivateCoverLibrary).mockResolvedValue({
			...catalog,
			entries: [
				{
					...entry,
					dependencies: [
						{
							reference: "textEffect/old",
							status: "cached",
							files: [file],
							resolution: {
								method: "catalog-version",
								source: "text-lab",
								label: "Recovered word art",
								packageHash: "c".repeat(32),
							},
						},
						{
							reference: "filter/old",
							status: "missing",
							files: [],
							reason: "catalog-missing",
						},
					],
				},
			],
		});
		render(<CoverPrivateLibrary onClear={vi.fn()} disabled={false} />);
		fireEvent.click(await screen.findByText("Food fixture"));
		expect(screen.getByText(/Recovered word art/)).toBeDefined();
		expect(screen.getByText(/Mapped to current version/)).toBeDefined();
		expect(
			screen.getByText("This ID was not found in the resource directory")
		).toBeDefined();
		expect(screen.getByText("Full template: not integrated")).toBeDefined();
	});
	it("shows integrity failures and refreshes after recovery", async () => {
		vi.mocked(loadPrivateCoverLibrary)
			.mockRejectedValueOnce(new Error("checksum"))
			.mockResolvedValueOnce(catalog);
		render(<CoverPrivateLibrary onClear={vi.fn()} disabled={false} />);
		expect((await screen.findByRole("alert")).textContent).toBe(
			"Could not read or verify the cache"
		);
		fireEvent.click(screen.getByRole("button", { name: "Refresh cache" }));
		await screen.findByText("Food fixture");
		expect(screen.queryByRole("alert")).toBeNull();
	});
	it("names missing background resources without disabling a ready text layout", async () => {
		vi.mocked(loadPrivateCoverLibrary).mockResolvedValue({
			...catalog,
			entries: [
				{
					...entry,
					textLayout: { ready: true, requiresNative: false },
					dependencies: [
						{
							reference: "filter/old",
							status: "missing",
							files: [],
							usage: {
								role: "background",
								kind: "filter",
								name: "A-log",
								resourceId: "456",
							},
						},
					],
				},
			],
		});
		const onApply = vi.fn();
		const view = render(
			<CoverPrivateLibrary
				onClear={vi.fn()}
				onApply={onApply}
				disabled={false}
			/>
		);
		const card = await screen.findByTestId(`cover-cached-${entry.packageHash}`);
		expect(card.textContent).toContain("Background filter missing");
		expect(card.textContent).toContain("Text resources ready");
		fireEvent.click(card);
		expect(onApply).toHaveBeenCalledExactlyOnceWith(entry.packageHash);
		expect(screen.getByText(/A-log/)).toBeDefined();
		expect(screen.getByText(/Background track/)).toBeDefined();
		fireEvent.click(screen.getByRole("button", { name: "Apply text layout" }));
		expect(onApply).toHaveBeenCalledWith(entry.packageHash);
		view.rerender(
			<CoverPrivateLibrary
				onClear={vi.fn()}
				onApply={onApply}
				disabled={false}
				importing
			/>
		);
		expect(
			screen
				.getByRole("button", { name: "Preparing…" })
				.hasAttribute("disabled")
		).toBe(true);
	});
	it.each([
		{ ready: false, requiresNative: false },
		{ ready: true, requiresNative: true },
	])("does not apply unavailable layouts on a card click: %j", async (textLayout) => {
		vi.mocked(loadPrivateCoverLibrary).mockResolvedValue({
			...catalog,
			entries: [{ ...entry, textLayout }],
		});
		const onApply = vi.fn();
		render(
			<CoverPrivateLibrary
				onClear={vi.fn()}
				onApply={onApply}
				disabled={false}
			/>
		);
		fireEvent.click(
			await screen.findByTestId(`cover-cached-${entry.packageHash}`)
		);
		expect(onApply).not.toHaveBeenCalled();
		expect(screen.getByText("Full template: not integrated")).toBeDefined();
	});
	it("distinguishes unsupported vertical layout from a missing asset", async () => {
		vi.mocked(loadPrivateCoverLibrary).mockResolvedValue({
			...catalog,
			entries: [
				{
					...entry,
					textLayout: {
						ready: false,
						requiresNative: false,
						reason: "vertical-text",
					},
				},
			],
		});
		render(<CoverPrivateLibrary onClear={vi.fn()} disabled={false} />);
		fireEvent.click(await screen.findByText("Food fixture"));
		expect(screen.getByText("Vertical text not yet supported")).toBeDefined();
		expect(
			screen.queryByRole("button", { name: "Apply text layout" })
		).toBeNull();
	});
	it("does not allow a stale read to replace a refreshed catalog", async () => {
		let resolveOld: (value: CoverLibraryResult) => void = () => {};
		vi.mocked(loadPrivateCoverLibrary)
			.mockImplementationOnce(
				() =>
					new Promise((resolve) => {
						resolveOld = resolve;
					})
			)
			.mockResolvedValueOnce(catalog);
		render(<CoverPrivateLibrary onClear={vi.fn()} disabled={true} />);
		fireEvent.click(screen.getByRole("button", { name: "Refresh cache" }));
		await screen.findByText("Food fixture");
		resolveOld({ ...catalog, entries: [] });
		await waitFor(() => expect(screen.getByText("Food fixture")).toBeDefined());
		expect(
			screen
				.getByRole("button", { name: "No template" })
				.hasAttribute("disabled")
		).toBe(true);
	});
});
