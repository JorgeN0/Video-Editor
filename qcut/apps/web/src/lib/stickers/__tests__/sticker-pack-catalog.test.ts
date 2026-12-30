import { describe, expect, it } from "vitest";
import { STICKER_STORE_PACKS } from "../sticker-pack-catalog";

describe("sticker pack catalog", () => {
	it("publishes complete static and animated packs", () => {
		expect(STICKER_STORE_PACKS).toHaveLength(4);
		expect(
			STICKER_STORE_PACKS.map((pack) => ({
				id: pack.id,
				items: pack.items.length,
				animated: pack.animated,
			}))
		).toEqual([
			{
				id: "qcut-original-characters",
				items: 288,
				animated: false,
			},
			{
				id: "qcut-themed-creator",
				items: 960,
				animated: false,
			},
			{
				id: "qcut-motion-emphasis",
				items: 12,
				animated: true,
			},
			{
				id: "qcut-motion-creator",
				items: 12,
				animated: true,
			},
		]);
	});

	it("declares install delivery and version metadata for every pack", () => {
		expect(
			STICKER_STORE_PACKS.map(({ builtIn, delivery, id, version }) => ({
				builtIn,
				delivery,
				id,
				version,
			}))
		).toEqual([
			{
				builtIn: true,
				delivery: "bundled",
				id: "qcut-original-characters",
				version: 1,
			},
			{
				builtIn: true,
				delivery: "bundled",
				id: "qcut-themed-creator",
				version: 1,
			},
			{
				builtIn: false,
				delivery: "bundled",
				id: "qcut-motion-emphasis",
				version: 1,
			},
			{
				builtIn: false,
				delivery: "bundled",
				id: "qcut-motion-creator",
				version: 1,
			},
		]);
	});
});
