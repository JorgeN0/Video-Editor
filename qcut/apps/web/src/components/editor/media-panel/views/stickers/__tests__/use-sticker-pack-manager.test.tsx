import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	resolveStickerPackItemAsset,
	STICKER_STORE_PACKS,
} from "@/lib/stickers/sticker-pack-catalog";
import { useAssetLibraryStore } from "@/stores/asset-library-store";
import { useStickerPackStore } from "@/stores/sticker-pack-store";
import { useStickerPackManager } from "../hooks/use-sticker-pack-manager";

const resourceMocks = vi.hoisted(() => ({
	installStickerPackResources:
		vi.fn<
			typeof import("@/lib/stickers/sticker-pack-resources").installStickerPackResources
		>(),
	removeStickerPackResources:
		vi.fn<
			typeof import("@/lib/stickers/sticker-pack-resources").removeStickerPackResources
		>(),
}));

vi.mock("@/lib/stickers/sticker-pack-resources", () => resourceMocks);

describe("useStickerPackManager", () => {
	const stickerPack = STICKER_STORE_PACKS.find(
		(pack) => pack.id === "qcut-motion-emphasis"
	);

	beforeEach(() => {
		if (!stickerPack) throw new Error("Sticker pack fixture is missing");
		resourceMocks.installStickerPackResources.mockReset();
		resourceMocks.removeStickerPackResources.mockReset();
		useAssetLibraryStore.getState().resetLibrary();
		useStickerPackStore.getState().resetPacks();
	});

	it("synchronizes pack progress with per-asset runtime state", async () => {
		if (!stickerPack) throw new Error("Sticker pack fixture is missing");
		const firstItem = stickerPack.items[0];
		if (!firstItem) throw new Error("Sticker fixture is empty");
		const asset = resolveStickerPackItemAsset({ item: firstItem });
		resourceMocks.installStickerPackResources.mockImplementation(
			async ({ onAssetProgress, onProgress, pack }) => {
				onProgress?.({
					completedItems: pack.items.length,
					progress: 1,
					totalItems: pack.items.length,
				});
				onAssetProgress?.({
					asset,
					cacheKey: "pack-cache-key",
					progress: 1,
					status: "downloaded",
				});
				return { cachedBytes: 2048, resourceCount: pack.items.length };
			}
		);
		resourceMocks.removeStickerPackResources.mockImplementation(
			async ({ onProgress, pack }) => {
				onProgress?.({
					completedItems: pack.items.length,
					progress: 1,
					totalItems: pack.items.length,
				});
				return { removedResourceCount: pack.items.length };
			}
		);

		const { result } = renderHook(() => useStickerPackManager());
		await act(async () => {
			expect(await result.current.installPack({ pack: stickerPack })).toBe(
				true
			);
		});
		expect(
			useStickerPackStore.getState().installedPacks[stickerPack.id]
		).toMatchObject({ cachedBytes: 2048, version: stickerPack.version });
		expect(
			useAssetLibraryStore.getState().getRuntimeState({ asset })
		).toMatchObject({
			cacheKey: "pack-cache-key",
			cacheStatus: "cached",
			downloadStatus: "not-required",
			progress: 1,
		});

		await act(async () => {
			expect(await result.current.removePack({ pack: stickerPack })).toBe(true);
		});
		expect(
			useStickerPackStore.getState().isInstalled({ packId: stickerPack.id })
		).toBe(false);
		expect(
			useAssetLibraryStore.getState().getRuntimeState({ asset })
		).toMatchObject({
			cacheStatus: "cached",
			downloadStatus: "not-required",
			progress: 1,
		});
	});
});
