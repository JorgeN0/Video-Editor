import { resolveStickerAssetEntry } from "@/lib/assets/qcut-asset-manifest";
import type { AssetManifestEntry } from "@qcut/editor-core";
import { CURATED_STICKERS } from "./sticker-catalog";
import { MOTION_STICKER_PACKS } from "./sticker-motion-packs";

export interface StickerPackItem {
	id: string;
	animated: boolean;
	collection: string;
	icon: string;
	name: string;
}

export interface StickerStorePack {
	id: string;
	animated: boolean;
	builtIn: boolean;
	description: string;
	delivery: "bundled";
	emoji: string;
	items: readonly StickerPackItem[];
	localizedName: string;
	name: string;
	version: number;
}

const ORIGINAL_ITEMS = CURATED_STICKERS.filter(
	(sticker) => sticker.collection === "qcut-original"
).map((sticker) => ({
	id: sticker.id,
	animated: sticker.animated,
	collection: sticker.collection,
	icon: sticker.icon,
	name: sticker.localizedName,
}));

const THEMED_ITEMS = CURATED_STICKERS.filter(
	(sticker) => sticker.collection === "qcut-themed"
).map((sticker) => ({
	id: sticker.id,
	animated: sticker.animated,
	collection: sticker.collection,
	icon: sticker.icon,
	name: sticker.localizedName,
}));

export const DEFAULT_INSTALLED_STICKER_PACK_IDS = [
	"qcut-original-characters",
	"qcut-themed-creator",
] as const;

export const STICKER_STORE_PACKS: readonly StickerStorePack[] = [
	{
		id: "qcut-original-characters",
		animated: false,
		builtIn: true,
		description: "105 built-in character stickers that also work offline",
		delivery: "bundled",
		emoji: "✨",
		items: ORIGINAL_ITEMS,
		localizedName: "原创角色",
		name: "Original Characters",
		version: 1,
	},
	{
		id: "qcut-themed-creator",
		animated: false,
		builtIn: true,
		description: `Styled text, banner, arrow, and themed stickers: ${THEMED_ITEMS.length}`,
		delivery: "bundled",
		emoji: "🪄",
		items: THEMED_ITEMS,
		localizedName: "创作主题包",
		name: "Themed Creator Pack",
		version: 1,
	},
	...MOTION_STICKER_PACKS.map((pack) => ({
		id: pack.id,
		animated: true,
		builtIn: false,
		description: pack.description,
		delivery: "bundled" as const,
		emoji: pack.emoji,
		localizedName: pack.localizedName,
		name: pack.name,
		version: 1,
		items: pack.items.map((item) => ({
			id: item.id,
			animated: true,
			collection: item.collection,
			icon: item.icon,
			name: item.localizedName,
		})),
	})),
];

export function resolveStickerPackItemAsset({
	item,
}: {
	item: StickerPackItem;
}): AssetManifestEntry {
	return resolveStickerAssetEntry({
		collectionPrefix: item.collection,
		icon: item.icon,
	});
}
