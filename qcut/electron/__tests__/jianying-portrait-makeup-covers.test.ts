// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { JIANYING_PORTRAIT_MAKEUP_CARDS } from "../jianying-portrait-adjustment-runtime/makeup-catalog.js";
import { resolveJianyingPortraitMakeupCovers } from "../jianying-portrait-adjustment-runtime/makeup-covers.js";
import { readJianyingCachedImage } from "../jianying-shared/jianying-image-cache.js";

const card = JIANYING_PORTRAIT_MAKEUP_CARDS[2];
const png = Buffer.from(
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/WQAAAAASUVORK5CYII=",
	"base64"
);

describe("portrait makeup catalog covers", () => {
	let cacheRoot: string;
	beforeEach(async () => {
		cacheRoot = await mkdtemp(path.join(os.tmpdir(), "qcut-makeup-cover-"));
	});
	afterEach(async () => {
		await rm(cacheRoot, { recursive: true, force: true });
	});
	it("returns a previously cached cover by exact resource version", async () => {
		await readJianyingCachedImage({
			cacheRoot,
			label: "cover",
			source: {
				cacheKey: `makeup-cover-v1:${card.resourceId}/${card.version}`,
				produce: async () => png,
			},
		});
		const covers = await resolveJianyingPortraitMakeupCovers({
			cards: [card],
			cacheRoot,
		});
		expect(covers.get(card.id)).toBe(
			`data:image/png;base64,${png.toString("base64")}`
		);
	});
	it("degrades to no thumbnail when nothing is cached", async () => {
		expect(
			await resolveJianyingPortraitMakeupCovers({ cards: [card], cacheRoot })
		).toEqual(new Map());
	});
});
