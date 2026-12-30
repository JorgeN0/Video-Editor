import {
	BUNDLED_FONT_FACES,
	BUNDLED_FONTS,
} from "../../../../../electron/types/bundled-fonts";

/** Longest the app's start waits for the local font files. */
const LOAD_TIMEOUT_MS = 3000;

/**
 * Loads every bundled face (the `@font-face` rules are in globals.css), so no
 * text is measured or drawn to a canvas in a fallback font. Never rejects: a
 * face that fails to load is left to the fallback.
 */
export async function loadBundledFonts(): Promise<void> {
	if (typeof document === "undefined" || !document.fonts) return;
	const loads = BUNDLED_FONTS.flatMap(({ family }) =>
		BUNDLED_FONT_FACES.map(async ({ weight, style }) => {
			await document.fonts.load(`${style} ${weight} 16px "${family}"`);
		})
	);
	let timer: ReturnType<typeof setTimeout> | undefined;
	await Promise.race([
		Promise.allSettled(loads),
		new Promise<void>((resolve) => {
			timer = setTimeout(resolve, LOAD_TIMEOUT_MS);
		}),
	]);
	clearTimeout(timer);
}
