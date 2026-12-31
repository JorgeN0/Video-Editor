import type {
	StickerLabReference,
	StickerReferenceCatalog,
} from "@/lib/stickers/local-sticker-manifest";

export interface PrivateStickerCategoryView {
	id: string;
	items: StickerLabReference[];
	label: string;
	sourcePanel: string;
}

export function buildPrivateStickerCategoryViews({
	catalogs,
}: {
	catalogs: readonly StickerReferenceCatalog[];
}): PrivateStickerCategoryView[] {
	const categoriesById = new Map<
		string,
		{
			category: PrivateStickerCategoryView;
			itemIds: Set<string>;
			localBatchCount: number;
		}
	>();

	for (const catalog of catalogs) {
		for (const category of catalog.categories) {
			const existing = categoriesById.get(category.id);
			if (existing) {
				for (const item of category.items) {
					if (existing.itemIds.has(item.id)) continue;
					existing.itemIds.add(item.id);
					existing.category.items.push(item);
				}
				existing.localBatchCount += 1;
				continue;
			}
			categoriesById.set(category.id, {
				itemIds: new Set(category.items.map((item) => item.id)),
				localBatchCount: 1,
				category: {
					id: category.id,
					items: [...category.items],
					label: category.label,
					sourcePanel: category.sourcePanel,
				},
			});
		}
	}

	return [...categoriesById.values()].map(({ category, localBatchCount }) => ({
		...category,
		sourcePanel: `JianYing sticker panel · local reference batches: ${localBatchCount}`,
	}));
}
