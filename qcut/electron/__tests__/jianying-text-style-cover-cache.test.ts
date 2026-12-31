// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { readJianyingCachedImage } from "../jianying-shared/jianying-image-cache.js";
import { readJianyingTextStyleCoverImage } from "../jianying-text/jianying-text-style-cover-cache.js";

const PNG_BYTES = Buffer.from(
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
	"base64"
);
const temporaryRoots: string[] = [];

async function createCacheRoot() {
	const root = await mkdtemp(join(tmpdir(), "qcut-text-cover-cache-"));
	temporaryRoots.push(root);
	return root;
}

afterEach(async () => {
	await Promise.all(
		temporaryRoots
			.splice(0)
			.map((root) => rm(root, { recursive: true, force: true }))
	);
});

describe("Jianying text style cover cache", () => {
	it("reads a previously cached cover", async () => {
		const cacheRoot = await createCacheRoot();
		const styleId = `7212166583127379258/${"a".repeat(32)}`;
		await readJianyingCachedImage({
			cacheRoot,
			label: "cover",
			source: {
				cacheKey: `v3:${styleId}`,
				produce: async () => PNG_BYTES,
			},
		});

		expect(
			await readJianyingTextStyleCoverImage({ cacheRoot, styleId })
		).toMatchObject({ mimeType: "image/png", fromCache: true });
	});

	it("reports a cover that is not cached", async () => {
		await expect(
			readJianyingTextStyleCoverImage({
				cacheRoot: await createCacheRoot(),
				styleId: `7212166583127379258/${"b".repeat(32)}`,
			})
		).rejects.toThrow("has no available source");
	});
});
