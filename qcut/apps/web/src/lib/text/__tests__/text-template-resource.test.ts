import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { TextAnimationsV1, TextElement } from "@/types/timeline";
import { describe, expect, it, vi } from "vitest";
import {
	loadTextTemplatePackageSource,
	parseTextTemplatePackage,
	resolveTextTemplatePackForTimeline,
	resolveTextTemplateForTimeline,
} from "../text-template-resource";
import { buildTextTemplatePack } from "../text-template-packs";
import {
	TEXT_TEMPLATE_DEFINITIONS,
	buildTextTemplate,
	getTextTemplateDefinitionsByCategory,
	type TextTemplateDefinition,
} from "../text-template-registry";

const REPO_ROOT = join(
	dirname(fileURLToPath(import.meta.url)),
	"../../../../../.."
);

const CANONICAL_SCALE_TEXT_ANIMATIONS = {
	schemaVersion: 1,
	entrance: {
		sourcePreset: { id: "scale-up", version: 1 },
		timing: {
			delay: 0.1,
			duration: 0.55,
			easing: "easeOut",
		},
		sequence: {
			order: "forward",
			seed: 42,
			staggerRatio: 0,
			unit: "all",
		},
		target: "textAndBackground",
		effect: {
			fade: true,
			hiddenScale: 0.35,
			kind: "scale",
			overshoot: 0.04,
		},
	},
} as const satisfies TextAnimationsV1;

function textDefinition({
	sizeKb = 1,
}: {
	sizeKb?: number;
} = {}): TextTemplateDefinition {
	return {
		id: "remote-resource-test",
		name: "Remote resource test",
		category: "red",
		groupId: "fancy",
		variantId: "plain",
		content: "Fancy text",
		stylePresetId: "clean-white",
		keywords: ["remote", "resource", "test"],
		premium: false,
		resource: {
			assetId: "asset-remote-resource-test",
			packageId: "package-remote-resource-test",
			version: 1,
			entitlement: "free",
			cacheKey: "text-assets/package-remote-resource-test/plain@1",
			sizeKb,
		},
		catalogVisible: true,
	};
}

function checksum({ value }: { value: string }): string {
	return createHash("sha256").update(Buffer.from(value)).digest("hex");
}

async function localTextAssetResponse({
	url,
}: {
	url: string;
}): Promise<Response> {
	const filePath = join(REPO_ROOT, "apps/web/public", url.replace(/^\/+/, ""));
	const bytes = await readFile(filePath);
	const mimeType = url.endsWith(".webp")
		? "image/webp"
		: url.endsWith(".qctext")
			? "application/vnd.qcut.text-template+json"
			: "application/json";
	return new Response(new Uint8Array(bytes), {
		headers: {
			"content-length": String(bytes.byteLength),
			"content-type": mimeType,
		},
		status: 200,
	});
}

