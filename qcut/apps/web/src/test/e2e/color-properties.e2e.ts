import { mkdir } from "node:fs/promises";
import { expectColorExportParity } from "./helpers/color-export-parity";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import type { useTimelineStore } from "../../stores/timeline-store";
import type { usePlaybackStore } from "../../stores/editor/playback-store";
import { addSampleVideo } from "./helpers/sample-video";
import { createTestProject, expect, test } from "./helpers/electron-helpers";

const outputDir =
	process.env.QCUT_COLOR_AUDIT_DIR ??
	path.join(process.env.TMPDIR ?? "/tmp", "qcut-color-visual-audit");

interface ColorWindow extends Window {
	__timelineStore: typeof useTimelineStore;
	__playbackStore: typeof usePlaybackStore;
}

async function readColor({ page }: { page: Page }) {
	return page.evaluate(() => {
		const timeline = (
			window as unknown as ColorWindow
		).__timelineStore.getState();
		const element = timeline.tracks
			.flatMap((track) => track.elements)
			.find((candidate) => candidate.type === "media");
		if (!element?.color) throw new Error("Missing media color settings");
		return {
			color: element.color,
			masks: element.masks,
			legacy: element.adjustments,
		};
	});
}

async function seek({ page, seconds }: { page: Page; seconds: number }) {
	await page.evaluate(
		({ seconds }) => {
			const { __timelineStore, __playbackStore } =
				window as unknown as ColorWindow;
			const element = __timelineStore
				.getState()
				.tracks.flatMap((track) => track.elements)
				.find((candidate) => candidate.type === "media");
			if (!element) throw new Error("Missing video clip");
			__playbackStore.getState().seek(element.startTime + seconds);
		},
		{ seconds }
	);
}

async function setColorNumber({
	page,
	label,
	value,
}: {
	page: Page;
	label: string;
	value: number;
}) {
	const input = page.getByLabel(`${label} value`, { exact: true });
	await input.fill(String(value));
	// Tab focuses the adjacent keyframe button and its tooltip covers the previous row.
	await input.blur();
}

async function enableModule({ panel, id }: { panel: Locator; id: string }) {
	const section = panel.getByTestId(`color-module-${id}`);
	const summary = section.locator(":scope > summary");
	const toggle = summary.getByRole("checkbox", { name: /^启用/ });
	if (!(await toggle.isChecked())) await toggle.click();
	if (!(await section.evaluate((node: HTMLDetailsElement) => node.open)))
		await summary.click();
	return section;
}

async function setCurveOutput({
	section,
	label,
	output,
}: {
	section: Locator;
	label: string;
	output: number;
}) {
	await section
		.getByRole("button", { name: `${label} curve editor` })
		.click({ position: { x: 165, y: 70 } });
	const input = section.getByLabel(`${label} curve point output`);
	await input.fill(String(output));
	await input.press("Tab");
}

test.use({ appLocale: "zh" });

