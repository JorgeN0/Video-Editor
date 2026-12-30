import { platform, PlatformCapability } from "@qcut/platform-core";
import { debugError } from "@/lib/debug/debug-config";
import {
	readLocalStickerFile,
	type LocalStickerFileReader,
} from "./local-sticker-file-reader";
import type {
	LocalBridgeStickerCatalog,
	LocalBridgeStickerReference,
	LocalStickerReference,
	RemoteStickerReference,
	StickerLabReference,
} from "./local-sticker-manifest";
import {
	isLocalBridgeStickerReference,
	parseLocalBridgeStickerCatalog,
} from "./local-sticker-manifest";
import {
	prepareStickerRuntimePackage,
	type PreparedStickerRuntimePackage,
} from "./sticker-runtime-package";

export type {
	LocalBridgeStickerCatalog,
	LocalBridgeStickerReference,
	LocalStickerReference,
	RemoteStickerProvenance,
	RemoteStickerReference,
	StickerLabReference,
} from "./local-sticker-manifest";

export interface LocalStickerReferenceDiscovery {
	catalogs: LocalBridgeStickerCatalog[];
	warningCount: number;
	error?: string;
}

export interface StickerReferenceUsageMetadata {
	referenceOnly: true;
	usage: "internal-reference-only";
	redistribution: "prohibited";
	batchId: string;
	itemId: string;
	checksumSha256: string;
}

export const LOCAL_STICKER_REFERENCE_FILE_CACHE_LIMITS = {
	maxBytes: 16 * 1024 * 1024,
	maxEntries: 24,
} as const;

interface LocalReferenceFileCacheEntry {
	file: File;
	byteSize: number;
}

const localReferenceFileCache = new Map<string, LocalReferenceFileCacheEntry>();
const localReferenceFileLoads = new Map<string, Promise<File>>();
const localReferenceFileReleaseVersions = new Map<string, number>();
let localReferenceFileCacheBytes = 0;
let localReferenceFileCacheGeneration = 0;

function localReferenceFileCacheKey({
	reference,
}: {
	reference: LocalBridgeStickerReference;
}): string {
	return [
		reference.asset.checksumSha256,
		reference.fileName,
		reference.mimeType,
	].join("\0");
}

function readCachedLocalReferenceFile({
	cacheKey,
}: {
	cacheKey: string;
}): File | null {
	const entry = localReferenceFileCache.get(cacheKey);
	if (!entry) return null;
	localReferenceFileCache.delete(cacheKey);
	localReferenceFileCache.set(cacheKey, entry);
	return entry.file;
}

function cacheLocalReferenceFile({
	cacheKey,
	file,
}: {
	cacheKey: string;
	file: File;
}): void {
	if (file.size > LOCAL_STICKER_REFERENCE_FILE_CACHE_LIMITS.maxBytes) return;
	const existing = localReferenceFileCache.get(cacheKey);
	if (existing) {
		localReferenceFileCacheBytes -= existing.byteSize;
		localReferenceFileCache.delete(cacheKey);
	}
	while (
		localReferenceFileCache.size >=
			LOCAL_STICKER_REFERENCE_FILE_CACHE_LIMITS.maxEntries ||
		localReferenceFileCacheBytes + file.size >
			LOCAL_STICKER_REFERENCE_FILE_CACHE_LIMITS.maxBytes
	) {
		const oldestKey = localReferenceFileCache.keys().next().value;
		if (typeof oldestKey !== "string") break;
		const oldest = localReferenceFileCache.get(oldestKey);
		localReferenceFileCache.delete(oldestKey);
		localReferenceFileCacheBytes -= oldest?.byteSize ?? 0;
	}
	localReferenceFileCache.set(cacheKey, { file, byteSize: file.size });
	localReferenceFileCacheBytes += file.size;
}

export function clearLocalStickerReferenceFileCache(): void {
	localReferenceFileCacheGeneration += 1;
	localReferenceFileCache.clear();
	localReferenceFileReleaseVersions.clear();
	localReferenceFileCacheBytes = 0;
}

