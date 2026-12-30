// Sticker-related type definitions

export type StickerItemProps = {
	icon: string;
	name: string;
	collection: string;
	animated?: boolean;
	isLocked?: boolean;
	onLockedSelect?: () => void;
	onSelect: (iconId: string, name: string) => void;
	onDownload?: (iconId: string, name: string) => void | Promise<void>;
	isSelected?: boolean;
	layout?: "compact" | "catalog";
};

export type CollectionContentProps = {
	collectionPrefix: string;
	onSelect: (iconId: string, name: string) => void;
};

export type StickersViewProps = {
	className?: string;
};

export type RecentSticker = {
	iconId: string;
	name: string;
	downloadedAt: number; // ms since epoch
};
