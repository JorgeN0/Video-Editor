import { create } from "zustand";
import type { AppLocale } from "@/lib/i18n/translations";

interface LocaleState {
	locale: AppLocale;
	setLocale: ({ locale }: { locale: AppLocale }) => void;
}

/** The app is in English on every computer; only tests set another language. */
export const useLocaleStore = create<LocaleState>()((set) => ({
	locale: "en",
	setLocale: ({ locale }) => set({ locale }),
}));

// Expose for E2E fixtures, which pin the UI language per test. The desktop
// process reads preset names through this store too, and has no window.
if (typeof window !== "undefined") {
	(window as any).__localeStore = useLocaleStore;
}
