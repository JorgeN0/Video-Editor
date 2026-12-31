"use client";

import { useTranslation } from "@/lib/i18n";
import { useMemo, useRef, useState, type ChangeEvent } from "react";
import {
	STICKER_CATEGORIES,
	getStickerCategoryItems,
	searchStickerCatalog,
	type StickerCategoryId,
} from "@/lib/stickers/sticker-catalog";
import type { StickerReferenceUsageMetadata } from "@/lib/stickers/local-sticker-reference";
import type { PreparedStickerRuntimePackage } from "@/lib/stickers/sticker-runtime-package";
import { useStickersStore } from "@/stores/stickers-store";
import {
	LocalStickerReferencePanel,
	resolveStickerLabSelection,
	type StickerLabSelection,
} from "./components/local-sticker-reference-panel";
import { buildPrivateStickerCategoryViews } from "./components/private-sticker-category-views";
import { StickerCatalogGrid } from "./components/sticker-catalog-grid";
import { StickerShapeLibrary } from "./components/sticker-shape-library";
import {
	StickerSidebar,
	type StickerPanelMode,
} from "./components/sticker-sidebar";
import { StickersFavorites } from "./components/stickers-favorites";
import { StickersRecent } from "./components/stickers-recent";
import { StickersSearch } from "./components/stickers-search";
import { StickersSearchResults } from "./components/stickers-search-results";
import { StickerStorefront } from "./components/sticker-storefront";
import { useLocalStickerCatalog } from "./hooks/use-local-sticker-catalog";
import { useStickerSelect } from "./hooks/use-sticker-select";

