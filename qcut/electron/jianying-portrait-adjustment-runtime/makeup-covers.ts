import { readJianyingCachedImage } from "../jianying-shared/jianying-image-cache.js";
import type { JianyingPortraitMakeupCardDefinition } from "./makeup-catalog.js";

async function readCover({
	card,
	cacheRoot,
}: {
	card: JianyingPortraitMakeupCardDefinition;
	cacheRoot: string;
}) {
	try {
		const image = await readJianyingCachedImage({
			cacheRoot,
			label: "JianYing makeup cover",
			maximumBytes: 768 * 1024,
			source: {
				cacheKey: `makeup-cover-v1:${card.resourceId}/${card.version}`,
			},
		});
		return `data:${image.mimeType};base64,${image.bytes.toString("base64")}`;
	} catch {
		return undefined;
	}
}

export async function resolveJianyingPortraitMakeupCovers({
	cards,
	cacheRoot,
}: {
	cards: readonly JianyingPortraitMakeupCardDefinition[];
	cacheRoot: string;
}): Promise<Map<string, string>> {
	const covers = await Promise.all(
		cards.map(async (card) => {
			const dataUrl = await readCover({ card, cacheRoot });
			return dataUrl ? ([card.id, dataUrl] as const) : undefined;
		})
	);
	return new Map(covers.filter((cover) => cover !== undefined));
}
