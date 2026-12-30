import {
	normalizeTextAnimations,
	type AssetFileRole,
	type AssetManifestFile,
	type TextAnimationsV1,
} from "@qcut/editor-core";
import { TIMELINE_CONSTANTS } from "@/constants/timeline-constants";
import { resolveTextTemplateAssetEntry } from "@/lib/assets/qcut-asset-manifest";
import type { CreateTextElement, TextElement } from "@/types/timeline";
import {
	applyTextTemplateBackgroundPolicy,
	buildTextTemplate,
	type TextTemplateDefinition,
} from "./text-template-registry";
import {
	buildTextTemplatePackCopySlots,
	type TextTemplatePackCopySlot,
	type TextTemplatePackPayload,
} from "./text-template-packs";

export interface TextTemplatePackageSource {
	assetId: string;
	cacheKey: string;
	packageId: string;
	resources: TextTemplatePackageResourceFile[];
	template: Partial<TextElement>;
	templatePack?: TextTemplatePackagePackSource;
	version: number;
}

export interface TextTemplatePackageResourceFile {
	byteSize: number;
	checksumSha256: string;
	mimeType: string;
	path: string;
	role: Extract<AssetFileRole, "source" | "thumbnail">;
	url: string;
}

export interface TextTemplatePackagePackSource {
	category: string;
	copySlots?: TextTemplatePackCopySlot[];
	elements: Partial<TextElement>[];
	id: string;
	name: string;
}

export type ResolvedTextTemplatePack = TextTemplatePackPayload;

function asRecord({
	value,
}: {
	value: unknown;
}): Record<string, unknown> | null {
	return typeof value === "object" && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;
}

function stringValue({
	record,
	key,
}: {
	key: string;
	record: Record<string, unknown>;
}) {
	const value = record[key];
	return typeof value === "string" ? value : undefined;
}

function numberValue({
	record,
	key,
}: {
	key: string;
	record: Record<string, unknown>;
}) {
	const value = record[key];
	return typeof value === "number" && Number.isFinite(value)
		? value
		: undefined;
}

function parseTextAlign({
	value,
}: {
	value: unknown;
}): TextElement["textAlign"] | undefined {
	return value === "left" || value === "center" || value === "right"
		? value
		: undefined;
}

function parseFontWeight({
	value,
}: {
	value: unknown;
}): TextElement["fontWeight"] | undefined {
	return value === "normal" || value === "bold" ? value : undefined;
}

function parseFontStyle({
	value,
}: {
	value: unknown;
}): TextElement["fontStyle"] | undefined {
	return value === "normal" || value === "italic" ? value : undefined;
}

function parseTextDecoration({
	value,
}: {
	value: unknown;
}): TextElement["textDecoration"] | undefined {
	return value === "none" || value === "underline" || value === "line-through"
		? value
		: undefined;
}

class UnsupportedTextAnimationSchemaError extends Error {}

function parseTextAnimations({
	elementId,
	value,
}: {
	elementId: string;
	value: unknown;
}): TextAnimationsV1 | undefined {
	if (value === undefined) return undefined;
	const normalization = normalizeTextAnimations({
		element: {
			id: elementId,
			textAnimations: value as TextAnimationsV1,
			type: "text",
		} as TextElement,
	});
	if (normalization.source === "unsupported") {
		const schemaVersion = asRecord({ value })?.schemaVersion;
		throw new UnsupportedTextAnimationSchemaError(
			`Unsupported Offcut text animation schema version: ${String(schemaVersion)}`
		);
	}
	if (
		normalization.source !== "canonical" ||
		!normalization.animation ||
		normalization.issues.length > 0
	) {
		throw new Error("Invalid Offcut text animation");
	}
	return normalization.animation;
}

