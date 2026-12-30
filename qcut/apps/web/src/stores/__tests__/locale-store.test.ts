import { describe, expect, it } from "vitest";
import { getStartingLocale } from "../locale-store";

describe("starting language", () => {
	it.each([
		["en-US", "en"],
		["es-MX", "en"],
		["zh-CN", "zh"],
		["ZH-TW", "zh"],
		["", "en"],
	])("uses %s as %s", (language, locale) => {
		expect(getStartingLocale({ language })).toBe(locale);
	});
});
