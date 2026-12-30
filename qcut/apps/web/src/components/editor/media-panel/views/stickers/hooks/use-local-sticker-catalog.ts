import { useEffect, useMemo, useState } from "react";
import { debugError } from "@/lib/debug/debug-config";
import { getLocalStickerLabSource } from "@/lib/stickers/local-sticker-lab-config";
import { buildLegacyLocalStickerCatalog } from "@/lib/stickers/local-sticker-legacy-catalog";
import {
	loadLocalStickerManifest,
	loadRemoteStickerManifest,
	type StickerReferenceCatalog,
	type StickerLabCatalog,
} from "@/lib/stickers/local-sticker-manifest";
import {
	discoverLocalStickerReferenceCatalogs,
	supportsLocalStickerReferences,
} from "@/lib/stickers/local-sticker-reference";

export interface LocalStickerCatalogState {
	catalog: StickerLabCatalog | null;
	error: string | null;
	isAvailable: boolean;
	isLoading: boolean;
	/** Reference catalogues discovered on this computer. */
	privateCatalogs: StickerReferenceCatalog[];
	/** Invalid or unreadable local batches, reported without exposing file paths. */
	localReferenceWarningCount: number;
	localReferenceError: string | null;
}

function initialCatalogState({
	hasSource,
	hasLocalReferenceSupport,
}: {
	hasSource: boolean;
	hasLocalReferenceSupport: boolean;
}): LocalStickerCatalogState {
	const isAvailable = hasSource || hasLocalReferenceSupport;
	return {
		catalog: null,
		error: null,
		isAvailable,
		isLoading: isAvailable,
		localReferenceWarningCount: 0,
		localReferenceError: null,
		privateCatalogs: [],
	};
}

export function useLocalStickerCatalog(): LocalStickerCatalogState {
	const source = useMemo(() => getLocalStickerLabSource(), []);
	const hasLocalReferenceSupport = useMemo(
		() => supportsLocalStickerReferences(),
		[]
	);
	const [state, setState] = useState<LocalStickerCatalogState>(() =>
		initialCatalogState({
			hasLocalReferenceSupport,
			hasSource: source !== null,
		})
	);

	useEffect(() => {
		if (!source) return;
		if (source.kind === "legacy") {
			setState((previous) => ({
				...previous,
				catalog: buildLegacyLocalStickerCatalog({
					filePath: source.filePath,
				}),
				error: null,
				isAvailable: true,
				isLoading: false,
			}));
			return;
		}

		let disposed = false;
		const abortController = new AbortController();
		const loadCatalog = async () => {
			try {
				const catalog =
					source.kind === "manifest"
						? await loadLocalStickerManifest({
								manifestPath: source.manifestPath,
							})
						: await loadRemoteStickerManifest({
								manifestUrl: source.manifestUrl,
								signal: abortController.signal,
							});
				if (disposed) return;
				setState((previous) => ({
					...previous,
					catalog,
					error: null,
					isAvailable: true,
					isLoading: false,
				}));
			} catch (error) {
				if (disposed) return;
				setState((previous) => ({
					...previous,
					catalog: null,
					error:
						error instanceof Error
							? error.message
							: "Unable to load sticker lab manifest",
					isAvailable: true,
					isLoading: false,
				}));
			}
		};

		loadCatalog();
		return () => {
			disposed = true;
			abortController.abort();
		};
	}, [source]);

	useEffect(() => {
		let disposed = false;
		const loadPrivateCatalogs = async () => {
			const localDiscovery = await discoverLocalStickerReferenceCatalogs();
			if (disposed) return;
			setState((previous) => ({
				...previous,
				isAvailable:
					Boolean(localDiscovery.error) ||
					localDiscovery.catalogs.length > 0 ||
					source !== null ||
					hasLocalReferenceSupport,
				isLoading: source ? previous.isLoading : false,
				localReferenceError: localDiscovery.error ?? null,
				localReferenceWarningCount: localDiscovery.warningCount,
				privateCatalogs: localDiscovery.error ? [] : localDiscovery.catalogs,
			}));
		};

		loadPrivateCatalogs();
		return () => {
			disposed = true;
		};
	}, [hasLocalReferenceSupport, source]);

	return state;
}
