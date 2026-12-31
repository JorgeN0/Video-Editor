"use client";

import { usePresetName } from "@/lib/i18n/preset-name";
import { AlertCircle, Loader2 } from "lucide-react";
import type { StickerReferenceUsageMetadata } from "@/lib/stickers/local-sticker-reference";
import type { StickerLabCatalog } from "@/lib/stickers/local-sticker-manifest";
import { LocalStickerReferenceItem } from "./local-sticker-reference-item";
import type { PrivateStickerCategoryView } from "./private-sticker-category-views";
import type { PreparedStickerRuntimePackage } from "@/lib/stickers/sticker-runtime-package";

const EMPTY_PRIVATE_CATEGORIES: readonly PrivateStickerCategoryView[] = [];

export interface StickerLabSelection {
	catalogKey: "public" | "private";
	categoryId: string | null;
}

/**
 * The sidebar (highlight) and panel (grid) must agree on the visible
 * category, so both resolve the raw selection through this one function.
 * Falls back to the first public category, then the first private one —
 * a lab whose public manifest failed still opens on the reference slice.
 */
export function resolveStickerLabSelection({
	privateCategories,
	publicCategories,
	selection,
}: {
	privateCategories: readonly PrivateStickerCategoryView[];
	publicCategories: readonly { id: string }[];
	selection: StickerLabSelection | null;
}): StickerLabSelection | null {
	if (selection) {
		const categories =
			selection.catalogKey === "private" ? privateCategories : publicCategories;
		if (
			selection.categoryId !== null &&
			categories.some((category) => category.id === selection.categoryId)
		) {
			return selection;
		}
		const selectedCatalogFirst = categories[0];
		return {
			catalogKey: selection.catalogKey,
			categoryId: selectedCatalogFirst?.id ?? null,
		};
	}
	const publicFirst = publicCategories[0];
	if (publicFirst) return { catalogKey: "public", categoryId: publicFirst.id };
	const privateFirst = privateCategories[0];
	if (privateFirst) {
		return { catalogKey: "private", categoryId: privateFirst.id };
	}
	return null;
}

export function LocalStickerReferencePanel({
	catalog,
	error,
	isLoading,
	localReferenceWarningCount = 0,
	localReferenceError = null,
	onSelect,
	privateCategories = EMPTY_PRIVATE_CATEGORIES,
	selection = null,
}: {
	catalog: StickerLabCatalog | null;
	error: string | null;
	isLoading: boolean;
	localReferenceWarningCount?: number;
	localReferenceError?: string | null;
	onSelect: ({
		file,
		metadata,
	}: {
		file: File;
		metadata?: StickerReferenceUsageMetadata;
		runtimePackage?: PreparedStickerRuntimePackage;
	}) => Promise<void>;
	privateCategories?: readonly PrivateStickerCategoryView[];
	selection?: StickerLabSelection | null;
}) {
	const showName = usePresetName();
	const publicCategories = catalog?.categories ?? [];
	const resolvedSelection = resolveStickerLabSelection({
		privateCategories,
		publicCategories,
		selection,
	});
	const isPrivateSelection = resolvedSelection?.catalogKey === "private";
	const selectedCategory = isPrivateSelection
		? privateCategories.find(
				(category) => category.id === resolvedSelection?.categoryId
			)
		: publicCategories.find(
				(category) => category.id === resolvedSelection?.categoryId
			);
	return (
		<div
			className="flex h-full min-h-0 flex-col"
			data-testid="local-sticker-reference-panel"
		>
			{isPrivateSelection ? (
				<div
					className="mx-2 mt-2 shrink-0 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[10px] font-medium leading-snug text-amber-100/90"
					data-testid="sticker-lab-reference-policy"
				>
					Local video export allowed · Exporting or redistributing source media
					and project packages is prohibited
				</div>
			) : null}
			{localReferenceError ? (
				<div
					className="mx-2 mt-2 shrink-0 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[10px] leading-snug text-amber-200/90"
					data-testid="sticker-lab-local-reference-error"
					role="alert"
				>
					Could not read the local reference library: {localReferenceError}
				</div>
			) : localReferenceWarningCount > 0 ? (
				<div
					className="mx-2 mt-2 shrink-0 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[10px] leading-snug text-amber-200/90"
					data-testid="sticker-lab-local-reference-warning"
				>
					Local reference batches or entries not loaded:{" "}
					{localReferenceWarningCount}
				</div>
			) : null}
			{/* Public-catalog loading and errors must not mask the private
			    catalogue, which loads independently. */}
			{isLoading && !isPrivateSelection ? (
				<div
					className="flex min-h-0 flex-1 items-center justify-center gap-2 text-xs text-muted-foreground"
					data-testid="local-sticker-catalog-loading"
				>
					<Loader2 className="size-4 animate-spin" aria-hidden="true" />
					<span>Reading Sticker Lab catalog</span>
				</div>
			) : error && !isPrivateSelection ? (
				<div
					className="m-3 flex gap-2 rounded border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive"
					role="alert"
				>
					<AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
					<span className="min-w-0 break-words">{error}</span>
				</div>
			) : selectedCategory ? (
				<>
					<div className="flex h-9 shrink-0 items-center justify-between border-b border-border/40 px-3">
						<div className="flex min-w-0 items-baseline gap-2">
							<span className="text-[11px] font-medium">
								{showName(selectedCategory.label)}
							</span>
							<span className="truncate text-[10px] text-muted-foreground">
								{selectedCategory.sourcePanel}
							</span>
						</div>
						<span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
							{selectedCategory.items.length} stickers
						</span>
					</div>
					<div className="min-h-0 flex-1 overflow-y-auto p-2">
						<div
							className="grid grid-cols-[repeat(auto-fill,minmax(80px,1fr))] gap-2"
							data-testid="local-sticker-category-grid"
						>
							{selectedCategory.items.map((reference) => (
								<LocalStickerReferenceItem
									key={reference.id}
									reference={reference}
									onSelect={onSelect}
								/>
							))}
						</div>
					</div>
				</>
			) : (
				<div className="flex min-h-0 flex-1 items-center justify-center text-xs text-muted-foreground">
					No experimental stickers
				</div>
			)}
		</div>
	);
}
