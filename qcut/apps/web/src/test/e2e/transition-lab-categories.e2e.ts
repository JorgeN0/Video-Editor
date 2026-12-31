import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { Locator } from "@playwright/test";
import { createTestProject, expect, test } from "./helpers/electron-helpers";

const categories = [
	{ label: "Dissolve", count: 40 },
	{ label: "Split", count: 40 },
	{ label: "Glitch", count: 40 },
	{ label: "Light effects", count: 40 },
	{ label: "Interactive emoji", count: 40 },
	{ label: "Slideshow", count: 40 },
	{ label: "Blur", count: 40 },
	{ label: "Distortion", count: 40 },
	{ label: "Shooting", count: 40 },
	{ label: "Camera moves", count: 40 },
	{ label: "Nature", count: 40 },
	{ label: "Variety", count: 40 },
	{ label: "MG animation", count: 40 },
] as const;

async function assertCategory({
	sidebar,
	index,
}: {
	sidebar: Locator;
	index: number;
}): Promise<void> {
	const category = categories[index];
	if (!category) return;
	const tab = sidebar.getByRole("button", {
		name: new RegExp(`${category.label}\\s+${category.count} 个转场`),
	});
	await expect(tab).toBeVisible();
	await assertCategory({ sidebar, index: index + 1 });
}

test("indexes 520 local Jianying transitions with real lazy previews", async ({
	page,
}) => {
	test.setTimeout(240_000);
	await page.setViewportSize({ width: 1440, height: 1000 });
	await createTestProject(page, "Transition Lab Categories E2E");
	await page.getByTestId("transitions-panel-tab").click();
	const view = page.getByTestId("transitions-view");
	await expect(view).toBeVisible();
	const sidebar = view.getByTestId("transition-sidebar");
	const effectsToggle = sidebar.getByRole("button", {
		name: "Transitions",
		exact: true,
	});
	const labButton = sidebar.getByRole("button", {
		name: "Transition Lab",
		exact: true,
	});
	const screenshotDirectory = path.resolve(
		process.cwd(),
		"output/playwright/transition-lab"
	);
	await mkdir(screenshotDirectory, { recursive: true });
	await expect(effectsToggle).toHaveAttribute("aria-expanded", "true");
	await page.screenshot({
		path: path.join(screenshotDirectory, "transition-sidebar-expanded.png"),
		animations: "disabled",
	});
	await effectsToggle.click();
	await expect(effectsToggle).toHaveAttribute("aria-expanded", "false");
	await expect(
		sidebar.getByRole("button", { name: "Trending", exact: true })
	).toHaveCount(0);
	await expect(labButton).toBeVisible();
	await page.screenshot({
		path: path.join(screenshotDirectory, "transition-sidebar-collapsed.png"),
		animations: "disabled",
	});
	await labButton.click();

	await expect(view.getByText("526 个转场", { exact: true })).toBeVisible();
	await expect(view.getByRole("tab", { name: /全部\s+526/ })).toBeVisible();
	await expect(
		view.getByRole("tab", { name: /Offcut Shader\s+6/ })
	).toBeVisible();
	const localSourceTab = view.getByRole("tab", {
		name: /本机剪映\s+520/,
	});
	await expect(localSourceTab).toBeVisible();
	await localSourceTab.click();
	await expect(view.getByText("520 个转场", { exact: true })).toBeVisible();
	await expect(
		sidebar.getByRole("button", { name: /全部\s+520 个转场/ })
	).toBeVisible();
	await assertCategory({ sidebar, index: 0 });

	await sidebar.getByRole("button", { name: /运镜\s+40 个转场/ }).click();
	const search = view.getByRole("textbox", { name: "Search transitions" });
	await search.fill("7049979667406656014");
	await expect(
		view.getByTestId("transition-card-jianying-local-3d-space")
	).toBeVisible();
	await search.clear();
	await expect(
		view.locator('video[aria-label$="本机动画预览"]').first()
	).toBeVisible({ timeout: 120_000 });

	await page.screenshot({
		path: path.join(screenshotDirectory, "jianying-categories.png"),
		animations: "disabled",
	});
});