export function releaseLocalStickerReferenceFile({
	reference,
}: {
	reference: LocalBridgeStickerReference;
}): void {
	const cacheKey = localReferenceFileCacheKey({ reference });
	const cached = localReferenceFileCache.get(cacheKey);
	if (cached) {
		localReferenceFileCache.delete(cacheKey);
		localReferenceFileCacheBytes -= cached.byteSize;
	}
	if (localReferenceFileLoads.has(cacheKey)) {
		const releaseVersion = localReferenceFileReleaseVersions.get(cacheKey) ?? 0;
		localReferenceFileReleaseVersions.set(cacheKey, releaseVersion + 1);
	}
}

export function getLocalStickerReferenceFileCacheStatus(): {
	entryCount: number;
	inFlightCount: number;
	maxBytes: number;
	maxEntries: number;
	totalBytes: number;
} {
	return {
		entryCount: localReferenceFileCache.size,
		inFlightCount: localReferenceFileLoads.size,
		maxBytes: LOCAL_STICKER_REFERENCE_FILE_CACHE_LIMITS.maxBytes,
		maxEntries: LOCAL_STICKER_REFERENCE_FILE_CACHE_LIMITS.maxEntries,
		totalBytes: localReferenceFileCacheBytes,
	};
}

function stickerLabBridge() {
	try {
		const currentPlatform = platform();
		if (
			!currentPlatform.hasCapability(
				PlatformCapability.StickerLabLocalReferences
			)
		) {
			return null;
		}
		return currentPlatform.stickerLab;
	} catch {
		return null;
	}
}

export function supportsLocalStickerReferences(): boolean {
	return stickerLabBridge() !== null;
}

function stickerLabAbortError(): DOMException {
	return new DOMException("The operation was aborted", "AbortError");
}

function abortIfRequested({ signal }: { signal?: AbortSignal }): void {
	if (signal?.aborted) {
		throw stickerLabAbortError();
	}
}

function raceStickerLabReadWithAbort<TResult>({
	read,
	signal,
}: {
	read: Promise<TResult>;
	signal?: AbortSignal;
}): Promise<TResult> {
	if (!signal) return read;
	return new Promise((resolve, reject) => {
		const onAbort = () => {
			signal.removeEventListener("abort", onAbort);
			reject(stickerLabAbortError());
		};
		signal.addEventListener("abort", onAbort, { once: true });
		read.then(
			(result) => {
				signal.removeEventListener("abort", onAbort);
				resolve(result);
			},
			(error: unknown) => {
				signal.removeEventListener("abort", onAbort);
				reject(error);
			}
		);
		if (signal.aborted) onAbort();
	});
}

export async function discoverLocalStickerReferenceCatalogs(): Promise<LocalStickerReferenceDiscovery> {
	const bridge = stickerLabBridge();
	if (!bridge) return { catalogs: [], warningCount: 0 };

	try {
		const discovery = await bridge.discoverLocalReferences({});
		const catalogs: LocalBridgeStickerCatalog[] = [];
		let warningCount = discovery.warnings.length;
		for (const candidate of discovery.catalogs) {
			try {
				const catalog = parseLocalBridgeStickerCatalog({ candidate });
				const hasMismatchedRoot = catalog.categories.some((category) =>
					category.items.some(
						(item) => item.asset.rootPath !== discovery.rootPath
					)
				);
				if (hasMismatchedRoot) {
					warningCount += 1;
					continue;
				}
				catalogs.push(catalog);
			} catch (error) {
				warningCount += 1;
				debugError("[StickerLab] Local reference catalog rejected", error);
			}
		}
		return { catalogs, warningCount };
	} catch (error) {
		debugError("[StickerLab] Local reference discovery failed", error);
		return {
			catalogs: [],
			warningCount: 1,
			error:
				error instanceof Error && error.message.trim()
					? error.message
					: "Unable to discover local Sticker Lab references",
		};
	}
}