function parseTextTemplate({
	value,
}: {
	value: unknown;
}): Partial<TextElement> | null {
	const record = asRecord({ value });
	if (!record || record.type !== "text") return null;
	const id = stringValue({ record, key: "id" });
	const name = stringValue({ record, key: "name" });
	const content = stringValue({ record, key: "content" });
	if (!id || !name || !content) return null;
	const textAnimations = parseTextAnimations({
		elementId: id,
		value: record.textAnimations,
	});
	return {
		id,
		type: "text",
		name,
		content,
		fontSize: numberValue({ record, key: "fontSize" }),
		fontFamily: stringValue({ record, key: "fontFamily" }),
		color: stringValue({ record, key: "color" }),
		backgroundColor: stringValue({ record, key: "backgroundColor" }),
		textAlign: parseTextAlign({ value: record.textAlign }),
		fontWeight: parseFontWeight({ value: record.fontWeight }),
		fontStyle: parseFontStyle({ value: record.fontStyle }),
		textDecoration: parseTextDecoration({ value: record.textDecoration }),
		x: numberValue({ record, key: "x" }),
		y: numberValue({ record, key: "y" }),
		rotation: numberValue({ record, key: "rotation" }),
		opacity: numberValue({ record, key: "opacity" }),
		width: numberValue({ record, key: "width" }),
		height: numberValue({ record, key: "height" }),
		letterSpacing: numberValue({ record, key: "letterSpacing" }),
		lineHeight: numberValue({ record, key: "lineHeight" }),
		strokeColor: stringValue({ record, key: "strokeColor" }),
		strokeWidth: numberValue({ record, key: "strokeWidth" }),
		strokeOpacity: numberValue({ record, key: "strokeOpacity" }),
		backgroundOpacity: numberValue({ record, key: "backgroundOpacity" }),
		backgroundRadius: numberValue({ record, key: "backgroundRadius" }),
		backgroundPadding: numberValue({ record, key: "backgroundPadding" }),
		shadowColor: stringValue({ record, key: "shadowColor" }),
		shadowOpacity: numberValue({ record, key: "shadowOpacity" }),
		shadowOffsetX: numberValue({ record, key: "shadowOffsetX" }),
		shadowOffsetY: numberValue({ record, key: "shadowOffsetY" }),
		shadowBlur: numberValue({ record, key: "shadowBlur" }),
		glowColor: stringValue({ record, key: "glowColor" }),
		glowOpacity: numberValue({ record, key: "glowOpacity" }),
		glowBlur: numberValue({ record, key: "glowBlur" }),
		curve: numberValue({ record, key: "curve" }),
		animationDuration: numberValue({ record, key: "animationDuration" }),
		animationDelay: numberValue({ record, key: "animationDelay" }),
		...(textAnimations ? { textAnimations } : {}),
	};
}

function parseTextTemplatePackSource({
	value,
}: {
	value: unknown;
}): TextTemplatePackagePackSource | undefined {
	if (value === undefined) return undefined;
	const record = asRecord({ value });
	if (!record) throw new Error("Invalid Offcut text template pack");
	const id = stringValue({ record, key: "id" });
	const name = stringValue({ record, key: "name" });
	const category = stringValue({ record, key: "category" });
	if (!id || !name || !category || !Array.isArray(record.elements)) {
		throw new Error("Incomplete Offcut text template pack");
	}
	const elements = record.elements.map((element) =>
		parseTextTemplate({ value: element })
	);
	if (elements.some((element) => !element)) {
		throw new Error("Invalid Offcut text template pack element");
	}
	return {
		category,
		copySlots: parseTextTemplatePackCopySlots({ value: record.copySlots }),
		elements: elements.filter(
			(element): element is Partial<TextElement> => element !== null
		),
		id,
		name,
	};
}

