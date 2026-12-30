import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	createLocalStickerCatalog,
	createLocalBridgeStickerCatalog,
	createRemoteStickerCatalog,
} from "@/lib/stickers/__tests__/fixtures/local-sticker-catalog";
import type { LocalStickerLabSource } from "@/lib/stickers/local-sticker-lab-config";
import { useLocalStickerCatalog } from "../hooks/use-local-sticker-catalog";

const catalogMocks = vi.hoisted(() => ({
	getSource: vi.fn<() => LocalStickerLabSource | null>(),
	loadManifest: vi.fn(),
	discoverLocal: vi.fn(),
	loadRemoteManifest: vi.fn(),
	supportsLocal: vi.fn(),
}));

vi.mock("@/lib/stickers/local-sticker-lab-config", async (importOriginal) => {
	const actual =
		await importOriginal<
			typeof import("@/lib/stickers/local-sticker-lab-config")
		>();
	return {
		...actual,
		getLocalStickerLabSource: catalogMocks.getSource,
	};
});

vi.mock("@/lib/stickers/local-sticker-manifest", async (importOriginal) => {
	const actual =
		await importOriginal<
			typeof import("@/lib/stickers/local-sticker-manifest")
		>();
	return {
		...actual,
		loadLocalStickerManifest: catalogMocks.loadManifest,
		loadRemoteStickerManifest: catalogMocks.loadRemoteManifest,
	};
});

vi.mock("@/lib/stickers/local-sticker-reference", async (importOriginal) => {
	const actual =
		await importOriginal<
			typeof import("@/lib/stickers/local-sticker-reference")
		>();
	return {
		...actual,
		discoverLocalStickerReferenceCatalogs: catalogMocks.discoverLocal,
		supportsLocalStickerReferences: catalogMocks.supportsLocal,
	};
});

