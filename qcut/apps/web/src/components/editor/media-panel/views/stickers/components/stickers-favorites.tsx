"use client";

import { useTranslation } from "@/lib/i18n";
import { Heart } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { hasStickerAsset } from "@/lib/assets/qcut-asset-manifest";
import { findStickerCatalogItem } from "@/lib/stickers/sticker-catalog";
import { useAssetLibraryStore } from "@/stores/asset-library-store";
import { StickerGrid } from "./sticker-grid";
import { StickerItem } from "./sticker-item";

interface StickersFavoritesProps {
	onDownload: (iconId: string, name: string) => void | Promise<void>;
	onSelect: (iconId: string, name: string) => void;
}

export function StickersFavorites({
	onDownload,
	onSelect,
}: StickersFavoritesProps) {
	const { locale } = useTranslation();
	const favorites = useAssetLibraryStore((state) => state.favorites);
	const stickerIds = Object.keys(favorites)
		.filter((identity) => identity.startsWith("sticker:"))
		.map((identity) => identity.slice("sticker:".length))
		// Saved favorites may point at online icons that no longer exist.
		.filter((iconId) => {
			const [collectionPrefix, icon] = iconId.split(":");
			return hasStickerAsset({ collectionPrefix, icon });
		});

	if (stickerIds.length === 0) {
		return (
			<div className="flex flex-col items-center justify-center py-12 text-center">
				<Heart
					className="mb-3 size-8 text-muted-foreground"
					aria-hidden="true"
				/>
				<p className="text-sm font-medium">No favorite stickers</p>
				<p className="mt-1 text-xs text-muted-foreground">
					Use the heart on a sticker to keep it here.
				</p>
			</div>
		);
	}

	return (
		<TooltipProvider>
			<StickerGrid className="p-2">
				{stickerIds.map((iconId) => {
					const separatorIndex = iconId.indexOf(":");
					if (separatorIndex <= 0) return null;
					const collection = iconId.slice(0, separatorIndex);
					const icon = iconId.slice(separatorIndex + 1);
					const catalogItem = findStickerCatalogItem({ collection, icon });
					return (
						<StickerItem
							key={iconId}
							icon={icon}
							name={
								(locale === "zh"
									? catalogItem?.localizedName
									: catalogItem?.name) ?? icon
							}
							collection={collection}
							layout="catalog"
							onDownload={onDownload}
							onSelect={onSelect}
						/>
					);
				})}
			</StickerGrid>
		</TooltipProvider>
	);
}
