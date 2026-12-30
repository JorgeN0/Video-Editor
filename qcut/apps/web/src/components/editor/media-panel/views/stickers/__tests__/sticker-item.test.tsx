import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAssetLibraryStore } from "@/stores/asset-library-store";
import { StickerItem } from "../components/sticker-item";

describe("StickerItem", () => {
	beforeEach(() => {
		useAssetLibraryStore.getState().resetLibrary();
	});

	it("selects, favorites, and shows bundled stickers as cached", async () => {
		const onSelect = vi.fn();
		render(
			<TooltipProvider>
				<StickerItem
					icon="attention-pulse"
					name="Attention pulse"
					collection="qcut-motion-emphasis"
					layout="catalog"
					onSelect={onSelect}
				/>
			</TooltipProvider>
		);

		const stickerButton = screen.getByRole("button", {
			name: "Attention pulse (qcut-motion-emphasis)",
		});
		fireEvent.load(screen.getByRole("img", { name: "Attention pulse" }));
		fireEvent.click(stickerButton);
		expect(onSelect).toHaveBeenCalledWith(
			"qcut-motion-emphasis:attention-pulse",
			"Attention pulse"
		);
		fireEvent.click(
			screen.getByRole("button", { name: "Favorite Attention pulse" })
		);
		expect(
			useAssetLibraryStore.getState().favorites[
				"sticker:qcut-motion-emphasis:attention-pulse"
			]
		).toBe(true);
		expect(
			screen.getByRole("button", {
				name: "Remove Attention pulse from favorites",
			})
		).toBeInTheDocument();

		expect(
			screen.getByRole("button", { name: "Attention pulse cached" })
		).toBeDisabled();
	});

	it("previews bundled motion stickers from the asset manifest", async () => {
		const onSelect = vi.fn();
		const { rerender } = render(
			<TooltipProvider>
				<StickerItem
					icon="attention-pulse"
					name="Attention pulse"
					collection="qcut-motion-emphasis"
					animated
					layout="catalog"
					onSelect={onSelect}
				/>
			</TooltipProvider>
		);

		const preview = await screen.findByRole("img", {
			name: "Attention pulse",
		});
		expect(preview).toHaveAttribute(
			"src",
			expect.stringContaining(
				"stickers/qcut-motion/qcut-motion-emphasis/attention-pulse.png"
			)
		);
		expect(preview).toHaveClass("size-[98%]", "object-contain");
		fireEvent.load(preview);
		expect(screen.queryByTitle("Loading sticker")).not.toBeInTheDocument();

		rerender(
			<TooltipProvider>
				<StickerItem
					icon="attention-pulse"
					name="Attention pulse"
					collection="qcut-motion-emphasis"
					animated
					layout="compact"
					onSelect={onSelect}
				/>
			</TooltipProvider>
		);

		expect(screen.queryByTitle("Loading sticker")).not.toBeInTheDocument();
		expect(screen.getByRole("img", { name: "Attention pulse" })).toHaveClass(
			"size-8"
		);
	});
});
