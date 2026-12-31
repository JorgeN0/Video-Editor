import { useCallback } from "react";
import { type AppLocale, useTranslation } from "@/lib/i18n";
import englishNames from "./preset-names-en.json";

const ENGLISH_NAMES: Record<string, string> = englishNames;
/** What catalogs and messages put between or around names. */
const SEPARATORS = /( · |[「」“”"'：:，,()（）\n]\s*)/;

/**
 * The name to show for a preset. The effects engine and saved projects know
 * many presets by a Chinese name, so the name itself must stay as it is and
 * only what people see changes. Also works on a message that contains names.
 */
export function presetName({
	name,
	locale,
}: {
	name: string;
	locale: AppLocale;
}): string {
	if (locale === "zh") return name;
	return (
		ENGLISH_NAMES[name] ??
		name
			.split(SEPARATORS)
			.map((part) => ENGLISH_NAMES[part.trim()] ?? part)
			.join("")
	);
}

export function usePresetName(): (name: string) => string {
	const { locale } = useTranslation();
	return useCallback((name: string) => presetName({ name, locale }), [locale]);
}