function parseTextTemplatePackCopySlots({
	value,
}: {
	value: unknown;
}): TextTemplatePackCopySlot[] | undefined {
	if (value === undefined) return undefined;
	if (!Array.isArray(value)) {
		throw new Error("Invalid Offcut text template pack copy slots");
	}
	return value.map((slot, index) => {
		const record = asRecord({ value: slot });
		const id = record ? stringValue({ record, key: "id" }) : undefined;
		const label = record ? stringValue({ record, key: "label" }) : undefined;
		const defaultContent = record
			? stringValue({ record, key: "defaultContent" })
			: undefined;
		const elementIndex = record
			? numberValue({ record, key: "elementIndex" })
			: undefined;
		if (
			!id ||
			!label ||
			defaultContent === undefined ||
			elementIndex === undefined
		) {
			throw new Error(`Invalid Offcut text template pack copy slot ${index}`);
		}
		return {
			defaultContent,
			elementIndex,
			id,
			label,
		};
	});
}

function parseTextTemplatePackageResourceRole({
	value,
}: {
	value: unknown;
}): TextTemplatePackageResourceFile["role"] | undefined {
	return value === "source" || value === "thumbnail" ? value : undefined;
}

function parseTextTemplatePackageResources({
	value,
}: {
	value: unknown;
}): TextTemplatePackageResourceFile[] {
	if (!Array.isArray(value)) {
		throw new Error("Invalid Offcut text template package resources");
	}
	const resources = value.map((resource, index) => {
		const record = asRecord({ value: resource });
		const role = record
			? parseTextTemplatePackageResourceRole({ value: record.role })
			: undefined;
		const path = record ? stringValue({ record, key: "path" }) : undefined;
		const url = record ? stringValue({ record, key: "url" }) : undefined;
		const mimeType = record
			? stringValue({ record, key: "mimeType" })
			: undefined;
		const byteSize = record
			? numberValue({ record, key: "byteSize" })
			: undefined;
		const checksumSha256 = record
			? stringValue({ record, key: "checksumSha256" })
			: undefined;
		if (!role || !path || !url || !mimeType || !byteSize || !checksumSha256) {
			throw new Error(`Invalid Offcut text template package resource ${index}`);
		}
		return { byteSize, checksumSha256, mimeType, path, role, url };
	});
	assertTextTemplatePackageResourceRoles({ resources });
	return resources;
}

function assertTextTemplatePackageResourceRoles({
	resources,
}: {
	resources: readonly TextTemplatePackageResourceFile[];
}): void {
	const roles = new Set<TextTemplatePackageResourceFile["role"]>();
	for (const resource of resources) {
		if (roles.has(resource.role)) {
			throw new Error(
				`Duplicate Offcut text template package resource role: ${resource.role}`
			);
		}
		roles.add(resource.role);
	}
	const missingRoles = ["thumbnail", "source"].filter(
		(role) => !roles.has(role as TextTemplatePackageResourceFile["role"])
	);
	if (missingRoles.length === 0) return;
	throw new Error(
		`Incomplete Offcut text template package resources: missing ${missingRoles.join(", ")}`
	);
}

function canonicalTextPackageResourceUrl({ url }: { url: string }): string {
	return url.startsWith("/") ? url : `/${url}`;
}

function assertTextTemplatePackageResourcesMatchFiles({
	assetId,
	files,
	packageSource,
}: {
	assetId: string;
	files: readonly AssetManifestFile[];
	packageSource: TextTemplatePackageSource;
}): void {
	for (const role of ["thumbnail", "source"] as const) {
		const resource = packageSource.resources.find((item) => item.role === role);
		const file = files.find((item) => item.role === role);
		if (!resource || !file) {
			throw new Error(
				`Text template package resource mismatch for ${assetId}: missing ${role}`
			);
		}
		const mismatches = [
			stringMismatch({
				actual: canonicalTextPackageResourceUrl({ url: resource.url }),
				expected: canonicalTextPackageResourceUrl({ url: file.url }),
				field: `${role}.url`,
			}),
			stringMismatch({
				actual: resource.mimeType,
				expected: file.mimeType,
				field: `${role}.mimeType`,
				ignoreMissingExpected: true,
			}),
			numberMismatch({
				actual: resource.byteSize,
				expected: file.byteSize,
				field: `${role}.byteSize`,
				ignoreMissingExpected: true,
			}),
			stringMismatch({
				actual: resource.checksumSha256,
				expected: file.checksumSha256,
				field: `${role}.checksumSha256`,
				ignoreMissingExpected: true,
			}),
		].filter((mismatch): mismatch is string => Boolean(mismatch));
		if (mismatches.length === 0) continue;
		throw new Error(
			`Text template package resource mismatch for ${assetId}: ${mismatches.join(", ")}`
		);
	}
}

