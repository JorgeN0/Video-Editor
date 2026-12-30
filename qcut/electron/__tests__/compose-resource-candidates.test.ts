import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { discoverComposeLabCandidates } from "../native-pipeline/compose/compose-lab-candidates";
import { discoverComposeResources } from "../native-pipeline/compose/compose-resource-broker";
import {
	discoverComposeGeneratedMedia,
	resolveComposeGeneratedMedia,
} from "../native-pipeline/compose/compose-generated-media";
import type {
	ComposeAssetReference,
	ComposeSnapshot,
} from "../native-pipeline/compose/compose-protocol";
import type { EditorApiClient } from "../native-pipeline/editor/editor-api-client";

const directories: string[] = [];
afterEach(async () => {
	vi.unstubAllEnvs();
	await Promise.all(
		directories
			.splice(0)
			.map((path) => rm(path, { recursive: true, force: true }))
	);
});

describe("Compose lab candidates", () => {
	it("keeps transitions available when Sticker Lab configuration is corrupt", async () => {
		const profile = await mkdtemp(join(tmpdir(), "compose-sticker-config-"));
		directories.push(profile);
		await writeFile(join(profile, "sticker-lab-root.json"), "broken json");
		vi.stubEnv("QCUT_USER_DATA_DIR", profile);
		vi.stubEnv("QCUT_STICKER_LAB_ROOT", "");
		const discoverStickers = vi.fn();
		const inspectJianyingTransitions = vi.fn().mockResolvedValue(null);
		const result = await discoverComposeResources({
			dependencies: {
				discoverStickers,
				inspectJianyingTransitions,
			},
		});
		expect(discoverStickers).not.toHaveBeenCalled();
		expect(inspectJianyingTransitions).toHaveBeenCalledTimes(1);
		expect(
			result.resources.some(({ assetType }) => assetType === "transition")
		).toBe(true);
		expect(
			result.resources.some(({ assetType }) => assetType === "sticker")
		).toBe(false);
		expect(result.warnings).toEqual([expect.stringContaining("Sticker Lab:")]);
	});
	it("enumerates fonts, fancy words, templates, animations and filters without private paths", async () => {
		const result = await discoverComposeLabCandidates({
			dependencies: {
				fonts: vi.fn().mockResolvedValue({
					entries: [
						{
							fontId: "font",
							fullName: "Title Font",
							familyName: "Family",
							subfamilyName: "Regular",
							filePaths: ["/private/font"],
						},
					],
				}),
				text: vi.fn().mockResolvedValue({
					styles: {
						styles: [
							{
								styleId: "fancy",
								packageKind: "TextStyle",
								compatibility: "flat-compatible",
								approximation: {},
								categoryIds: [],
								fillKind: "solid",
							},
							{
								styleId: "template",
								packageKind: "InfoSticker",
								compatibility: "native-runtime",
								runtimeReference: {},
								categoryIds: [],
								fillKind: "solid",
							},
							{
								styleId: "preview",
								packageKind: "TextStyle",
								compatibility: "preview-only",
								categoryIds: [],
								fillKind: "texture",
							},
						],
					},
					animations: {
						animations: [
							{ animationId: "animation", slot: "entrance", duration: 1 },
						],
					},
				}),
				filters: vi.fn().mockResolvedValue({
					cards: [
						{
							resourceId: "filter",
							title: "Cool",
							categories: [],
							available: true,
							implementation: "lut",
						},
						{ resourceId: "missing", available: false },
					],
				}),
			},
		});
		expect(result.resources.map(({ assetType }) => assetType)).toEqual([
			"font",
			"fancy-word",
			"text-template",
			"text-animation",
			"filter",
		]);
		expect(JSON.stringify(result)).not.toContain("/private/");
		expect(
			result.resources.find(({ assetId }) => assetId === "template")
				?.capabilities?.requiresLocalRuntime
		).toBe(true);
	});
	it("keeps other labs available when one catalog fails", async () => {
		const result = await discoverComposeLabCandidates({
			dependencies: {
				fonts: vi.fn().mockRejectedValue(new Error("/private/path")),
				text: vi.fn().mockResolvedValue({
					styles: { styles: [] },
					animations: { animations: [] },
				}),
				filters: vi.fn().mockResolvedValue({ cards: [] }),
			},
		});
		expect(result.warnings).toEqual([
			"Compose Font Lab discovery unavailable.",
		]);
	});
	it("applies the per-type limit to the expanded pool, including generated media", async () => {
		const candidate: ComposeAssetReference = {
			provider: "local",
			assetType: "font",
			assetId: "font",
			availability: "ready",
			displayName: "Travel",
		};
		const result = await discoverComposeResources({
			perTypeLimit: 1,
			query: "Travel",
			generatedMedia: [
				{
					...candidate,
					assetType: "generated-media",
					assetId: "generated",
					capabilities: {
						editorApply: true,
						editorExport: true,
						preview: true,
						headlessRender: true,
					},
				},
			],
			dependencies: {
				discoverLabs: vi.fn().mockResolvedValue({
					resources: [
						{ ...candidate, assetId: "other", displayName: "Other" },
						candidate,
					],
					warnings: [],
				}),
				discoverStickers: vi.fn().mockResolvedValue({ catalogs: [] }),
				inspectJianyingTransitions: vi.fn().mockResolvedValue(null),
			},
		});
		expect(
			result.resources
				.filter(({ assetType }) => assetType === "font")
				.map(({ assetId }) => assetId)
		).toEqual(["font"]);
		expect(
			result.resources.some(({ assetType }) => assetType === "generated-media")
		).toBe(true);
	});
	it("only resolves saved generation outputs from the same project and rejects changed files", async () => {
		const directory = await mkdtemp(join(tmpdir(), "compose-generated-"));
		directories.push(directory);
		const localPath = join(directory, "image.png");
		await writeFile(localPath, "original");
		const item = {
			id: "image",
			name: "Generated",
			type: "image",
			localPath,
			metadata: { generatedAt: "2026-09-06" },
		};
		const get = vi.fn().mockResolvedValue({
			state: {
				project: { activeProject: { id: "project" } },
				media: {
					items: [
						item,
						{ ...item, id: "unsaved", unsaved: true },
						{ ...item, id: "missing", localPath: join(directory, "missing") },
					],
				},
			},
		});
		const client = { get } as unknown as Pick<EditorApiClient, "get">;
		const assets = await discoverComposeGeneratedMedia({
			client,
			projectId: "project",
		});
		expect(assets).toHaveLength(1);
		expect(
			(
				await resolveComposeGeneratedMedia({
					client,
					projectId: "project",
					reference: { ...assets[0], localPath: "/forged" },
				})
			).localPath
		).toBe(localPath);
		await writeFile(localPath, "replacement-longer");
		await expect(
			resolveComposeGeneratedMedia({
				client,
				projectId: "project",
				reference: assets[0],
			})
		).rejects.toThrow("not saved");
		await expect(
			discoverComposeGeneratedMedia({ client, projectId: "other" })
		).rejects.toThrow("project changed");
	});
});

