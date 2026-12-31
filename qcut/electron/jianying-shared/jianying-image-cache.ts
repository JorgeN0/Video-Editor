import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export type JianyingImageMimeType =
	| "image/gif"
	| "image/jpeg"
	| "image/png"
	| "image/webp";

export interface JianyingCachedImage {
	mimeType: JianyingImageMimeType;
	bytes: Buffer;
	fromCache: boolean;
}

export interface JianyingCachedImageSource {
	cacheKey: string;
	produce?: () => Promise<Buffer>;
	sourcePath?: string;
}

const inFlightImages = new Map<string, Promise<JianyingCachedImage>>();

function detectImageMimeType({
	bytes,
}: {
	bytes: Uint8Array;
}): JianyingImageMimeType | undefined {
	if (
		bytes.length >= 8 &&
		bytes[0] === 0x89 &&
		bytes[1] === 0x50 &&
		bytes[2] === 0x4e &&
		bytes[3] === 0x47 &&
		bytes[4] === 0x0d &&
		bytes[5] === 0x0a &&
		bytes[6] === 0x1a &&
		bytes[7] === 0x0a
	) {
		return "image/png";
	}
	if (
		bytes.length >= 3 &&
		bytes[0] === 0xff &&
		bytes[1] === 0xd8 &&
		bytes[2] === 0xff
	) {
		return "image/jpeg";
	}
	if (
		bytes.length >= 6 &&
		(Buffer.from(bytes.subarray(0, 6)).toString("ascii") === "GIF87a" ||
			Buffer.from(bytes.subarray(0, 6)).toString("ascii") === "GIF89a")
	) {
		return "image/gif";
	}
	if (
		bytes.length >= 12 &&
		Buffer.from(bytes.subarray(0, 4)).toString("ascii") === "RIFF" &&
		Buffer.from(bytes.subarray(8, 12)).toString("ascii") === "WEBP"
	) {
		return "image/webp";
	}
}

function assertValidImage({
	bytes,
	label,
	maximumBytes,
}: {
	bytes: Buffer;
	label: string;
	maximumBytes: number;
}) {
	if (bytes.length === 0 || bytes.length > maximumBytes) {
		throw new Error(`Invalid ${label} size`);
	}
	const mimeType = detectImageMimeType({ bytes });
	if (!mimeType) throw new Error(`Unsupported ${label} format`);
	return mimeType;
}

function imageCachePath({
	cacheRoot,
	cacheKey,
}: {
	cacheRoot: string;
	cacheKey: string;
}) {
	if (!cacheKey) throw new Error("JianYing image cache key cannot be empty");
	const fingerprint = createHash("sha256").update(cacheKey).digest("hex");
	return join(cacheRoot, `${fingerprint}.image`);
}

async function readCachedImage({
	filePath,
	label,
	maximumBytes,
}: {
	filePath: string;
	label: string;
	maximumBytes: number;
}): Promise<JianyingCachedImage | undefined> {
	try {
		const bytes = await readFile(filePath);
		return {
			mimeType: assertValidImage({ bytes, label, maximumBytes }),
			bytes,
			fromCache: true,
		};
	} catch {
		return undefined;
	}
}

async function readLocalImage({
	filePath,
	label,
	maximumBytes,
}: {
	filePath: string;
	label: string;
	maximumBytes: number;
}) {
	const fileStats = await stat(filePath);
	if (!fileStats.isFile() || fileStats.size > maximumBytes) {
		throw new Error(`Invalid local ${label} size`);
	}
	return readFile(filePath);
}

async function cacheImage({
	bytes,
	filePath,
}: {
	bytes: Buffer;
	filePath: string;
}) {
	await mkdir(dirname(filePath), { recursive: true });
	const temporaryPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
	await writeFile(temporaryPath, bytes, { flag: "wx" });
	await rename(temporaryPath, filePath);
}

async function loadJianyingCachedImage({
	cachePath,
	label,
	maximumBytes,
	source,
}: {
	cachePath: string;
	label: string;
	maximumBytes: number;
	source: JianyingCachedImageSource;
}) {
	const cached = await readCachedImage({
		filePath: cachePath,
		label,
		maximumBytes,
	});
	if (cached) return cached;
	let sourceError: unknown;
	let bytes: Buffer | undefined;
	// A stale, missing or corrupt local copy must still fall back to the
	// producer, so it is validated here rather than only at the end.
	if (source.sourcePath) {
		try {
			const localBytes = await readLocalImage({
				filePath: source.sourcePath,
				label,
				maximumBytes,
			});
			assertValidImage({ bytes: localBytes, label, maximumBytes });
			bytes = localBytes;
		} catch (error) {
			sourceError = error;
		}
	}
	if (!bytes && source.produce) bytes = await source.produce();
	if (!bytes && sourceError) throw sourceError;
	if (!bytes) throw new Error(`${label} has no available source`);
	const mimeType = assertValidImage({ bytes, label, maximumBytes });
	await cacheImage({ filePath: cachePath, bytes });
	return { mimeType, bytes, fromCache: false } satisfies JianyingCachedImage;
}

export function readJianyingCachedImage({
	cacheRoot,
	label,
	maximumBytes = 2 * 1024 * 1024,
	source,
}: {
	cacheRoot: string;
	label: string;
	maximumBytes?: number;
	source: JianyingCachedImageSource;
}): Promise<JianyingCachedImage> {
	const cachePath = imageCachePath({
		cacheRoot,
		cacheKey: source.cacheKey,
	});
	const pending = inFlightImages.get(cachePath);
	if (pending) return pending;
	const task = loadJianyingCachedImage({
		cachePath,
		label,
		maximumBytes,
		source,
	}).finally(() => {
		inFlightImages.delete(cachePath);
	});
	inFlightImages.set(cachePath, task);
	return task;
}
