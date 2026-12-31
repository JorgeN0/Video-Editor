import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IndependentLutLibrary } from "../independent-lut-library";

vi.mock("../use-jianying-filter-thumbnail", () => ({
	useJianyingFilterThumbnail: () => ({
		containerRef: null,
		state: "unavailable",
	}),
}));
const cards = Array.from({ length: 40 }, (_, index) => ({
	resourceId: String(index + 1),
	version: "a".repeat(32),
	title: `Local ${index + 1}`,
	categories: [index % 2 ? "Black & White" : "风景"],
}));
const list = vi.fn(async () => ({ count: 40, cards }));
const settings = {
	name: "Local 1 · Offcut Metal",
	nativeEffect: { provider: "qcut-metal-lut-v1" },
};
const load = vi.fn(async () => settings);
beforeEach(() => {
	vi.clearAllMocks();
	list.mockResolvedValue({ count: 40, cards });
	load.mockResolvedValue(settings);
	Object.defineProperty(window, "electronAPI", {
		configurable: true,
		value: { qcutIndependentFilter: { list, load } },
	});
});
describe("independent local LUT library", () => {
	it("reloads when Model Manager activates the runtime and cleans up on unmount", async () => {
		const { unmount } = render(<IndependentLutLibrary onApply={vi.fn()} />);
		await screen.findByText("Local filters - 40");
		list.mockResolvedValueOnce({ count: 1, cards: cards.slice(0, 1) });
		fireEvent(window, new CustomEvent("qcut:beauty-runtime-installed"));
		await screen.findByText("Local filters - 1");
		expect(list).toHaveBeenLastCalledWith({ refresh: true });
		unmount();
		fireEvent(window, new CustomEvent("qcut:beauty-runtime-installed"));
		expect(list).toHaveBeenCalledTimes(2);
	});
	it("shows intensity and comparison controls for the CPU cinematic soft glow card", async () => {
		const change = vi.fn();
		const enabled = vi.fn();
		render(
			<IndependentLutLibrary
				onApply={vi.fn()}
				activeEffect={{
					name: "电影柔光 · Offcut CPU",
					enabled: true,
					intensity: 37,
				}}
				onEffectEnabledChange={enabled}
				onEffectIntensityChange={change}
				onEffectIntensityCommit={vi.fn()}
			/>
		);
		expect(
			screen.getByRole("slider", { name: "JianYing filter strength" })
		).toHaveAttribute("aria-valuenow", "37");
		fireEvent.keyDown(screen.getByRole("slider"), { key: "ArrowRight" });
		expect(change).toHaveBeenCalledWith({ value: 38 });
		fireEvent.click(screen.getByRole("button", { name: "A Original" }));
		expect(enabled).toHaveBeenCalledWith({ enabled: false });
		await screen.findByText("Local filters - 40");
	});
	it("paginates the catalog and filters by title, ID and category", async () => {
		render(
			<IndependentLutLibrary onApply={vi.fn()} onApplyMultiPass={vi.fn()} />
		);
		await screen.findByText("Local filters - 40");
		expect(
			screen.queryByRole("button", { name: "Apply Local 40 Offcut Metal" })
		).toBeNull();
		fireEvent.click(screen.getByRole("button", { name: "Next page of LUTs" }));
		expect(
			screen.getByRole("button", { name: "Apply Local 40 Offcut Metal" })
		).toBeVisible();
		fireEvent.change(screen.getByRole("searchbox"), {
			target: { value: "40" },
		});
		expect(
			screen.getByRole("button", { name: "Previous page of LUTs" })
		).toBeDisabled();
		fireEvent.change(screen.getByRole("combobox"), {
			target: { value: "风景" },
		});
		expect(screen.getByText("No matching filters")).toBeVisible();
	});
	it("loads the exact card version and applies the independent descriptor", async () => {
		const apply = vi.fn();
		render(
			<IndependentLutLibrary onApply={vi.fn()} onApplyMultiPass={apply} />
		);
		fireEvent.click(
			await screen.findByRole("button", { name: "Apply Local 1 Offcut Metal" })
		);
		await waitFor(() =>
			expect(apply).toHaveBeenCalledWith({ settings, layerName: settings.name })
		);
		expect(load).toHaveBeenCalledWith({
			resourceId: "1",
			version: "a".repeat(32),
		});
	});
	it("reports a load failure without applying a substitute", async () => {
		load.mockRejectedValueOnce(new Error("Local cube removed"));
		const apply = vi.fn();
		render(
			<IndependentLutLibrary onApply={vi.fn()} onApplyMultiPass={apply} />
		);
		fireEvent.click(
			await screen.findByRole("button", { name: "Apply Local 1 Offcut Metal" })
		);
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Local cube removed"
		);
		expect(apply).not.toHaveBeenCalled();
	});
	it("refreshes a failed catalog scan", async () => {
		list.mockRejectedValueOnce(new Error("Scan failed"));
		render(<IndependentLutLibrary onApply={vi.fn()} />);
		await screen.findByRole("alert");
		fireEvent.click(screen.getByRole("button", { name: "Refresh local LUTs" }));
		await screen.findByText("Local filters - 40");
		expect(list).toHaveBeenLastCalledWith({ refresh: true });
	});
});
