/**
 * The fonts shipped in `apps/web/public/fonts/<folder>/<fileBase>-<Face>.ttf`,
 * shared by the preview (web) and the exporters (electron). `family` is also
 * the family name inside each file.
 */
export const BUNDLED_FONTS = [
	{ family: "Inter", folder: "inter", fileBase: "Inter" },
	{ family: "Roboto", folder: "roboto", fileBase: "Roboto" },
	{ family: "Open Sans", folder: "opensans", fileBase: "OpenSans" },
	{
		family: "Playfair Display",
		folder: "playfairdisplay",
		fileBase: "PlayfairDisplay",
	},
	{ family: "Comic Neue", folder: "comicneue", fileBase: "ComicNeue" },
] as const;

export const BUNDLED_FONT_FACES = [
	{ suffix: "Regular", weight: 400, style: "normal" },
	{ suffix: "Italic", weight: 400, style: "italic" },
	{ suffix: "Bold", weight: 700, style: "normal" },
	{ suffix: "BoldItalic", weight: 700, style: "italic" },
] as const;

export function isBundledFontFamily(family: string): boolean {
	const wanted = family.trim().toLowerCase();
	return BUNDLED_FONTS.some((font) => font.family.toLowerCase() === wanted);
}