function parseAndValidateTextTemplatePackageSource({
	assetId,
	files,
	text,
}: {
	assetId: string;
	files: readonly AssetManifestFile[];
	text: string;
}): TextTemplatePackageSource {
	const packageSource = parseTextTemplatePackage({ text });
	assertTextTemplatePackageResourcesMatchFiles({
		assetId,
		files,
		packageSource,
	});
	return packageSource;
}

function stringMismatch({
	actual,
	expected,
	field,
	ignoreMissingExpected = false,
}: {
	actual?: string;
	expected?: string;
	field: string;
	ignoreMissingExpected?: boolean;
}): string | null {
	if (expected === undefined && ignoreMissingExpected) return null;
	return actual === expected
		? null
		: `${field} expected ${expected ?? "(missing)"}, received ${actual ?? "(missing)"}`;
}

function numberMismatch({
	actual,
	expected,
	field,
	ignoreMissingExpected = false,
}: {
	actual?: number;
	expected?: number;
	field: string;
	ignoreMissingExpected?: boolean;
}): string | null {
	if (expected === undefined && ignoreMissingExpected) return null;
	return actual === expected
		? null
		: `${field} expected ${expected ?? "(missing)"}, received ${actual ?? "(missing)"}`;
}

export function parseTextTemplatePackage({
	text,
}: {
	text: string;
}): TextTemplatePackageSource {
	const root = asRecord({ value: JSON.parse(text) });
	if (!root || root.kind !== "qcut-text-template-package") {
		throw new Error("Invalid Offcut text template package");
	}
	const source = asRecord({ value: root.source });
	const template = parseTextTemplate({ value: source?.template });
	const templatePack = parseTextTemplatePackSource({
		value: source?.templatePack,
	});
	const resources = parseTextTemplatePackageResources({
		value: root.resources,
	});
	const assetId = stringValue({ record: root, key: "assetId" });
	const packageId = stringValue({ record: root, key: "packageId" });
	const cacheKey = stringValue({ record: root, key: "cacheKey" });
	const version = numberValue({ record: root, key: "version" });
	if (!assetId || !packageId || !cacheKey || !version || !template) {
		throw new Error("Incomplete Offcut text template package");
	}
	return {
		assetId,
		cacheKey,
		packageId,
		resources,
		template,
		templatePack,
		version,
	};
}

async function fetchText({
	fetchImpl,
	url,
}: {
	fetchImpl: typeof fetch;
	url: string;
}) {
	const response = await fetchImpl(url);
	if (!response.ok) {
		throw new Error(
			`Text template package request failed (${response.status})`
		);
	}
	return response.text();
}

export async function loadTextTemplatePackageSource({
	definition,
	fetchImpl = fetch,
}: {
	definition: TextTemplateDefinition;
	fetchImpl?: typeof fetch;
}): Promise<TextTemplatePackageSource> {
	const asset = resolveTextTemplateAssetEntry({ definition });
	const packageFile = asset.files.find((file) => file.role === "package");
	if (!packageFile) {
		throw new Error(`Text template ${asset.id} has no package file`);
	}
	const text = await fetchText({ fetchImpl, url: packageFile.url });
	return parseAndValidateTextTemplatePackageSource({
		assetId: asset.id,
		files: asset.files,
		text,
	});
}

