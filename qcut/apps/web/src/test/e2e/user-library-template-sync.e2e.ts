import { mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { createTestProject, expect, test } from "./helpers/electron-helpers";
import { stubExportSaveDialog } from "./helpers/e2e-export-helpers";

const artifactDirectory = path.resolve(
	process.cwd(),
	"output/playwright/custom-template"
);
const customTemplateId = "e2e-custom-story";
const customTemplateName = "Custom Story";

interface TemplateEnvelope {
	templates?: Array<Record<string, unknown>>;
}

test("exports, imports, and deletes a custom template", async ({
	electronApp,
	page,
}) => {
	test.setTimeout(120_000);
	await mkdir(artifactDirectory, { recursive: true });
	await createTestProject(page, "Custom Template E2E");
	await page.getByTestId("templates-panel-tab").click();

	const workbench = page.getByTestId("timeline-template-workbench");
	await expect(workbench).toBeVisible();
	const exportedPath = path.join(
		artifactDirectory,
		"exported-built-in.qcut-template.json"
	);
	await rm(exportedPath, { force: true });
	await stubExportSaveDialog({ electronApp, outputPath: exportedPath });
	await workbench.getByTestId("export-timeline-template").click();
	await expect(page.getByText("Template exported")).toBeVisible();

	const exported = JSON.parse(
		await readFile(exportedPath, "utf8")
	) as TemplateEnvelope;
	const builtInTemplate = exported.templates?.[0];
	if (!builtInTemplate) throw new Error("Exported template is empty");
	const customTemplate = {
		...builtInTemplate,
		id: customTemplateId,
		name: customTemplateName,
		version: "1.0.0",
	};
	await page.getByLabel("Import timeline template").setInputFiles({
		name: "custom.qcut-template.json",
		mimeType: "application/json",
		buffer: Buffer.from(JSON.stringify({ templates: [customTemplate] })),
	});
	await expect(page.getByText("1 custom template imported")).toBeVisible();
	await expect(workbench.locator("h3")).toHaveText(customTemplateName);
	await expect(workbench.getByTestId("delete-timeline-template")).toBeVisible();

	await page.screenshot({
		path: path.join(artifactDirectory, "01-custom-template-imported.png"),
		animations: "disabled",
	});

	await workbench.getByTestId("delete-timeline-template").click();
	await expect(page.getByText("Custom template deleted")).toBeVisible();
});