export function StickersView() {
	const { locale } = useTranslation();
	const [searchQuery, setSearchQuery] = useState("");
	const [selectedCategory, setSelectedCategory] =
		useState<StickerCategoryId>("popular");
	const [mode, setMode] = useState<StickerPanelMode>("library");
	const [labSelection, setLabSelection] = useState<StickerLabSelection | null>(
		null
	);
	const fileInputRef = useRef<HTMLInputElement>(null);
	const localStickerCatalog = useLocalStickerCatalog();
	const privateLabCategories = useMemo(
		() =>
			buildPrivateStickerCategoryViews({
				catalogs: localStickerCatalog.privateCatalogs,
			}),
		[localStickerCatalog.privateCatalogs]
	);
	const publicLabCategories = localStickerCatalog.catalog?.categories ?? [];
	const resolvedLabSelection = resolveStickerLabSelection({
		privateCategories: privateLabCategories,
		publicCategories: publicLabCategories,
		selection: labSelection,
	});

	const recentStickers = useStickersStore((state) => state.recentStickers);
	const {
		handleStickerDownload: downloadSticker,
		handleStickerSelect,
		handleStickerUpload,
	} = useStickerSelect();
	const handleStickerDownload = async (iconId: string, name: string) => {
		await downloadSticker(iconId, name);
	};
	const activeCategory = STICKER_CATEGORIES.find(
		(category) => category.id === selectedCategory
	);
	const categoryItems = useMemo(
		() => getStickerCategoryItems({ category: selectedCategory }),
		[selectedCategory]
	);
	const searchResults = useMemo(
		() =>
			searchQuery.trim()
				? searchStickerCatalog({ query: searchQuery }).map(
						(sticker) => sticker.id
					)
				: [],
		[searchQuery]
	);

	const handleFileChange = async ({
		currentTarget,
	}: ChangeEvent<HTMLInputElement>) => {
		const files = [...(currentTarget.files ?? [])];
		currentTarget.value = "";
		await Promise.all(files.map((file) => handleStickerUpload({ file })));
	};
	const handleLocalReferenceSelect = async ({
		file,
		metadata,
		runtimePackage,
	}: {
		file: File;
		metadata?: StickerReferenceUsageMetadata;
		runtimePackage?: PreparedStickerRuntimePackage;
	}) => {
		const mediaItemId = await handleStickerUpload({
			file,
			metadata,
			...(runtimePackage ? { runtimePackage } : {}),
		});
		if (!mediaItemId) {
			throw new Error("Unable to add sticker lab asset");
		}
	};

	const selectMode = ({ mode: nextMode }: { mode: StickerPanelMode }) => {
		setMode(nextMode);
		setSearchQuery("");
	};

	const selectCategory = ({ category }: { category: StickerCategoryId }) => {
		setSelectedCategory(category);
		setMode("library");
		setSearchQuery("");
	};

	const selectLabCategory = ({
		selection,
	}: {
		selection: StickerLabSelection;
	}) => {
		setLabSelection(selection);
		setMode("reference-lab");
		setSearchQuery("");
	};

	return (
		<div
			className="flex h-full min-h-0 flex-col bg-panel text-foreground"
			data-testid="stickers-panel"
		>
			<StickersSearch
				isStoreActive={mode === "store"}
				searchQuery={searchQuery}
				onSearchChange={setSearchQuery}
				onStoreClick={() =>
					selectMode({ mode: mode === "store" ? "library" : "store" })
				}
				onUploadClick={() => fileInputRef.current?.click()}
			/>
			<input
				ref={fileInputRef}
				type="file"
				accept="image/png,image/jpeg,image/svg+xml,image/gif,image/webp"
				multiple
				className="hidden"
				onChange={handleFileChange}
			/>

			<div className="flex min-h-0 flex-1 overflow-hidden">
				<StickerSidebar
					mode={mode}
					referenceLab={
						localStickerCatalog.isAvailable
							? {
									privateCategories: privateLabCategories.map((category) => ({
										count: category.items.length,
										id: category.id,
										label: category.label,
									})),
									publicCategories: publicLabCategories.map((category) => ({
										count: category.items.length,
										id: category.id,
										label: category.label,
									})),
									selection: resolvedLabSelection,
									onSelectCategory: selectLabCategory,
								}
							: null
					}
					selectedCategory={selectedCategory}
					onSelectCategory={selectCategory}
					onSelectMode={selectMode}
				/>

				<section className="min-w-0 flex-1 overflow-hidden">
					{searchQuery ? (
						<div className="h-full overflow-y-auto">
							<StickersSearchResults
								searchResults={searchResults}
								searchQuery={searchQuery}
								onDownload={handleStickerDownload}
								onSelect={handleStickerSelect}
							/>
						</div>
					) : mode === "store" ? (
						<StickerStorefront
							onDownload={handleStickerDownload}
							onSelect={handleStickerSelect}
						/>
					) : mode === "recent" ? (
						<div className="h-full overflow-y-auto">
							<StickersRecent
								recentStickers={recentStickers}
								onDownload={handleStickerDownload}
								onSelect={handleStickerSelect}
							/>
						</div>
					) : mode === "favorites" ? (
						<div className="h-full overflow-y-auto">
							<StickersFavorites
								onDownload={handleStickerDownload}
								onSelect={handleStickerSelect}
							/>
						</div>
					) : mode === "shapes" ? (
						<StickerShapeLibrary onSelect={handleLocalReferenceSelect} />
					) : mode === "reference-lab" ? (
						<LocalStickerReferencePanel
							catalog={localStickerCatalog.catalog}
							error={localStickerCatalog.error}
							isLoading={localStickerCatalog.isLoading}
							localReferenceWarningCount={
								localStickerCatalog.localReferenceWarningCount
							}
							localReferenceError={localStickerCatalog.localReferenceError}
							onSelect={handleLocalReferenceSelect}
							privateCategories={privateLabCategories}
							selection={resolvedLabSelection}
						/>
					) : (
						<div className="flex h-full min-h-0 flex-col">
							<div className="flex h-10 shrink-0 items-center justify-between border-b border-border/40 px-3 text-[11px]">
								<span className="font-medium">
									{(locale === "zh"
										? activeCategory?.localizedLabel
										: activeCategory?.label) ?? "Stickers"}
								</span>
								<span className="tabular-nums text-muted-foreground">
									{categoryItems.length} stickers
								</span>
							</div>
							<div className="min-h-0 flex-1 overflow-y-auto p-2">
								<StickerCatalogGrid
									items={categoryItems}
									onDownload={handleStickerDownload}
									onSelect={handleStickerSelect}
								/>
							</div>
						</div>
					)}
				</section>
			</div>
		</div>
	);
}