function packageText({
	content = "Package content",
	definition,
	includeResources = true,
	includeTemplatePack = false,
	packElementTextAnimations,
	resourcesOverride,
	templateTextAnimations,
	templateOverrides,
}: {
	content?: string;
	definition: TextTemplateDefinition;
	includeResources?: boolean;
	includeTemplatePack?: boolean;
	packElementTextAnimations?: readonly unknown[];
	resourcesOverride?: unknown[];
	templateTextAnimations?: unknown;
	templateOverrides?: Partial<TextElement>;
}): string {
	const resource = definition.resource;
	if (!resource) throw new Error("Expected text definition resource");
	const sourceByteSize = resource.sizeKb * 1024;
	const thumbnailByteSize = Math.round(sourceByteSize * 0.18);
	const resources = includeResources
		? (resourcesOverride ?? [
				{
					byteSize: thumbnailByteSize,
					checksumSha256: checksum({
						value: "t".repeat(thumbnailByteSize),
					}),
					mimeType: "image/webp",
					path: "thumbnail.webp",
					role: "thumbnail",
					url: `${resource.cacheKey}/thumbnail.webp`,
				},
				{
					byteSize: sourceByteSize,
					checksumSha256: checksum({ value: "s".repeat(sourceByteSize) }),
					mimeType: "application/json",
					path: "template.json",
					role: "source",
					url: `${resource.cacheKey}/template.json`,
				},
			])
		: undefined;
	const templatePack = includeTemplatePack
		? {
				id: `pack-${definition.id}`,
				name: `${definition.name} pack`,
				category: definition.category,
				copySlots: [
					{
						defaultContent: content,
						elementIndex: 0,
						id: "headline",
						label: "Main title",
					},
					{
						defaultContent: "Subtitle",
						elementIndex: 1,
						id: "subhead",
						label: "Subtitle",
					},
				],
				elements: [
					{
						id: "pack-title",
						type: "text",
						name: "Pack title",
						content,
						color: "#ffffff",
						fontFamily: "Inter",
						fontSize: 48,
						height: 120,
						width: 640,
						x: 80,
						y: 120,
						textAlign: "left",
						...(packElementTextAnimations?.[0] === undefined
							? {}
							: {
									textAnimations: packElementTextAnimations[0],
								}),
					},
					{
						id: "pack-subtitle",
						type: "text",
						name: "Pack subtitle",
						content: "Subtitle",
						color: "#facc15",
						fontFamily: "Inter",
						fontSize: 28,
						height: 72,
						width: 520,
						x: 80,
						y: 240,
						textAlign: "left",
						...(packElementTextAnimations?.[1] === undefined
							? {}
							: {
									textAnimations: packElementTextAnimations[1],
								}),
					},
				],
			}
		: undefined;
	return JSON.stringify({
		schemaVersion: 1,
		kind: "qcut-text-template-package",
		assetId: resource.assetId,
		packageId: resource.packageId,
		version: resource.version,
		cacheKey: resource.cacheKey,
		files: {
			thumbnail: "thumbnail.webp",
			source: "template.json",
		},
		resources,
		source: {
			schemaVersion: 1,
			assetId: resource.assetId,
			packageId: resource.packageId,
			version: resource.version,
			template: {
				id: `package-${definition.id}`,
				type: "text",
				name: `${definition.name} Package`,
				content,
				color: "#ffffff",
				fontFamily: "Inter",
				fontSize: 48,
				height: 120,
				width: 640,
				x: 80,
				y: 120,
				...templateOverrides,
				...(templateTextAnimations === undefined
					? {}
					: { textAnimations: templateTextAnimations }),
			},
			templatePack,
		},
	});
}

function padJsonTextToByteLength({
	targetBytes,
	text,
}: {
	targetBytes: number;
	text: string;
}): string {
	const byteLength = Buffer.byteLength(text);
	if (byteLength > targetBytes) {
		throw new Error(`Fixture text exceeds ${targetBytes} bytes`);
	}
	return `${text}${" ".repeat(targetBytes - byteLength)}`;
}