describe("useLocalStickerCatalog", () => {
	beforeEach(() => {
		catalogMocks.getSource.mockReset();
		catalogMocks.loadManifest.mockReset();
		catalogMocks.discoverLocal.mockReset();
		catalogMocks.discoverLocal.mockResolvedValue({
			catalogs: [],
			warningCount: 0,
		});
		catalogMocks.loadRemoteManifest.mockReset();
		catalogMocks.supportsLocal.mockReset();
		catalogMocks.supportsLocal.mockReturnValue(false);
	});

	it("stays unavailable without a configured source or local references", async () => {
		catalogMocks.getSource.mockReturnValue(null);

		const { result } = renderHook(() => useLocalStickerCatalog());

		await waitFor(() => expect(catalogMocks.discoverLocal).toHaveBeenCalled());
		expect(result.current).toEqual({
			catalog: null,
			error: null,
			isAvailable: false,
			isLoading: false,
			localReferenceWarningCount: 0,
			localReferenceError: null,
			privateCatalogs: [],
		});
		expect(catalogMocks.loadManifest).not.toHaveBeenCalled();
	});

	it("shows a configured local root failure without a manifest feature flag", async () => {
		catalogMocks.getSource.mockReturnValue(null);
		catalogMocks.supportsLocal.mockReturnValue(true);
		catalogMocks.discoverLocal.mockResolvedValue({
			catalogs: [],
			warningCount: 1,
			error: "Configured Sticker Lab root is unavailable",
		});

		const { result } = renderHook(() => useLocalStickerCatalog());

		await waitFor(() =>
			expect(result.current.localReferenceError).toBe(
				"Configured Sticker Lab root is unavailable"
			)
		);
		expect(result.current).toMatchObject({
			isAvailable: true,
			isLoading: false,
			localReferenceWarningCount: 1,
			privateCatalogs: [],
		});
	});

	it("retains the local error after a slower public manifest loads", async () => {
		const resolvers = new Map<
			string,
			(value: ReturnType<typeof createLocalStickerCatalog>) => void
		>();
		catalogMocks.getSource.mockReturnValue({
			kind: "manifest",
			manifestPath: "/tmp/public-sticker-manifest.json",
		});
		catalogMocks.loadManifest.mockReturnValue(
			new Promise((resolve) => resolvers.set("public", resolve))
		);
		catalogMocks.discoverLocal.mockResolvedValue({
			catalogs: [],
			warningCount: 1,
			error: "External Sticker Lab volume is offline",
		});

		const { result } = renderHook(() => useLocalStickerCatalog());
		await waitFor(() =>
			expect(result.current.localReferenceError).toBe(
				"External Sticker Lab volume is offline"
			)
		);
		const publicCatalog = createLocalStickerCatalog();
		await act(async () => {
			resolvers.get("public")?.(publicCatalog);
			await Promise.resolve();
		});

		expect(result.current.catalog).toEqual(publicCatalog);
		expect(result.current.error).toBeNull();
		expect(result.current.localReferenceError).toBe(
			"External Sticker Lab volume is offline"
		);
		expect(result.current.privateCatalogs).toEqual([]);
	});

	it("shows local desktop references even when the feature flag is off", async () => {
		const localCatalogs = Array.from({ length: 18 }, (_, index) =>
			createLocalBridgeStickerCatalog({
				batchId: `jianying-batch-${index + 1}`,
				id: `local-reference-${index + 1}`,
			})
		);
		catalogMocks.getSource.mockReturnValue(null);
		catalogMocks.supportsLocal.mockReturnValue(true);
		catalogMocks.discoverLocal.mockResolvedValue({
			catalogs: localCatalogs,
			warningCount: 0,
		});

		const { result } = renderHook(() => useLocalStickerCatalog());

		await waitFor(() =>
			expect(result.current.privateCatalogs).toHaveLength(18)
		);
		expect(result.current).toMatchObject({
			catalog: null,
			error: null,
			isAvailable: true,
			isLoading: false,
			localReferenceWarningCount: 0,
			localReferenceError: null,
		});
		expect(catalogMocks.loadManifest).not.toHaveBeenCalled();
		expect(catalogMocks.loadRemoteManifest).not.toHaveBeenCalled();
	});

	it("keeps the desktop lab visible when its local directory is empty", async () => {
		catalogMocks.getSource.mockReturnValue(null);
		catalogMocks.supportsLocal.mockReturnValue(true);

		const { result } = renderHook(() => useLocalStickerCatalog());

		expect(result.current).toMatchObject({
			isAvailable: true,
			isLoading: true,
		});
		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current).toEqual({
			catalog: null,
			error: null,
			isAvailable: true,
			isLoading: false,
			localReferenceWarningCount: 0,
			localReferenceError: null,
			privateCatalogs: [],
		});
		expect(catalogMocks.loadRemoteManifest).not.toHaveBeenCalled();
	});

	it("loads a configured v1 manifest asynchronously", async () => {
		const catalog = createLocalStickerCatalog();
		catalogMocks.getSource.mockReturnValue({
			kind: "manifest",
			manifestPath: "/tmp/sticker-manifest.json",
		});
		catalogMocks.loadManifest.mockResolvedValue(catalog);

		const { result } = renderHook(() => useLocalStickerCatalog());

		expect(result.current).toMatchObject({
			catalog: null,
			isAvailable: true,
			isLoading: true,
		});
		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current.catalog).toEqual(catalog);
		expect(catalogMocks.loadManifest).toHaveBeenCalledWith({
			manifestPath: "/tmp/sticker-manifest.json",
		});
	});

	it("fetches a configured remote v2 manifest", async () => {
		const catalog = createRemoteStickerCatalog();
		catalogMocks.getSource.mockReturnValue({
			kind: "remote-manifest",
			manifestUrl: "/sticker-lab/catalog.json",
		});
		catalogMocks.loadRemoteManifest.mockResolvedValue(catalog);

		const { result } = renderHook(() => useLocalStickerCatalog());

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current.catalog).toEqual(catalog);
		expect(catalogMocks.loadRemoteManifest).toHaveBeenCalledWith({
			manifestUrl: "/sticker-lab/catalog.json",
			signal: expect.any(AbortSignal),
		});
		expect(catalogMocks.loadManifest).not.toHaveBeenCalled();
	});

	it("aborts a remote manifest request when the panel unmounts", () => {
		catalogMocks.getSource.mockReturnValue({
			kind: "remote-manifest",
			manifestUrl: "/sticker-lab/catalog.json",
		});
		catalogMocks.loadRemoteManifest.mockReturnValue(new Promise(() => {}));

		const { unmount } = renderHook(() => useLocalStickerCatalog());
		const signal = catalogMocks.loadRemoteManifest.mock.calls[0]?.[0]
			.signal as AbortSignal;

		unmount();
		expect(signal.aborted).toBe(true);
	});

	it("keeps the lab visible when its manifest is invalid", async () => {
		catalogMocks.getSource.mockReturnValue({
			kind: "manifest",
			manifestPath: "/tmp/broken.json",
		});
		catalogMocks.loadManifest.mockRejectedValue(
			new Error("Invalid local sticker manifest")
		);

		const { result } = renderHook(() => useLocalStickerCatalog());

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current).toEqual({
			catalog: null,
			error: "Invalid local sticker manifest",
			isAvailable: true,
			isLoading: false,
			localReferenceWarningCount: 0,
			localReferenceError: null,
			privateCatalogs: [],
		});
	});

	it("publishes local reference batches and their warning count", async () => {
		const localReferenceCatalog = createLocalBridgeStickerCatalog();
		catalogMocks.getSource.mockReturnValue({
			kind: "manifest",
			manifestPath: "/tmp/sticker-manifest.json",
		});
		catalogMocks.loadManifest.mockResolvedValue(createLocalStickerCatalog());
		catalogMocks.discoverLocal.mockResolvedValue({
			catalogs: [localReferenceCatalog],
			warningCount: 2,
		});

		const { result } = renderHook(() => useLocalStickerCatalog());

		await waitFor(() =>
			expect(result.current.privateCatalogs).toEqual([localReferenceCatalog])
		);
		expect(result.current.localReferenceWarningCount).toBe(2);
	});

	it("hydrates the legacy single-file source without reading a manifest", async () => {
		catalogMocks.getSource.mockReturnValue({
			kind: "legacy",
			filePath: "/tmp/arrow.png",
		});

		const { result } = renderHook(() => useLocalStickerCatalog());

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current.catalog?.categories[0]?.items).toHaveLength(1);
		const reference = result.current.catalog?.categories[0]?.items[0];
		expect(
			reference && "filePath" in reference ? reference.filePath : null
		).toBe("/tmp/arrow.png");
		expect(catalogMocks.loadManifest).not.toHaveBeenCalled();
		expect(catalogMocks.loadRemoteManifest).not.toHaveBeenCalled();
	});
});
