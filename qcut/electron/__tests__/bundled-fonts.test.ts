import {
	existsSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	copyFileSync,
	lstatSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
	assFontFamilyInstalled,
	assFontFilesForFamilies,
	assFontMetrics,
} from "../claude/handlers/claude-export-handler/ass-font-metrics.js";
import {
	platformAssFontsDirectory,
	prepareAssFontsDirectory,
} from "../claude/handlers/claude-export-handler/ass-fonts-dir.js";
import { BUNDLED_FONT_FACES, BUNDLED_FONTS } from "../types/bundled-fonts.js";
import { FONT_OPTIONS } from "../../apps/web/src/constants/font-constants";

const root = path.resolve(__dirname, "../..");
const fonts = path.join(root, "apps/web/public/fonts");

function script(...families: string[]): string {
	return [
		"[V4+ Styles]",
		"Format: Name,Fontname,Fontsize",
		...families.map((family, index) => `Style: S${index},${family},64`),
	].join("\n");
}

describe("bundled fonts", () => {
	const made: string[] = [];
	const temp = () => {
		const directory = mkdtempSync(path.join(tmpdir(), "qcut-bundled-"));
		made.push(directory);
		return directory;
	};
	afterEach(() => {
		for (const directory of made.splice(0)) {
			rmSync(directory, { recursive: true, force: true });
		}
	});

	it("has four files for every picker font of category google", () => {
		const google = FONT_OPTIONS.filter((font) => font.category === "google");
		expect(BUNDLED_FONTS.map((font) => font.family)).toEqual(
			google.map((font) => font.value)
		);
		for (const { folder, fileBase } of BUNDLED_FONTS) {
			for (const { suffix } of BUNDLED_FONT_FACES) {
				expect(
					existsSync(path.join(fonts, folder, `${fileBase}-${suffix}.ttf`))
				).toBe(true);
			}
		}
	});

	it("declares exactly the listed faces in the app's CSS", () => {
		const css = readFileSync(
			path.join(root, "apps/web/src/globals.css"),
			"utf8"
		);
		const declared = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(
			([, body]) =>
				[
					/font-family: "([^"]+)"/,
					/url\("([^"]+)"\)/,
					/font-weight: (\d+)/,
					/font-style: (\w+)/,
					/font-display: (\w+)/,
				]
					.map((pattern) => pattern.exec(body)?.[1])
					.join("|")
		);
		const listed = BUNDLED_FONTS.flatMap(({ family, folder, fileBase }) =>
			BUNDLED_FONT_FACES.map(
				({ suffix, weight, style }) =>
					`${family}|/fonts/${folder}/${fileBase}-${suffix}.ttf|${weight}|${style}|block`
			)
		);
		expect(declared).toEqual(listed);
	});

	it("finds each family's four faces and measures them with no system font", () => {
		const directories = [temp()];
		for (const { family } of BUNDLED_FONTS) {
			expect(assFontFamilyInstalled({ family, directories })).toBe(true);
			expect(
				assFontFilesForFamilies({ families: [family], directories })
			).toHaveLength(4);
		}
		const metrics = assFontMetrics({ family: "Inter", directories });
		expect(metrics.sizeFactor).toBeGreaterThan(1.1);
		expect(metrics.ascentEm).toBeGreaterThan(0.8);
	});

	it("takes a bundled family from the app, not an installed copy", () => {
		const system = temp();
		copyFileSync(
			path.join(fonts, "inter/Inter-Regular.ttf"),
			path.join(system, "Installed.ttf")
		);
		const files = assFontFilesForFamilies({
			families: ["Inter"],
			directories: [system],
		});
		expect(files.some((file) => file.startsWith(system))).toBe(false);
	});

	it.each([
		"win32",
		"linux",
		"darwin",
	] as const)("copies the Inter files into the folder on %s", (platform) => {
		const directory = path.join(temp(), "out");
		const prepare = (family: string) =>
			prepareAssFontsDirectory({
				scripts: [script(family)],
				directory,
				fontDirectories: [temp()],
				platform,
			});
		expect(prepare("Inter")).toBe(directory);
		expect(prepare("Inter")).toBe(directory);
		const placed = readdirSync(directory);
		expect(placed).toHaveLength(4);
		for (const name of placed) {
			expect(lstatSync(path.join(directory, name)).isFile()).toBe(true);
		}
	});

	it("adds the other families a script uses from the system folders", () => {
		const system = temp();
		// Arial stands for an installed font, so this needs a PC that has it.
		const arial = `${process.env.WINDIR ?? "C:\\Windows"}\\Fonts\\arial.ttf`;
		if (!existsSync(arial)) return;
		copyFileSync(arial, path.join(system, "arial.ttf"));
		const directory = prepareAssFontsDirectory({
			scripts: [script("Inter", "Arial")],
			directory: path.join(temp(), "out"),
			fontDirectories: [system],
			platform: "win32",
		}) as string;
		const placed = readdirSync(directory);
		expect(placed).toHaveLength(5);
		expect(placed.some((name) => name.endsWith("-arial.ttf"))).toBe(true);
	});

	it("leaves a script without bundled families as before", () => {
		const directory = path.join(temp(), "out");
		for (const platform of ["win32", "linux"] as const) {
			expect(
				prepareAssFontsDirectory({
					scripts: [script("Arial")],
					directory,
					platform,
				})
			).toBe(platformAssFontsDirectory(platform));
		}
		expect(existsSync(directory)).toBe(false);
	});
});
