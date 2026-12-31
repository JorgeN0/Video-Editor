import {
	readJianyingCachedImage,
	type JianyingCachedImage,
} from "../jianying-shared/jianying-image-cache.js";

const TEXT_STYLE_COVER_CACHE_VERSION = 3;

export function readJianyingTextStyleCoverImage({
	cacheRoot,
	styleId,
}: {
	cacheRoot: string;
	styleId: string;
}): Promise<JianyingCachedImage> {
	return readJianyingCachedImage({
		cacheRoot,
		label: "JianYing styled text cover",
		source: { cacheKey: `v${TEXT_STYLE_COVER_CACHE_VERSION}:${styleId}` },
	});
}