export function buildStickerReferenceUsageMetadata({
	reference,
}: {
	reference: StickerLabReference;
}): StickerReferenceUsageMetadata | null {
	if (isLocalBridgeStickerReference(reference)) {
		return {
			referenceOnly: true,
			usage: "internal-reference-only",
			redistribution: "prohibited",
			batchId: reference.asset.batchId,
			itemId: reference.id,
			checksumSha256: reference.asset.checksumSha256,
		};
	}
	return null;
}

function ownedFile({
	bytes,
	fileName,
	mimeType,
}: {
	bytes: Uint8Array;
	fileName: string;
	mimeType: string;
}): File {
	const ownedBytes = new Uint8Array(bytes.byteLength);
	ownedBytes.set(bytes);
	const blob = new Blob([ownedBytes.buffer], { type: mimeType });
	return new File([blob], fileName, { type: mimeType });
}

export async function loadLocalStickerReferenceFile({
	reference,
	readFile = readLocalStickerFile,
}: {
	reference: LocalStickerReference;
	readFile?: LocalStickerFileReader;
}): Promise<File> {
	const bytes = await readFile({ filePath: reference.filePath });
	if (!bytes?.byteLength) {
		throw new Error(`Unable to read local sticker: ${reference.filePath}`);
	}
	return ownedFile({
		bytes,
		fileName: reference.fileName,
		mimeType: reference.mimeType,
	});
}

export async function loadLocalBridgeStickerReferenceFile({
	reference,
	signal,
}: {
	reference: LocalBridgeStickerReference;
	signal?: AbortSignal;
}): Promise<File> {
	abortIfRequested({ signal });
	const cacheKey = localReferenceFileCacheKey({ reference });
	const cached = readCachedLocalReferenceFile({ cacheKey });
	if (cached) return cached;

	let load = localReferenceFileLoads.get(cacheKey);
	if (!load) {
		const cacheGeneration = localReferenceFileCacheGeneration;
		const releaseVersion = localReferenceFileReleaseVersions.get(cacheKey) ?? 0;
		load = (async () => {
			const bridge = stickerLabBridge();
			if (!bridge) {
				throw new Error("Local sticker reference bridge is unavailable");
			}
			const result = await bridge.readLocalReference({
				rootPath: reference.asset.rootPath,
				batchId: reference.asset.batchId,
				stickerId: reference.asset.stickerId,
			});
			if (
				result.batchId !== reference.asset.batchId ||
				result.stickerId !== reference.asset.stickerId ||
				result.checksumSha256 !== reference.asset.checksumSha256 ||
				result.fileName !== reference.fileName ||
				result.mimeType !== reference.mimeType ||
				result.bytes.byteLength !== reference.asset.byteSize
			) {
				throw new Error(
					`Local sticker reference verification failed: ${reference.id}`
				);
			}
			const file = ownedFile({
				bytes: result.bytes,
				fileName: reference.fileName,
				mimeType: reference.mimeType,
			});
			const canCache =
				cacheGeneration === localReferenceFileCacheGeneration &&
				releaseVersion ===
					(localReferenceFileReleaseVersions.get(cacheKey) ?? 0);
			if (canCache) cacheLocalReferenceFile({ cacheKey, file });
			return file;
		})();
		localReferenceFileLoads.set(cacheKey, load);
	}
	let file: File;
	try {
		file = await load;
	} finally {
		if (localReferenceFileLoads.get(cacheKey) === load) {
			localReferenceFileLoads.delete(cacheKey);
		}
	}
	abortIfRequested({ signal });
	return file;
}

