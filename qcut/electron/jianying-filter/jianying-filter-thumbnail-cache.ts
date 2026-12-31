import {
	readJianyingCachedImage,
	type JianyingImageMimeType,
} from "../jianying-shared/jianying-image-cache.js";

export interface JianyingFilterThumbnailSource {
	resourceId: string;
	version?: string;
	sourcePath?: string;
	sourceUrl?: string;
}

export interface JianyingFilterThumbnail {
	mimeType: Exclude<JianyingImageMimeType, "image/gif">;
	bytes: Buffer;
	fromCache: boolean;
}

export async function readJianyingFilterThumbnail({
	source,
	cacheRoot,
}: {
	source: JianyingFilterThumbnailSource;
	cacheRoot: string;
}): Promise<JianyingFilterThumbnail> {
	const image = await readJianyingCachedImage({
		cacheRoot,
		label: "JianYing filter thumbnail",
		source: {
			cacheKey: [
				source.resourceId,
				source.version ?? "",
				source.sourcePath ?? "",
				source.sourceUrl ?? "",
			].join("\0"),
			...(source.sourcePath ? { sourcePath: source.sourcePath } : {}),
		},
	});
	const { mimeType } = image;
	if (mimeType === "image/gif") {
		throw new Error("Unsupported JianYing filter thumbnail format");
	}
	return { ...image, mimeType };
}