test.describe("Professional color properties", () => {
	test("grades, keyframes, scopes, masks, and renders a pixel preview", async ({
		electronApp,
		page,
	}) => {
		test.setTimeout(240_000);
		page.setDefaultTimeout(12_000);

		await mkdir(outputDir, { recursive: true });
		await createTestProject(page, "Professional Color Audit");
		await addSampleVideo({ page });
		await page.getByTestId("panel-tab-properties").click();
		const properties = page.getByTestId("media-properties");
		await properties.getByRole("tab", { name: "Adjust" }).click();
		const panel = properties.getByTestId("color-properties-panel");
		await expect(panel).toBeVisible();
		const capture = ({
			name,
			target = panel,
		}: {
			name: string;
			target?: Locator;
		}) =>
			target.screenshot({
				path: path.join(outputDir, name),
				animations: "disabled",
			});
		await expect(panel.getByRole("tab")).toHaveText([
			"Basic",
			"HSL",
			"Curves",
			"Color wheels",
			"Mask",
		]);
		const smartModule = await enableModule({ panel, id: "smart" });
		await smartModule.getByRole("button", { name: "自动校色" }).click();
		await expect
			.poll(async () => (await readColor({ page })).color.smart.status)
			.toBe("ready");
		await smartModule
			.locator('input[type="file"]')
			.setInputFiles(
				path.resolve("apps/web/src/test/e2e/fixtures/media/sample-image.png")
			);
		await expect
			.poll(async () => (await readColor({ page })).color.smart.referenceName)
			.toBe("sample-image.png");
		await capture({ name: "00-smart-color-match.png", target: smartModule });

		await setColorNumber({ page, label: "Exposure", value: 0.6 });
		await setColorNumber({ page, label: "Highlights", value: -18 });
		await setColorNumber({ page, label: "Shadow", value: 24 });
		await setColorNumber({ page, label: "Vibrance", value: 32 });
		await setColorNumber({ page, label: "Grain", value: 8 });
		await panel.getByLabel("添加曝光关键帧").click();
		await seek({ page, seconds: 1 });
		await setColorNumber({ page, label: "Exposure", value: -0.3 });
		await expect(panel.getByLabel("上一个曝光关键帧")).toBeEnabled();
		await capture({ name: "01-basic-keyframes.png" });

		const lutModule = await enableModule({ panel, id: "lut" });
		await panel.getByLabel("LUT preset").click();
		await page
			.getByRole("option", { name: "Cinematic Teal and Orange" })
			.click();
		await setColorNumber({ page, label: "Intensity", value: 72 });
		await setColorNumber({ page, label: "Skin tone protection", value: 45 });
		await capture({ name: "02-lut.png", target: lutModule });

		const managementModule = await enableModule({ panel, id: "management" });
		await managementModule.getByLabel("Input color space").click();
		await page.getByRole("option", { name: "Display P3" }).click();
		await managementModule.getByLabel("Working color space").click();
		await page.getByRole("option", { name: "ACEScg" }).click();
		await managementModule.getByLabel("Output color space").click();
		await page.getByRole("option", { name: "Rec.709" }).click();
		await managementModule.getByLabel("Tone mapping").click();
		await page.getByRole("option", { name: "ACES" }).click();
		await setColorNumber({ page, label: "Peak brightness", value: 1_000 });
		await capture({
			name: "02b-color-management.png",
			target: managementModule,
		});

		await panel.getByRole("tab", { name: "HSL" }).click();
		await enableModule({ panel, id: "hsl" });
		await setColorNumber({ page, label: "Hue", value: 18 });
		await setColorNumber({ page, label: "Saturation", value: 28 });
		await capture({ name: "03-hsl.png" });
		await panel.getByLabel("重置HSL 二级调色").click();
		await expect
			.poll(async () => (await readColor({ page })).color.hsl)
			.toMatchObject({ enabled: false, ranges: { red: { hue: 0 } } });
		await enableModule({ panel, id: "hsl" });
		await setColorNumber({ page, label: "Hue", value: 18 });
		await setColorNumber({ page, label: "Saturation", value: 28 });
		await panel.getByLabel("添加色相关键帧").click();
		await seek({ page, seconds: 2 });
		await setColorNumber({ page, label: "Hue", value: -12 });

		await panel.getByRole("tab", { name: "Curves" }).click();
		await enableModule({ panel, id: "curves" });
		const curveEditor = panel.getByRole("button", {
			name: "master curve editor",
		});
		await curveEditor.click({ position: { x: 120, y: 72 } });

		const secondaryModule = await enableModule({
			panel,
			id: "secondary-curves",
		});
		await secondaryModule.getByLabel("色相对饱和度 红 anchor").click();
		await secondaryModule.getByLabel("色相对饱和度 曲线点输出").fill("35");
		await secondaryModule.getByLabel("色相对饱和度 曲线点输出").press("Tab");
		await secondaryModule
			.getByTestId("curve-keyframes-secondaryCurves.hueVsSaturation")
			.getByLabel("Add curve shape keyframe")
			.click();
		await seek({ page, seconds: 3 });
		await secondaryModule.getByLabel("色相对饱和度 曲线点输出").fill("-20");
		await secondaryModule.getByLabel("色相对饱和度 曲线点输出").press("Tab");

		const setSecondary = ({
			label,
			output,
		}: {
			label: string;
			output: number;
		}) => setCurveOutput({ section: secondaryModule, label, output });
		await setSecondary({ label: "Hue vs hue", output: 18 });
		await setSecondary({ label: "Hue vs lightness", output: 22 });
		await setSecondary({ label: "Lightness vs saturation", output: 28 });
		await setSecondary({ label: "Saturation vs saturation", output: -24 });
		await secondaryModule.getByLabel("Reset 色相对明度").click();
		await expect
			.poll(
				async () =>
					(await readColor({ page })).color.secondaryCurves.hueVsLuminance
						.points.length
			)
			.toBe(2);
		await setSecondary({ label: "Hue vs lightness", output: 22 });

		await secondaryModule.getByLabel("Pick 色相对饱和度 color").click();
		const pickerCanvas = page.getByTestId("color-preview-canvas").first();
		await expect(pickerCanvas).toHaveClass(/cursor-crosshair/);
		const pickerBounds = await pickerCanvas.boundingBox();
		if (!pickerBounds) throw new Error("Color picker canvas has no layout box");
		await page.mouse.click(pickerBounds.x + 80, pickerBounds.y + 60);
		await expect(pickerCanvas).not.toHaveClass(/cursor-crosshair/);
		await capture({
			name: "04b-secondary-curves.png",
			target: secondaryModule,
		});
		await capture({ name: "04-curves.png" });

		await panel.getByRole("tab", { name: "Color wheels" }).click();
		await enableModule({ panel, id: "wheels" });
		await panel.getByText("Brightness and keyframes", { exact: true }).click();
		await setColorNumber({ page, label: "Intensity", value: 80 });
		const shadowsWheel = panel.getByRole("slider", {
			name: "暗部色轮",
		});
		await shadowsWheel.scrollIntoViewIfNeeded();
		const wheelBox = await shadowsWheel.boundingBox();
		if (!wheelBox) throw new Error("Shadows color wheel has no layout box");
		await shadowsWheel.click({
			position: { x: wheelBox.width * 0.32, y: wheelBox.height * 0.38 },
		});
		await setColorNumber({ page, label: "暗部亮度", value: 8 });
		await expect(panel.getByRole("slider", { name: "偏移色轮" })).toBeVisible();
		await panel.getByLabel("偏移 红").fill("0.12");
		await panel.getByLabel("偏移 红").press("Tab");
		await expect(
			panel.getByRole("button", { name: "Apply grading to all clips" })
		).toBeVisible();
		await expect(
			panel.getByRole("button", { name: "Save preset" })
		).toBeVisible();
		await capture({ name: "05-wheels.png" });
		await panel.getByLabel("Color wheel mode").click();
		await page.getByRole("option", { name: "Log color wheels" }).click();
		await expect(panel.getByLabel("Color wheel mode")).toHaveText(
			"Log color wheels"
		);
		await expect(panel.getByRole("slider", { name: "暗部色轮" })).toBeVisible();
		await expect(panel.getByRole("slider", { name: "中灰色轮" })).toBeVisible();
		await expect(panel.getByRole("slider", { name: "亮部色轮" })).toBeVisible();
		await capture({ name: "05b-lift-gamma-gain.png" });

		await panel.getByRole("tab", { name: "Mask" }).click();
		await panel.getByText("Color grading scope", { exact: true }).click();
		const maskModule = await enableModule({ panel, id: "mask" });
		await maskModule.getByRole("button", { name: "Ellipse mask" }).click();
		await expect(maskModule.getByText("调色蒙版 1")).toBeVisible();
		await capture({ name: "06-grade-mask.png" });

		await panel.getByRole("tab", { name: "Basic", exact: true }).click();
		await panel.getByText("Scopes", { exact: true }).click();
		const scopes = panel.getByTestId("color-scopes-panel");
		await expect(scopes).toBeVisible();
		await expect
			.poll(() =>
				scopes.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
					const context = canvas.getContext("2d");
					if (!context || canvas.width === 0 || canvas.height === 0) return 0;
					const pixels = context.getImageData(
						0,
						0,
						canvas.width,
						canvas.height
					).data;
					let colored = 0;
					for (let index = 0; index < pixels.length; index += 16) {
						if (
							pixels[index] !== pixels[index + 1] ||
							pixels[index + 1] !== pixels[index + 2]
						)
							colored += 1;
					}
					return colored;
				})
			)
			.toBeGreaterThan(0);
		await capture({ name: "07-scopes-histogram.png", target: scopes });
		await scopes.getByLabel("Waveform").click();
		await capture({ name: "08-scopes-waveform.png", target: scopes });
		await scopes.getByLabel("Vectorscope").click();
		await expect(scopes.locator("canvas")).toHaveAttribute(
			"aria-label",
			"vectorscope scope"
		);
		await capture({ name: "08b-scopes-vectorscope.png", target: scopes });
		await scopes.getByLabel("RGB").click();
		await expect(scopes.locator("canvas")).toHaveAttribute(
			"aria-label",
			"parade scope"
		);
		await capture({ name: "08c-scopes-rgb-parade.png", target: scopes });

		await panel
			.getByLabel("Color grading preset name")
			.fill("Secondary curve audit");
		await panel.getByLabel("Save color grading preset").click();
		await expect(panel.getByLabel("Saved color grading presets")).toContainText(
			"Secondary curve audit"
		);
		await panel.getByRole("tab", { name: "Curves" }).click();
		await setColorNumber({ page, label: "Secondary curve mix", value: 45 });
		await panel.getByLabel("Apply color grading preset").click();
		await expect
			.poll(async () => (await readColor({ page })).color.secondaryCurves.mix)
			.toBe(100);
		await panel.getByLabel("Show original").click();
		await expect(panel.getByLabel("Show color grading preview")).toBeVisible();
		await panel.getByLabel("Show color grading preview").click();
		await panel.getByLabel("Delete color grading preset").click();

		const previewCanvas = page.getByTestId("color-preview-canvas").first();
		await expect(previewCanvas).toBeVisible();
		await expect
			.poll(() =>
				previewCanvas.evaluate((canvas: HTMLCanvasElement) => {
					const context = canvas.getContext("2d");
					if (!context || canvas.width === 0 || canvas.height === 0) return 0;
					const pixels = context.getImageData(
						0,
						0,
						canvas.width,
						canvas.height
					).data;
					let visible = 0;
					for (let index = 3; index < pixels.length; index += 64) {
						if (pixels[index] > 0) visible += 1;
					}
					return visible;
				})
			)
			.toBeGreaterThan(0);
		await capture({
			name: "09-graded-preview.png",
			target: page.getByTestId("preview-panel"),
		});

		const state = await readColor({ page });
		expect(state.color.basic).toMatchObject({
			highlights: -18,
			shadows: 24,
			vibrance: 32,
			grain: 8,
		});
		expect(state.color.keyframes?.["basic.exposure"]).toHaveLength(2);
		expect(state.color.smart).toMatchObject({
			enabled: true,
			status: "ready",
			referenceName: "sample-image.png",
		});
		expect(state.color.lut).toMatchObject({
			enabled: true,
			presetId: "cinematic",
			intensity: 72,
			skinProtection: 45,
		});
		expect(state.color.lut.cube?.values.length).toBeGreaterThan(1_000);
		expect(state.color.hsl.ranges.red).toMatchObject({
			hue: 18,
			saturation: 28,
		});
		expect(state.color.keyframes?.["hsl.red.hue"]).toHaveLength(2);
		expect(state.color.curves.master).toHaveLength(3);
		expect(state.color.secondaryCurves).toMatchObject({
			enabled: true,
			mix: 100,
		});
		expect(
			state.color.secondaryCurves.hueVsSaturation.points.length
		).toBeGreaterThan(3);
		expect(state.color.secondaryCurves.hueVsHue.points.length).toBeGreaterThan(
			2
		);
		expect(state.color.secondaryCurves.hueVsLuminance.points).toHaveLength(3);
		expect(
			state.color.secondaryCurves.luminanceVsSaturation.points
		).toHaveLength(3);
		expect(
			state.color.secondaryCurves.saturationVsSaturation.points
		).toHaveLength(3);
		expect(
			state.color.secondaryCurves.hueVsSaturation.samples.some(
				(value: number) => Math.abs(value - 0.5) > 0.01
			)
		).toBe(true);
		expect(
			state.color.curveShapeKeyframes?.["secondaryCurves.hueVsSaturation"]
		).toHaveLength(2);
		expect(state.color.wheels.shadows.x).toBeLessThan(0);
		expect(state.color.wheels.offset.x).toBeGreaterThan(0);
		expect(state.color.wheels.strength).toBe(80);
		expect(state.color.wheels.mode).toBe("lift-gamma-gain");
		expect(state.color.mask.maskIds).toHaveLength(1);
		expect(state.color.management).toMatchObject({
			enabled: true,
			inputSpace: "display-p3",
			workingSpace: "acescg",
			outputSpace: "rec709",
			toneMapping: "aces",
			peakNits: 1_000,
		});
		expect(state.masks).toHaveLength(1);
		expect(state.legacy).toMatchObject({ saturation: 0 });

		await expectColorExportParity({ page, electronApp, outputDir });
	});
});
