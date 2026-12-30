import { describe, expect, it, vi } from "vitest";
import type { AssetResourceCacheStorage } from "@/lib/assets/asset-resource-cache";
import {
	STICKER_STORE_PACKS,
	type StickerStorePack,
} from "../sticker-pack-catalog";
import {
	installStickerPackResources,
	removeStickerPackResources,
} from "../sticker-pack-resources";

const storage: AssetResourceCacheStorage = {
	get: async () => null,
	put: async () => {},
	remove: async () => {},
	list: async () => [],
};

function bundledPack(): StickerStorePack {
	const pack = STICKER_STORE_PACKS.find(
		(candidate) => candidate.id === "qcut-motion-emphasis"
	);
	if (!pack) throw new Error("Bundled sticker pack fixture is missing");
	return pack;
}

describe("sticker pack resources", () => {
	it("installs and removes a bundled pack without network requests", async () => {
		const fetchImpl = vi.fn<typeof fetch>();
		const progress: number[] = [];
		const installed = await installStickerPackResources({
			fetchImpl,
			onProgress: ({ progress: value }) => progress.push(value),
			pack: bundledPack(),
			storage,
		});

		expect(installed.resourceCount).toBeGreaterThanOrEqual(
			bundledPack().items.length
		);
		expect(fetchImpl).not.toHaveBeenCalled();
		expect(progress.at(-1)).toBe(1);
		await expect(
			removeStickerPackResources({ pack: bundledPack(), storage })
		).resolves.toBeDefined();
	});

	it("rejects empty packs before starting an installation", async () => {
		await expect(
			installStickerPackResources({
				concurrency: Number.NaN,
				pack: { ...bundledPack(), items: [] },
				storage,
			})
		).rejects.toThrow("cannot be empty");
	});
});
