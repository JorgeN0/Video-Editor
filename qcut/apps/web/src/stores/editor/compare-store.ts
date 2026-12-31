import { create } from "zustand";

interface CompareState {
	/** Preview-only, never saved: draw the picture without its looks. */
	showOriginal: boolean;
	setShowOriginal: (showOriginal: boolean) => void;
}

export const useCompareStore = create<CompareState>((set) => ({
	showOriginal: false,
	setShowOriginal: (showOriginal) => set({ showOriginal }),
}));
