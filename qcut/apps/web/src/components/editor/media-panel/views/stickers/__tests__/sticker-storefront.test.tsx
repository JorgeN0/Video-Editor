import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useStickerPackStore } from "@/stores/sticker-pack-store";
import { StickerStorefront } from "../components/sticker-storefront";

const managerMocks = vi.hoisted(() => ({
	installPack: vi.fn(),
	removePack: vi.fn(),
}));

vi.mock("../hooks/use-sticker-pack-manager", () => ({
	useStickerPackManager: () => managerMocks,
}));

describe("StickerStorefront", () => {
	beforeEach(() => {
		managerMocks.installPack.mockReset();
		managerMocks.removePack.mockReset();
		managerMocks.installPack.mockImplementation(async ({ pack }) => {
			useStickerPackStore.getState().completeInstall({
				cachedBytes: 1024,
				installedAt: 123,
				packId: pack.id,
				version: pack.version,
			});
			return true;
		});
		managerMocks.removePack.mockImplementation(async ({ pack }) => {
			useStickerPackStore.getState().completeRemoval({ packId: pack.id });
			return true;
		});
		useStickerPackStore.getState().resetPacks();
	});

	it("shows complete pack previews and requires adding a pack before use", () => {
		const onSelect = vi.fn();
		render(<StickerStorefront onDownload={vi.fn()} onSelect={onSelect} />);

		expect(screen.getAllByTestId(/^sticker-pack-(?!grid-)/)).toHaveLength(4);
		const motionPack = screen.getByTestId("sticker-pack-qcut-motion-emphasis");
		expect(within(motionPack).getAllByTestId("sticker-item")).toHaveLength(12);
		expect(within(motionPack).getByText("Motion Emphasis")).toBeInTheDocument();

		fireEvent.click(
			within(motionPack).getByRole("button", {
				name: "Add the pack to use Attention Pulse",
			})
		);
		expect(onSelect).not.toHaveBeenCalled();
	});

	it("lets users install, use, and remove animated packs", () => {
		const onSelect = vi.fn();
		render(<StickerStorefront onDownload={vi.fn()} onSelect={onSelect} />);
		const motionPack = screen.getByTestId("sticker-pack-qcut-motion-emphasis");

		fireEvent.click(
			within(motionPack).getByRole("button", { name: "Download" })
		);
		expect(
			useStickerPackStore.getState().isInstalled({
				packId: "qcut-motion-emphasis",
			})
		).toBe(true);
		expect(managerMocks.installPack).toHaveBeenCalledOnce();

		fireEvent.click(
			within(motionPack).getByRole("button", {
				name: "Attention Pulse (qcut-motion-emphasis)",
			})
		);
		expect(onSelect).toHaveBeenCalledWith(
			"qcut-motion-emphasis:attention-pulse",
			"Attention Pulse"
		);

		fireEvent.click(within(motionPack).getByRole("button", { name: "Remove" }));
		expect(
			useStickerPackStore.getState().isInstalled({
				packId: "qcut-motion-emphasis",
			})
		).toBe(false);
		expect(managerMocks.removePack).toHaveBeenCalledOnce();
	});
});