async function loadLocalBridgeStickerRuntimeResource({
	reference,
	resource,
	signal,
}: {
	reference: LocalBridgeStickerReference;
	resource: NonNullable<
		LocalBridgeStickerReference["runtimePackage"]
	>["resources"][number];
	signal?: AbortSignal;
}): Promise<File> {
	abortIfRequested({ signal });
	const bridge = stickerLabBridge();
	if (!bridge) {
		throw new Error("Local sticker reference bridge is unavailable");
	}
	const result = await raceStickerLabReadWithAbort({
		read: bridge.readLocalReference({
			rootPath: resource.asset.rootPath,
			batchId: resource.asset.batchId,
			stickerId: resource.asset.stickerId,
			resourceName: resource.asset.resourceName,
		}),
		signal,
	});
	const mismatchedFields = [
		result.batchId === reference.asset.batchId ? null : "batchId",
		result.stickerId === reference.asset.stickerId ? null : "stickerId",
		result.resourceName === resource.resourceName ? null : "resourceName",
		result.checksumSha256 === resource.asset.checksumSha256
			? null
			: "checksumSha256",
		result.fileName === resource.fileName ? null : "fileName",
		result.mimeType === resource.mimeType ? null : "mimeType",
		result.bytes.byteLength === resource.asset.byteSize ? null : "byteSize",
	].filter((field): field is string => field !== null);
	if (mismatchedFields.length > 0) {
		throw new Error(
			`Local sticker runtime resource verification failed: ${reference.id}/${resource.resourceName} (${mismatchedFields.join(", ")})`
		);
	}
	abortIfRequested({ signal });
	return ownedFile({
		bytes: result.bytes,
		fileName: resource.fileName,
		mimeType: resource.mimeType,
	});
}

export async function loadStickerLabReferenceRuntimePackage({
	primaryFile,
	reference,
	signal,
}: {
	primaryFile: File;
	reference: StickerLabReference;
	signal?: AbortSignal;
}): Promise<PreparedStickerRuntimePackage | undefined> {
	if (!isLocalBridgeStickerReference(reference) || !reference.runtimePackage) {
		return;
	}
	const resources = await Promise.all(
		reference.runtimePackage.resources.map(async (resource) => ({
			checksumSha256: resource.asset.checksumSha256,
			file: await loadLocalBridgeStickerRuntimeResource({
				reference,
				resource,
				signal,
			}),
			sourceUrl: resource.resourceName,
		}))
	);
	abortIfRequested({ signal });
	return prepareStickerRuntimePackage({
		descriptor: reference.runtimePackage.descriptor,
		primary: { file: primaryFile, sourceUrl: reference.fileName },
		resources,
	});
}

/**
 * The catalogue's sticker images are rendered from SVG sources that ship with
 * the app, so those sources are what gets loaded.
 */
export async function loadBundledStickerReferenceFile({
	fetchImpl = fetch,
	reference,
	signal,
}: {
	fetchImpl?: typeof fetch;
	reference: RemoteStickerReference;
	signal?: AbortSignal;
}): Promise<File> {
	const publicPath = reference.sourceAsset.path.replace(
		/^apps\/web\/public\//,
		""
	);
	const response = await fetchImpl(`${import.meta.env.BASE_URL}${publicPath}`, {
		signal,
	});
	if (!response.ok) {
		throw new Error(`Bundled sticker request failed (${response.status})`);
	}
	const blob = await response.blob();
	if (blob.size === 0) {
		throw new Error(`Unable to load sticker lab asset: ${publicPath}`);
	}
	return new File(
		[blob],
		reference.fileName.replace(/\.(png|gif)$/i, ".svg"),
		{ type: "image/svg+xml" }
	);
}

export async function loadStickerLabReferenceFile({
	fetchImpl,
	readFile,
	reference,
	signal,
}: {
	fetchImpl?: typeof fetch;
	readFile?: LocalStickerFileReader;
	reference: StickerLabReference;
	signal?: AbortSignal;
}): Promise<File> {
	if (isLocalBridgeStickerReference(reference)) {
		return loadLocalBridgeStickerReferenceFile({ reference, signal });
	}
	if ("filePath" in reference) {
		return loadLocalStickerReferenceFile({ readFile, reference });
	}
	return loadBundledStickerReferenceFile({ fetchImpl, reference, signal });
}
