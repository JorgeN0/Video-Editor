import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	createLocalBridgeStickerCatalog,
	createLocalBridgeStickerReference,
	createLocalStickerReference,
	createRemoteStickerReference,
} from "./fixtures/local-sticker-catalog";
import {
	buildStickerReferenceUsageMetadata,
	clearLocalStickerReferenceFileCache,
	discoverLocalStickerReferenceCatalogs,
	getLocalStickerReferenceFileCacheStatus,
	loadLocalBridgeStickerReferenceFile,
	loadLocalStickerReferenceFile,
	loadStickerLabReferenceFile,
	loadStickerLabReferenceRuntimePackage,
	LOCAL_STICKER_REFERENCE_FILE_CACHE_LIMITS,
	releaseLocalStickerReferenceFile,
	supportsLocalStickerReferences,
} from "../local-sticker-reference";

const platformMocks = vi.hoisted(() => ({
	discoverLocalReferences: vi.fn(),
	hasCapability: vi.fn(),
	readLocalReference: vi.fn(),
}));

vi.mock("@qcut/platform-core", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@qcut/platform-core")>();
	return {
		...actual,
		platform: () => ({
			hasCapability: platformMocks.hasCapability,
			stickerLab: {
				discoverLocalReferences: platformMocks.discoverLocalReferences,
				readLocalReference: platformMocks.readLocalReference,
			},
		}),
	};
});

function createLocalRuntimeReference() {
	const reference = createLocalBridgeStickerReference();
	reference.fileName = "sequence-preview.png";
	reference.mimeType = "image/png";
	reference.sourceKind = "png-sequence";
	reference.runtimePackage = {
		descriptor: {
			kind: "png-sequence",
			cycleDurationSeconds: 1,
			frames: [
				{ source: "$primary", startSeconds: 0, durationSeconds: 0.25 },
				{ source: "blue.png", startSeconds: 0.25, durationSeconds: 0.75 },
			],
			repeat: { kind: "infinite" },
			completion: "freeze-last",
		},
		resources: [
			{
				resourceName: "blue.png",
				fileName: "blue.png",
				mimeType: "image/png",
				asset: {
					kind: "local-reference-runtime-resource",
					rootPath: reference.asset.rootPath,
					batchId: reference.asset.batchId,
					stickerId: reference.asset.stickerId,
					resourceName: "blue.png",
					byteSize: 4,
					checksumSha256: "b".repeat(64),
				},
			},
		],
	};
	return reference;
}

