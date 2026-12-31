// @vitest-environment node
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { readJianyingFilterThumbnail } from "../jianying-filter/jianying-filter-thumbnail-cache.js";

const PNG_BYTES = Buffer.from(
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
	"base64"
);

const temporaryRoots: string[] = [];

async function createCacheRoot() {
	const root = await mkdtemp(join(tmpdir(), "qcut-filter-thumbnail-"));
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

describe("Jianying filter thumbnail cache", () => {
	it("reads a local thumbnail once and reuses the cache", async () => {
		const cacheRoot = await createCacheRoot();
		const sourcePath = join(cacheRoot, "installed-thumbnail.png");
		await writeFile(sourcePath, PNG_BYTES);
		const source = { resourceId: "filter-1", sourcePath };

		const first = await readJianyingFilterThumbnail({ source, cacheRoot });
		const second = await readJianyingFilterThumbnail({ source, cacheRoot });

		expect(first).toMatchObject({ mimeType: "image/png", fromCache: false });
		expect(second).toMatchObject({ mimeType: "image/png", fromCache: true });
		expect(await readdir(cacheRoot)).toHaveLength(2);
	});

	it("does not download a thumbnail that is missing locally", async () => {
		await expect(
			readJianyingFilterThumbnail({
				source: {
					resourceId: "filter-1",
					sourceUrl: "https://p3-heycan-jy-sign.byteimg.com/filter.png",
				},
				cacheRoot: await createCacheRoot(),
			})
		).rejects.toThrow("has no available source");
	});

	it("rejects bytes that are not a supported image", async () => {
		const cacheRoot = await createCacheRoot();
		const sourcePath = join(cacheRoot, "stale-thumbnail.png");
		await writeFile(sourcePath, "not an image");

		await expect(
			readJianyingFilterThumbnail({
				source: { resourceId: "filter-1", sourcePath },
				cacheRoot,
			})
		).rejects.toThrow("Unsupported JianYing filter thumbnail format");
	});
});
