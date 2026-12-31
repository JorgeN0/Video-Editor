import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import { createTestProject, expect, test } from "./helpers/electron-helpers";

const artifactDirectory = path.resolve(
	process.cwd(),
	"output/playwright/qcut-p2-content-ecosystem"
);

async function expectNoHorizontalOverflow({
	locator,
}: {
	locator: Locator;
}): Promise<void> {
	await expect(locator).toBeVisible();
	const overflow = await locator.evaluate((element) => ({
		clientWidth: element.clientWidth,
		scrollWidth: element.scrollWidth,
	}));
	expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 2);
}

test.describe("P2 content ecosystem", () => {
	test("uses shared text styles, stickers, and the sound library", async ({
		page,
		electronApp,
	}) => {
		test.setTimeout(180_000);
		await mkdir(artifactDirectory, { recursive: true });
		await electronApp.evaluate(({ BrowserWindow }) => {
			BrowserWindow.getAllWindows()[0]?.setBounds({
				x: 20,
				y: 20,
				width: 1800,
				height: 1040,
			});
		});
		await createTestProject(page, "P2 Content Ecosystem");

		await page.getByTestId("text-panel-tab").click();
		const textPanel = page.getByTestId("text-panel");
		await expect(textPanel).toBeVisible();
		// Templates sit in a category rail; 口播卡片像素 is a free yellow-pop card.
		await textPanel.getByRole("button", { name: "Smart styling" }).click();
		await textPanel
			.getByRole("button", { name: "Talking head card", exact: true })
			.click();
		const socialHookTemplate = textPanel.getByRole("button", {
			name: "添加文字模板 口播卡片像素",
			exact: true,
		});
		await expect(socialHookTemplate).toBeVisible();
		await socialHookTemplate.click();
		await expect(
			page.locator(
				'[data-testid="timeline-track"][data-track-type="text"] [data-testid="timeline-element"]'
			)
		).toHaveCount(1);
		await expectNoHorizontalOverflow({ locator: textPanel });
		await page.screenshot({
			path: path.join(artifactDirectory, "01-shared-text-templates.png"),
			animations: "disabled",
		});

		await page.getByTestId("stickers-panel-tab").click();
		const stickersPanel = page.getByTestId("stickers-panel");
		await expect(stickersPanel).toBeVisible();
		await stickersPanel.getByTestId("sticker-item").first().click();
		// Each placed sticker renders one visual and one interaction layer; library
		// items carry data-sticker-id too, so count the visual layer only.
		await expect(
			page.locator('[data-sticker-id][data-sticker-render-mode="visual"]')
		).toHaveCount(1);
		await expect(
			page.locator(
				'[data-testid="timeline-track"][data-track-type="sticker"] [data-testid="timeline-element"]'
			)
		).toHaveCount(1);
		await expectNoHorizontalOverflow({ locator: stickersPanel });
		await page.screenshot({
			path: path.join(artifactDirectory, "02-sticker-timeline.png"),
			animations: "allow",
		});

		await page.getByTestId("audio-panel-tab").click();
		const audioLibrary = page.getByTestId("audio-library");
		await expect(audioLibrary).toBeVisible();
		// Transition whooshes live in the collapsed 音效库 group.
		await audioLibrary.getByRole("button", { name: "音效库" }).click();
		await expect(
			audioLibrary.getByRole("button", { name: "Transitions", exact: true })
		).toBeVisible();
	});
});