describe("local sticker reference files", () => {
	beforeEach(() => {
		platformMocks.discoverLocalReferences.mockReset();
		platformMocks.hasCapability.mockReset();
		platformMocks.hasCapability.mockReturnValue(true);
		platformMocks.readLocalReference.mockReset();
		clearLocalStickerReferenceFileCache();
	});

	it("returns no references silently when local references are unsupported", async () => {
		platformMocks.hasCapability.mockReturnValue(false);
		expect(supportsLocalStickerReferences()).toBe(false);

		await expect(discoverLocalStickerReferenceCatalogs()).resolves.toEqual({
			catalogs: [],
			warningCount: 0,
		});
		expect(platformMocks.discoverLocalReferences).not.toHaveBeenCalled();
	});

	it("reports local reference support for desktop", () => {
		expect(supportsLocalStickerReferences()).toBe(true);
	});

	it("preserves discovery failures so callers can report them", async () => {
		platformMocks.discoverLocalReferences.mockRejectedValue(
			new Error("Configured Sticker Lab root is unavailable")
		);

		await expect(discoverLocalStickerReferenceCatalogs()).resolves.toEqual({
			catalogs: [],
			warningCount: 1,
			error: "Configured Sticker Lab root is unavailable",
		});
	});

	it("provides a nonempty discovery error when the bridge rejects without a message", async () => {
		platformMocks.discoverLocalReferences.mockRejectedValue(new Error(""));

		await expect(discoverLocalStickerReferenceCatalogs()).resolves.toEqual({
			catalogs: [],
			warningCount: 1,
			error: "Unable to discover local Sticker Lab references",
		});
	});

	it("discovers and reads a verified repository-external reference", async () => {
		const catalog = createLocalBridgeStickerCatalog();
		const reference = createLocalBridgeStickerReference();
		platformMocks.discoverLocalReferences.mockResolvedValue({
			rootPath: reference.asset.rootPath,
			catalogs: [catalog],
			warnings: [{ message: "one ignored batch" }],
			summary: {
				batchCount: 1,
				categoryCount: 1,
				itemCount: 1,
				totalBytes: 4,
			},
		});
		platformMocks.readLocalReference.mockResolvedValue({
			bytes: new Uint8Array([1, 2, 3, 4]),
			fileName: reference.fileName,
			mimeType: reference.mimeType,
			batchId: reference.asset.batchId,
			stickerId: reference.asset.stickerId,
			checksumSha256: reference.asset.checksumSha256,
		});

		await expect(discoverLocalStickerReferenceCatalogs()).resolves.toEqual({
			catalogs: [catalog],
			warningCount: 1,
		});
		const file = await loadStickerLabReferenceFile({ reference });
		expect(file.name).toBe(reference.fileName);
		expect([...new Uint8Array(await file.arrayBuffer())]).toEqual([1, 2, 3, 4]);
		expect(platformMocks.readLocalReference).toHaveBeenCalledWith({
			rootPath: reference.asset.rootPath,
			batchId: reference.asset.batchId,
			stickerId: reference.asset.stickerId,
		});
		await expect(loadStickerLabReferenceFile({ reference })).resolves.toBe(
			file
		);
		expect(platformMocks.readLocalReference).toHaveBeenCalledTimes(1);
		expect(buildStickerReferenceUsageMetadata({ reference })).toEqual({
			referenceOnly: true,
			usage: "internal-reference-only",
			redistribution: "prohibited",
			batchId: reference.asset.batchId,
			itemId: reference.id,
			checksumSha256: reference.asset.checksumSha256,
		});
	});

	it("deduplicates concurrent reads of the same verified local reference", async () => {
		const reference = createLocalBridgeStickerReference();
		platformMocks.readLocalReference.mockResolvedValue({
			bytes: new Uint8Array([1, 2, 3, 4]),
			fileName: reference.fileName,
			mimeType: reference.mimeType,
			batchId: reference.asset.batchId,
			stickerId: reference.asset.stickerId,
			checksumSha256: reference.asset.checksumSha256,
		});

		const [left, right] = await Promise.all([
			loadStickerLabReferenceFile({ reference }),
			loadStickerLabReferenceFile({ reference }),
		]);

		expect(left).toBe(right);
		expect(platformMocks.readLocalReference).toHaveBeenCalledTimes(1);
	});

	it("loads and prepares local runtime package resources through the bridge", async () => {
		const reference = createLocalRuntimeReference();
		platformMocks.readLocalReference.mockResolvedValue({
			bytes: new Uint8Array([5, 6, 7, 8]),
			fileName: "blue.png",
			mimeType: "image/png",
			batchId: reference.asset.batchId,
			stickerId: reference.asset.stickerId,
			resourceName: "blue.png",
			checksumSha256: "b".repeat(64),
		});
		const primaryFile = new File([new Uint8Array([1])], reference.fileName, {
			type: reference.mimeType,
		});

		const runtimePackage = await loadStickerLabReferenceRuntimePackage({
			primaryFile,
			reference,
		});

		expect(platformMocks.readLocalReference).toHaveBeenCalledWith({
			rootPath: reference.asset.rootPath,
			batchId: reference.asset.batchId,
			stickerId: reference.asset.stickerId,
			resourceName: "blue.png",
		});
		expect(runtimePackage).toMatchObject({
			primaryMediaType: "image",
			descriptor: {
				kind: "png-sequence",
				frames: [{ source: "$primary" }, { source: "$resource:asset_0001" }],
			},
			resources: [
				{
					checksumSha256: "b".repeat(64),
					mediaType: "image",
					resourceName: "asset_0001",
					sourceUrl: "blue.png",
				},
			],
		});
		expect(runtimePackage?.resources[0]?.file.name).toBe("blue.png");
	});

	it("aborts while a runtime resource bridge read is pending", async () => {
		const reference = createLocalRuntimeReference();
		const readResult = {
			bytes: new Uint8Array([5, 6, 7, 8]),
			fileName: "blue.png",
			mimeType: "image/png",
			batchId: reference.asset.batchId,
			stickerId: reference.asset.stickerId,
			resourceName: "blue.png",
			checksumSha256: "b".repeat(64),
		};
		let resolveRead!: ({ result }: { result: typeof readResult }) => void;
		platformMocks.readLocalReference.mockImplementation(
			() =>
				new Promise((resolve) => {
					resolveRead = ({ result }) => resolve(result);
				})
		);
		const abortController = new AbortController();
		const pending = loadStickerLabReferenceRuntimePackage({
			primaryFile: new File([new Uint8Array([1])], reference.fileName, {
				type: reference.mimeType,
			}),
			reference,
			signal: abortController.signal,
		});
		await vi.waitFor(() => {
			expect(platformMocks.readLocalReference).toHaveBeenCalledTimes(1);
		});

		abortController.abort();
		await expect(pending).rejects.toMatchObject({ name: "AbortError" });
		resolveRead({ result: readResult });
		await Promise.resolve();
	});

	it("releases a cached local File and reads it again on demand", async () => {
		const reference = createLocalBridgeStickerReference();
		platformMocks.readLocalReference.mockResolvedValue({
			bytes: new Uint8Array([1, 2, 3, 4]),
			fileName: reference.fileName,
			mimeType: reference.mimeType,
			batchId: reference.asset.batchId,
			stickerId: reference.asset.stickerId,
			checksumSha256: reference.asset.checksumSha256,
		});

		await loadLocalBridgeStickerReferenceFile({ reference });
		expect(getLocalStickerReferenceFileCacheStatus()).toMatchObject({
			entryCount: 1,
			totalBytes: 4,
		});

		releaseLocalStickerReferenceFile({ reference });
		expect(getLocalStickerReferenceFileCacheStatus()).toMatchObject({
			entryCount: 0,
			totalBytes: 0,
		});

		await loadLocalBridgeStickerReferenceFile({ reference });
		expect(platformMocks.readLocalReference).toHaveBeenCalledTimes(2);
	});

	it("does not let an in-flight read repopulate a cleared cache", async () => {
		const reference = createLocalBridgeStickerReference();
		let resolveRead!: (result: {
			batchId: string;
			bytes: Uint8Array;
			checksumSha256: string;
			fileName: string;
			mimeType: string;
			stickerId: string;
		}) => void;
		platformMocks.readLocalReference.mockImplementation(
			() =>
				new Promise((resolve) => {
					resolveRead = resolve;
				})
		);
		const pending = loadLocalBridgeStickerReferenceFile({ reference });
		expect(getLocalStickerReferenceFileCacheStatus().inFlightCount).toBe(1);

		clearLocalStickerReferenceFileCache();
		resolveRead({
			bytes: new Uint8Array([1, 2, 3, 4]),
			fileName: reference.fileName,
			mimeType: reference.mimeType,
			batchId: reference.asset.batchId,
			stickerId: reference.asset.stickerId,
			checksumSha256: reference.asset.checksumSha256,
		});
		await pending;

		expect(getLocalStickerReferenceFileCacheStatus()).toMatchObject({
			entryCount: 0,
			inFlightCount: 0,
			totalBytes: 0,
		});
	});

	it("evicts the oldest local Files at the explicit entry cap", async () => {
		const references = Array.from(
			{ length: LOCAL_STICKER_REFERENCE_FILE_CACHE_LIMITS.maxEntries + 1 },
			(_, index) =>
				createLocalBridgeStickerReference({
					checksumSha256: index.toString(16).padStart(64, "0"),
					id: `cache-${index}`,
				})
		);
		platformMocks.readLocalReference.mockImplementation(
			async ({ stickerId }: { stickerId: string }) => {
				const reference = references.find(
					(candidate) => candidate.asset.stickerId === stickerId
				);
				if (!reference) throw new Error(`Unknown reference: ${stickerId}`);
				return {
					bytes: new Uint8Array([1, 2, 3, 4]),
					fileName: reference.fileName,
					mimeType: reference.mimeType,
					batchId: reference.asset.batchId,
					stickerId: reference.asset.stickerId,
					checksumSha256: reference.asset.checksumSha256,
				};
			}
		);

		await Promise.all(
			references.map((reference) =>
				loadLocalBridgeStickerReferenceFile({ reference })
			)
		);
		expect(getLocalStickerReferenceFileCacheStatus()).toMatchObject({
			entryCount: LOCAL_STICKER_REFERENCE_FILE_CACHE_LIMITS.maxEntries,
			maxEntries: LOCAL_STICKER_REFERENCE_FILE_CACHE_LIMITS.maxEntries,
			totalBytes: LOCAL_STICKER_REFERENCE_FILE_CACHE_LIMITS.maxEntries * 4,
		});

		const firstReference = references[0];
		if (!firstReference) throw new Error("Expected a cache fixture");
		await loadLocalBridgeStickerReferenceFile({ reference: firstReference });
		expect(platformMocks.readLocalReference).toHaveBeenCalledTimes(
			LOCAL_STICKER_REFERENCE_FILE_CACHE_LIMITS.maxEntries + 2
		);
	});
	it("loads an owned image file through the injected desktop reader", async () => {
		const reference = createLocalStickerReference({ id: "curved-arrow" });
		const bytes = new Uint8Array([137, 80, 78, 71]);
		const readFile = vi.fn(async () => bytes);

		const file = await loadLocalStickerReferenceFile({
			reference,
			readFile,
		});

		expect(readFile).toHaveBeenCalledWith({ filePath: reference.filePath });
		expect(file.name).toBe("curved-arrow.png");
		expect(file.type).toBe("image/png");
		expect([...new Uint8Array(await file.arrayBuffer())]).toEqual([
			137, 80, 78, 71,
		]);
		bytes.fill(0);
		expect([...new Uint8Array(await file.arrayBuffer())]).toEqual([
			137, 80, 78, 71,
		]);
	});

	it("rejects a missing local file", async () => {
		const reference = createLocalStickerReference({ id: "missing" });

		await expect(
			loadLocalStickerReferenceFile({
				reference,
				readFile: async () => null,
			})
		).rejects.toThrow("Unable to read local sticker");
	});

	it("dispatches local and bundled references to their matching loader", async () => {
		const local = createLocalStickerReference({ id: "local-arrow" });
		const localFile = await loadStickerLabReferenceFile({
			reference: local,
			readFile: async () => new Uint8Array([1, 2]),
		});
		expect(localFile.name).toBe("local-arrow.png");

		const bundled = createRemoteStickerReference({ id: "bundled-arrow" });
		const abortController = new AbortController();
		const fetchImpl = vi.fn<typeof fetch>(async () => new Response("<svg/>"));
		const bundledFile = await loadStickerLabReferenceFile({
			fetchImpl,
			reference: bundled,
			signal: abortController.signal,
		});

		expect(bundledFile.name).toBe("bundled-arrow.svg");
		expect(bundledFile.type).toBe("image/svg+xml");
		expect(fetchImpl).toHaveBeenCalledWith(
			`${import.meta.env.BASE_URL}stickers/qcut-original/capybara/bundled-arrow.svg`,
			{ signal: abortController.signal }
		);
	});

	it.each([
		[new Response("nope", { status: 404 }), "request failed (404)"],
		[new Response(""), "Unable to load sticker lab asset"],
	])("rejects a missing or empty bundled sticker", async (response, message) => {
		await expect(
			loadStickerLabReferenceFile({
				fetchImpl: async () => response,
				reference: createRemoteStickerReference({ id: "missing" }),
			})
		).rejects.toThrow(message);
	});
});
