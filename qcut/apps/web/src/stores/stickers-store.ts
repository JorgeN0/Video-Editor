import { create } from "zustand";
import { persist } from "zustand/middleware";
import { STICKERS_CONSTANTS } from "@/components/editor/media-panel/views/stickers/constants";
import type { RecentSticker } from "@/components/editor/media-panel/views/stickers/types/stickers.types";

export interface StickersStore {
	// State
	recentStickers: RecentSticker[];

	// Actions
	addRecentSticker: (iconId: string, name: string) => void;
}

export const useStickersStore = create<StickersStore>()(
	persist(
		(set, get) => ({
			// Initial state
			recentStickers: [],

			// Actions
			addRecentSticker: (iconId: string, name: string) => {
				const { recentStickers } = get();

				// Remove existing entry if present
				const filtered = recentStickers.filter(
					(sticker) => sticker.iconId !== iconId
				);

				// Add to front of list
				const newRecentStickers = [
					{
						iconId,
						name,
						downloadedAt: Date.now(),
					},
					...filtered,
				];

				// Keep only the most recent stickers
				const trimmed = newRecentStickers.slice(
					0,
					STICKERS_CONSTANTS.MAX_RECENT_STICKERS
				);

				set({ recentStickers: trimmed });
			},
		}),
		{
			name: "stickers-store",
			// Only persist certain parts of the state
			partialize: (state) => ({
				recentStickers: state.recentStickers,
			}),
		}
	)
);
