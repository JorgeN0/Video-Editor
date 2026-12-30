import { describe, expect, it } from "vitest";
import {
	buildTextTemplateResourcePackages,
	getTextTemplateCatalogThumbnailUrl,
	getTextTemplateResource,
	getTextTemplateResourceFiles,
} from "../text-resource-catalog";
import {
	TEXT_TEMPLATE_DEFINITIONS,
	type TextTemplateDefinition,
} from "../text-template-registry";

function createDefinition({
	category = "basic",
	id,
	packageId,
	premium = false,
	withResource = true,
}: {
	category?: TextTemplateDefinition["category"];
	id: string;
	packageId?: string;
	premium?: boolean;
	withResource?: boolean;
}): TextTemplateDefinition {
	return {
		id,
		name: id,
		category,
		groupId: "new-text",
		variantId: "plain",
		content: id,
		stylePresetId: "clean-white",
		keywords: [id, category, "text", "resource", "test"],
		premium,
		resource: withResource
			? {
					assetId: `asset-${id}`,
					packageId: packageId ?? `package-${category}`,
					version: premium ? 2 : 1,
					entitlement: premium ? "svip" : "free",
					cacheKey: `text-assets/${packageId ?? `package-${category}`}/${id}@1`,
					sizeKb: premium ? 384 : 128,
				}
			: undefined,
		catalogVisible: true,
	};
}

function isConcreteTextAssetUrl({ url }: { url: string }): boolean {
	return url.startsWith("/text-assets/");
}

describe("text resource catalog", () => {
	it("resolves explicit and legacy template resources", () => {
		expect(
			getTextTemplateResource({
				definition: createDefinition({ id: "explicit", packageId: "pack-a" }),
			})
		).toMatchObject({
			assetId: "asset-explicit",
			packageId: "pack-a",
			entitlement: "free",
		});
		expect(
			getTextTemplateResource({
				definition: createDefinition({
					id: "legacy-premium",
					premium: true,
					withResource: false,
				}),
			})
		).toMatchObject({
			assetId: "text-legacy-legacy-premium",
			packageId: "text-new-text-basic",
			entitlement: "svip",
			sizeKb: 384,
		});
	});

	it("builds deterministic file URLs for resource records", () => {
		expect(
			getTextTemplateResourceFiles({
				definition: createDefinition({ id: "poster", packageId: "pack-a" }),
			})
		).toEqual({
			thumbnailUrl:
				"/text-assets/pack-a/poster@1/thumbnail.webp",
			sourceUrl:
				"/text-assets/pack-a/poster@1/template.json",
			packageUrl:
				"/text-assets/pack-a/poster@1/template.qctext",
			byteSize: 128 * 1024,
			thumbnailByteSize: Math.round(128 * 1024 * 0.18),
			sourceByteSize: 128 * 1024,
			packageByteSize: 128 * 1024,
		});
	});

	it("resolves generated bundled file metadata", () => {
		const downloadedDefinition = TEXT_TEMPLATE_DEFINITIONS[0];

		expect(downloadedDefinition).toBeDefined();
		expect(
			getTextTemplateResourceFiles({
				definition: downloadedDefinition as TextTemplateDefinition,
			})
		).toMatchObject({
			thumbnailUrl: expect.stringMatching(
				/^\/text-assets\/.+\/thumbnail\.webp$/
			),
			sourceUrl: expect.stringMatching(/^\/text-assets\/.+\/template\.json$/),
			packageUrl: expect.stringMatching(
				/^\/text-assets\/.+\/template\.qctext$/
			),
			thumbnailChecksumSha256: expect.stringMatching(/^[a-f0-9]{64}$/),
			sourceChecksumSha256: expect.stringMatching(/^[a-f0-9]{64}$/),
			packageChecksumSha256: expect.stringMatching(/^[a-f0-9]{64}$/),
			provenance: {
				pipeline: expect.any(String),
				source: "generated",
			},
		});
	});

	it("uses bundled generated files for other templates when available", () => {
		const bundledDefinition = TEXT_TEMPLATE_DEFINITIONS.find(
			(definition) => definition.category === "red" && definition.variantId !== "plain"
		);

		expect(bundledDefinition).toBeDefined();
		expect(
			getTextTemplateResourceFiles({
				definition: bundledDefinition as TextTemplateDefinition,
			})
		).toMatchObject({
			thumbnailUrl: expect.stringMatching(
				/^\/text-assets\/.+\/thumbnail\.webp$/
			),
			sourceUrl: expect.stringMatching(/^\/text-assets\/.+\/template\.json$/),
			packageUrl: expect.stringMatching(
				/^\/text-assets\/.+\/template\.qctext$/
			),
		});
	});

	it("uses generated thumbnails for catalog cards before a template is used", () => {
		const remoteDefinition = TEXT_TEMPLATE_DEFINITIONS.find(
			(definition) => definition.category === "red" && definition.variantId !== "plain"
		);

		expect(remoteDefinition).toBeDefined();
		expect(
			getTextTemplateCatalogThumbnailUrl({
				definition: remoteDefinition as TextTemplateDefinition,
			})
		).toMatch(/^\/text-assets\/.+\/thumbnail\.webp$/);
		expect(
			getTextTemplateResourceFiles({
				definition: remoteDefinition as TextTemplateDefinition,
			})
		).toMatchObject({
			thumbnailUrl: expect.stringMatching(
				/^\/text-assets\/.+\/thumbnail\.webp$/
			),
		});
	});

	it("resolves every registered template to concrete publishable files", () => {
		const missingConcreteUrls: string[] = [];
		const missingBundledChecksums: string[] = [];

		for (const definition of TEXT_TEMPLATE_DEFINITIONS) {
			const files = getTextTemplateResourceFiles({ definition });
			const fileUrls = [files.thumbnailUrl, files.sourceUrl, files.packageUrl];

			for (const url of fileUrls) {
				if (url.startsWith("qcut-text-asset://")) {
					missingConcreteUrls.push(`${definition.id}:${url}`);
					continue;
				}
				if (!isConcreteTextAssetUrl({ url })) {
					missingConcreteUrls.push(`${definition.id}:${url}`);
				}
			}

			if (
				!files.thumbnailChecksumSha256 ||
				!files.sourceChecksumSha256 ||
				!files.packageChecksumSha256
			) {
				missingBundledChecksums.push(definition.id);
			}
		}

		expect(missingConcreteUrls).toEqual([]);
		expect(missingBundledChecksums).toEqual([]);
	});

	it("groups resources into package summaries", () => {
		const packages = buildTextTemplateResourcePackages({
			definitions: [
				createDefinition({ id: "first", packageId: "shared" }),
				createDefinition({
					category: "title",
					id: "second",
					packageId: "shared",
					premium: true,
				}),
				createDefinition({ id: "legacy", withResource: false }),
			],
		});

		expect(
			packages.map((resourcePackage) => resourcePackage.packageId)
		).toEqual(["shared", "text-new-text-basic"]);
		expect(packages[0]).toMatchObject({
			entitlement: "svip",
			assetIds: ["asset-first", "asset-second"],
			categories: ["basic", "title"],
			groupIds: ["new-text"],
			sizeKb: 512,
			version: 2,
		});
	});
});