export async function resolveTextTemplateForTimeline({
	definition,
	fallbackTemplate,
	fetchImpl = fetch,
}: {
	definition: TextTemplateDefinition;
	fallbackTemplate: TextElement;
	fetchImpl?: typeof fetch;
}): Promise<TextElement> {
	try {
		const packageSource = await loadTextTemplatePackageSource({
			definition,
			fetchImpl,
		});
		return applyTextTemplateBackgroundPolicy({
			definition,
			template: {
				...fallbackTemplate,
				...packageSource.template,
				id: fallbackTemplate.id,
				type: fallbackTemplate.type,
			},
		});
	} catch (error) {
		if (error instanceof UnsupportedTextAnimationSchemaError) throw error;
		return fallbackTemplate;
	}
}

function completeTextTemplatePackElement({
	baseTemplate,
	currentTime,
	definition,
	element,
	fallbackElement,
}: {
	baseTemplate: TextElement;
	currentTime: number;
	definition: TextTemplateDefinition;
	element: Partial<TextElement>;
	fallbackElement?: CreateTextElement;
}): CreateTextElement {
	const completedElement: CreateTextElement = {
		...baseTemplate,
		...fallbackElement,
		...element,
		type: "text",
		startTime: currentTime,
		duration:
			element.duration ??
			fallbackElement?.duration ??
			baseTemplate.duration ??
			TIMELINE_CONSTANTS.DEFAULT_TEXT_DURATION,
		trimStart: 0,
		trimEnd: 0,
	};
	return applyTextTemplateBackgroundPolicy({
		definition,
		template: completedElement,
	});
}

function resolvePackageBaseTemplate({
	definition,
	fallbackTemplate,
	packageTemplate,
}: {
	definition: TextTemplateDefinition;
	fallbackTemplate?: TextElement;
	packageTemplate: Partial<TextElement>;
}): TextElement {
	const registryTemplate =
		fallbackTemplate ?? buildTextTemplate({ definition });
	return applyTextTemplateBackgroundPolicy({
		definition,
		template: {
			...registryTemplate,
			...packageTemplate,
			id: registryTemplate.id,
			type: "text",
		},
	});
}

function buildResolvedTextTemplatePack({
	currentTime,
	definition,
	fallbackPack,
	fallbackTemplate,
	packageSource,
}: {
	currentTime: number;
	definition: TextTemplateDefinition;
	fallbackPack: ResolvedTextTemplatePack | null;
	fallbackTemplate?: TextElement;
	packageSource: TextTemplatePackageSource;
}): ResolvedTextTemplatePack | null {
	if (!packageSource.templatePack) return fallbackPack;
	const baseTemplate = resolvePackageBaseTemplate({
		definition,
		fallbackTemplate,
		packageTemplate: packageSource.template,
	});
	const elements = packageSource.templatePack.elements.map((element, index) =>
		completeTextTemplatePackElement({
			baseTemplate,
			currentTime,
			definition,
			element,
			fallbackElement: fallbackPack?.elements[index],
		})
	);
	return {
		category: packageSource.templatePack.category,
		copySlots:
			packageSource.templatePack.copySlots ??
			buildTextTemplatePackCopySlots({
				definition,
				elements,
			}),
		elements,
		id: packageSource.templatePack.id,
		name: packageSource.templatePack.name,
	};
}

export async function resolveTextTemplatePackForTimeline({
	currentTime = 0,
	definition,
	fallbackPack,
	fallbackTemplate,
	fetchImpl = fetch,
}: {
	currentTime?: number;
	definition: TextTemplateDefinition;
	fallbackPack: ResolvedTextTemplatePack | null;
	fallbackTemplate?: TextElement;
	fetchImpl?: typeof fetch;
}): Promise<ResolvedTextTemplatePack | null> {
	try {
		const packageSource = await loadTextTemplatePackageSource({
			definition,
			fetchImpl,
		});
		return buildResolvedTextTemplatePack({
			currentTime,
			definition,
			fallbackPack,
			fallbackTemplate,
			packageSource,
		});
	} catch (error) {
		if (error instanceof UnsupportedTextAnimationSchemaError) throw error;
		return fallbackPack;
	}
}