describe("text template packages", () => {
	it("parses qctext package template payloads", () => {
		const definition = textDefinition();

		expect(
			parseTextTemplatePackage({
				text: packageText({ content: "Cached package", definition }),
			})
		).toMatchObject({
			assetId: "asset-remote-resource-test",
			cacheKey: "text-assets/package-remote-resource-test/plain@1",
			packageId: "package-remote-resource-test",
			template: {
				content: "Cached package",
				type: "text",
			},
			version: 1,
		});
	});

	it("normalizes and preserves canonical text animations from qctext templates", () => {
		const definition = textDefinition();

		expect(
			parseTextTemplatePackage({
				text: packageText({
					definition,
					templateTextAnimations: CANONICAL_SCALE_TEXT_ANIMATIONS,
				}),
			}).template.textAnimations
		).toEqual(CANONICAL_SCALE_TEXT_ANIMATIONS);
	});

	it("rejects unsupported future text animation schemas", () => {
		const definition = textDefinition();

		expect(() =>
			parseTextTemplatePackage({
				text: packageText({
					definition,
					templateTextAnimations: {
						schemaVersion: 2,
						entrance: CANONICAL_SCALE_TEXT_ANIMATIONS.entrance,
					},
				}),
			})
		).toThrow("Unsupported Offcut text animation schema version: 2");
	});

	it("parses qctext package companion resource manifests", () => {
		const definition = textDefinition();

		expect(
			parseTextTemplatePackage({
				text: packageText({
					content: "Cached package",
					definition,
					includeResources: true,
				}),
			})
		).toMatchObject({
			resources: [
				{
					byteSize: 184,
					checksumSha256: checksum({ value: "t".repeat(184) }),
					mimeType: "image/webp",
					path: "thumbnail.webp",
					role: "thumbnail",
					url: "text-assets/package-remote-resource-test/plain@1/thumbnail.webp",
				},
				{
					byteSize: 1024,
					checksumSha256: checksum({ value: "s".repeat(1024) }),
					mimeType: "application/json",
					path: "template.json",
					role: "source",
					url: "text-assets/package-remote-resource-test/plain@1/template.json",
				},
			],
		});
	});

	it("rejects qctext packages without companion resource manifests", () => {
		const definition = textDefinition();

		expect(() =>
			parseTextTemplatePackage({
				text: packageText({ definition, includeResources: false }),
			})
		).toThrow("Invalid Offcut text template package resources");
	});

	it("rejects qctext packages with incomplete companion resources", () => {
		const definition = textDefinition();

		expect(() =>
			parseTextTemplatePackage({
				text: packageText({
					definition,
					resourcesOverride: [
						{
							byteSize: 184,
							checksumSha256: checksum({ value: "t".repeat(184) }),
							mimeType: "image/webp",
							path: "thumbnail.webp",
							role: "thumbnail",
							url: "text-assets/package-remote-resource-test/plain@1/thumbnail.webp",
						},
					],
				}),
			})
		).toThrow(
			"Incomplete Offcut text template package resources: missing source"
		);
	});

	it("rejects qctext packages with duplicate companion resource roles", () => {
		const definition = textDefinition();

		expect(() =>
			parseTextTemplatePackage({
				text: packageText({
					definition,
					resourcesOverride: [
						{
							byteSize: 184,
							checksumSha256: checksum({ value: "t".repeat(184) }),
							mimeType: "image/webp",
							path: "thumbnail.webp",
							role: "thumbnail",
							url: "text-assets/package-remote-resource-test/plain@1/thumbnail.webp",
						},
						{
							byteSize: 185,
							checksumSha256: checksum({ value: "x".repeat(185) }),
							mimeType: "image/webp",
							path: "thumbnail-copy.webp",
							role: "thumbnail",
							url: "text-assets/package-remote-resource-test/plain@1/thumbnail-copy.webp",
						},
					],
				}),
			})
		).toThrow(
			"Duplicate Offcut text template package resource role: thumbnail"
		);
	});

	it("parses qctext package template pack payloads", () => {
		const definition = getTextTemplateDefinitionsByCategory({
			category: "headline-template",
		})[0];
		if (!definition) throw new Error("Expected a headline template definition");

		expect(
			parseTextTemplatePackage({
				text: packageText({
					content: "Pack title",
					definition,
					includeTemplatePack: true,
				}),
			})
		).toMatchObject({
			templatePack: {
				category: "headline-template",
				copySlots: [
					{
						defaultContent: "Pack title",
						elementIndex: 0,
						id: "headline",
						label: "Main title",
					},
					{
						defaultContent: "Subtitle",
						elementIndex: 1,
						id: "subhead",
						label: "Subtitle",
					},
				],
				elements: [
					{ content: "Pack title", type: "text" },
					{ content: "Subtitle", type: "text" },
				],
				id: `pack-${definition.id}`,
			},
		});
	});

	it("preserves canonical text animations on qctext template pack elements", () => {
		const definition = getTextTemplateDefinitionsByCategory({
			category: "headline-template",
		})[0];
		if (!definition) throw new Error("Expected a headline template definition");

		expect(
			parseTextTemplatePackage({
				text: packageText({
					definition,
					includeTemplatePack: true,
					packElementTextAnimations: [CANONICAL_SCALE_TEXT_ANIMATIONS],
				}),
			}).templatePack?.elements[0]?.textAnimations
		).toEqual(CANONICAL_SCALE_TEXT_ANIMATIONS);
	});

	it("loads bundled package files through fetch", async () => {
		const definition = TEXT_TEMPLATE_DEFINITIONS[0];
		if (!definition)
			throw new Error("Expected a bundled text template fixture");
		const fetchImpl = vi.fn<typeof fetch>(async (input) =>
			localTextAssetResponse({ url: String(input) })
		);

		await expect(
			loadTextTemplatePackageSource({
				definition,
				fetchImpl,
			})
		).resolves.toMatchObject({
			template: {
				content: definition.content,
			},
		});
		expect(fetchImpl).toHaveBeenCalledWith(
			expect.stringMatching(/^\/text-assets\/.+\/template\.qctext$/)
		);
	});

	it("rejects package resource manifests that drift from asset files at runtime", async () => {
		const definition = textDefinition({ sizeKb: 2 });
		const packageBody = padJsonTextToByteLength({
			targetBytes: 2048,
			text: packageText({
				definition,
				resourcesOverride: [
					{
						byteSize: 369,
						checksumSha256: checksum({ value: "t".repeat(369) }),
						mimeType: "image/webp",
						path: "thumbnail.webp",
						role: "thumbnail",
						url: "text-assets/package-remote-resource-test/plain@1/thumbnail.webp",
					},
					{
						byteSize: 2000,
						checksumSha256: checksum({ value: "s".repeat(2048) }),
						mimeType: "application/json",
						path: "template.json",
						role: "source",
						url: "text-assets/package-remote-resource-test/plain@1/template.json",
					},
				],
			}),
		});
		const fetchImpl = vi.fn<typeof fetch>(async () => {
			return new Response(packageBody, {
				headers: {
					"content-length": String(packageBody.length),
					"content-type": "application/vnd.qcut.text-template+json",
				},
				status: 200,
			});
		});

		await expect(
			loadTextTemplatePackageSource({
				definition,
				fetchImpl,
			})
		).rejects.toThrow(
			"Text template package resource mismatch for asset-remote-resource-test: source.byteSize"
		);
	});

	it("resolves timeline templates from package payloads", async () => {
		const definition = textDefinition({ sizeKb: 2 });
		const fallbackTemplate = buildTextTemplate({ definition });
		const packageBody = padJsonTextToByteLength({
			targetBytes: 2048,
			text: packageText({ content: "Timeline package content", definition }),
		});
		const fetchImpl = vi.fn<typeof fetch>(async () => {
			return new Response(packageBody, {
				headers: {
					"content-length": String(packageBody.length),
					"content-type": "application/vnd.qcut.text-template+json",
				},
				status: 200,
			});
		});

		await expect(
			resolveTextTemplateForTimeline({
				definition,
				fallbackTemplate,
				fetchImpl,
			})
		).resolves.toMatchObject({
			content: "Timeline package content",
			id: fallbackTemplate.id,
			type: "text",
		});
	});

	it("carries canonical text animations into resolved timeline templates", async () => {
		const definition = textDefinition({ sizeKb: 3 });
		const fallbackTemplate = buildTextTemplate({ definition });
		const packageBody = padJsonTextToByteLength({
			targetBytes: 3072,
			text: packageText({
				content: "Animated package content",
				definition,
				templateTextAnimations: CANONICAL_SCALE_TEXT_ANIMATIONS,
			}),
		});
		const fetchImpl = vi.fn<typeof fetch>(
			async () =>
				new Response(packageBody, {
					headers: {
						"content-length": String(packageBody.length),
						"content-type": "application/vnd.qcut.text-template+json",
					},
					status: 200,
				})
		);

		await expect(
			resolveTextTemplateForTimeline({
				definition,
				fallbackTemplate,
				fetchImpl,
			})
		).resolves.toMatchObject({
			content: "Animated package content",
			textAnimations: CANONICAL_SCALE_TEXT_ANIMATIONS,
		});
	});

	it("does not silently downgrade future animation schemas during timeline resolution", async () => {
		const definition = textDefinition({ sizeKb: 3 });
		const fallbackTemplate = buildTextTemplate({ definition });
		const packageBody = padJsonTextToByteLength({
			targetBytes: 3072,
			text: packageText({
				definition,
				templateTextAnimations: {
					schemaVersion: 2,
					entrance: CANONICAL_SCALE_TEXT_ANIMATIONS.entrance,
				},
			}),
		});
		const fetchImpl = vi.fn<typeof fetch>(
			async () =>
				new Response(packageBody, {
					headers: {
						"content-length": String(packageBody.length),
						"content-type": "application/vnd.qcut.text-template+json",
					},
					status: 200,
				})
		);

		await expect(
			resolveTextTemplateForTimeline({
				definition,
				fallbackTemplate,
				fetchImpl,
			})
		).rejects.toThrow("Unsupported Offcut text animation schema version: 2");
	});

	it("keeps decorative templates transparent after package payload merging", async () => {
		const definition = {
			...textDefinition({ sizeKb: 2 }),
			category: "basic",
			groupId: "new-text",
		} satisfies TextTemplateDefinition;
		const fallbackTemplate = buildTextTemplate({ definition });
		const packageBody = padJsonTextToByteLength({
			targetBytes: 2048,
			text: packageText({
				definition,
				templateOverrides: {
					backgroundColor: "#ffffff",
					backgroundOpacity: 1,
					backgroundPadding: 24,
				},
			}),
		});
		const fetchImpl = vi.fn<typeof fetch>(
			async () =>
				new Response(packageBody, {
					headers: {
						"content-length": String(packageBody.length),
						"content-type": "application/vnd.qcut.text-template+json",
					},
					status: 200,
				})
		);

		await expect(
			resolveTextTemplateForTimeline({
				definition,
				fallbackTemplate,
				fetchImpl,
			})
		).resolves.toMatchObject({
			backgroundColor: "transparent",
			backgroundOpacity: 0,
			backgroundPadding: 0,
		});
	});

	it("resolves timeline template packs from package payloads", async () => {
		const baseDefinition = textDefinition();
		const definition = {
			...baseDefinition,
			category: "headline-template",
			id: "remote-headline-resource-test",
			resource: {
				...baseDefinition.resource!,
				assetId: "asset-remote-headline-resource-test",
				cacheKey: "text-assets/package-remote-headline-resource-test/plain@1",
				packageId: "package-remote-headline-resource-test",
				sizeKb: 3,
			},
		} satisfies TextTemplateDefinition;
		const fallbackTemplate = buildTextTemplate({ definition });
		const fallbackPack = buildTextTemplatePack({
			baseTemplate: fallbackTemplate,
			currentTime: 2,
			definition,
		});
		const packageBody = padJsonTextToByteLength({
			targetBytes: 3072,
			text: packageText({
				content: "Package headline",
				definition,
				includeTemplatePack: true,
				packElementTextAnimations: [CANONICAL_SCALE_TEXT_ANIMATIONS],
			}),
		});
		const fetchImpl = vi.fn<typeof fetch>(async () => {
			return new Response(packageBody, {
				headers: {
					"content-length": String(packageBody.length),
					"content-type": "application/vnd.qcut.text-template+json",
				},
				status: 200,
			});
		});

		await expect(
			resolveTextTemplatePackForTimeline({
				currentTime: 2,
				definition,
				fallbackPack,
				fallbackTemplate,
				fetchImpl,
			})
		).resolves.toMatchObject({
			copySlots: [
				{
					defaultContent: "Package headline",
					elementIndex: 0,
					id: "headline",
					label: "Main title",
				},
				{
					defaultContent: "Subtitle",
					elementIndex: 1,
					id: "subhead",
					label: "Subtitle",
				},
			],
			elements: [
				{
					content: "Package headline",
					duration: fallbackTemplate.duration,
					startTime: 2,
					textAnimations: CANONICAL_SCALE_TEXT_ANIMATIONS,
					trimEnd: 0,
					trimStart: 0,
					type: "text",
				},
				{
					content: "Subtitle",
					fontSize: 28,
					startTime: 2,
					type: "text",
				},
			],
			id: "pack-remote-headline-resource-test",
		});
		expect(fetchImpl).toHaveBeenCalled();
	});
});
