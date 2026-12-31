import { TIMELINE_CONSTANTS } from "@/constants/timeline-constants";
import type { TextElement } from "@/types/timeline";
import {
	getRecommendedTextTemplateDefinitions,
	getTrendingTextTemplateDefinitions,
} from "./text-marketplace-metadata";
import {
	createTextAnimationPhaseSnapshot,
	getTextAnimationPreset,
} from "./text-animation-presets";
import { BUILT_IN_TEXT_PRESETS, type TextStylePreset } from "./text-presets";

type TextTemplatePalette = {
	primary: string;
	secondary: string;
	dark: string;
	light: string;
	accent: string;
};

type TextTemplateCategorySeed = {
	id: string;
	label: string;
	content: string;
	contentSamples?: readonly string[];
	keywords?: readonly string[];
	palette: TextTemplatePalette;
};

const TEXT_TEMPLATE_GROUP_SEEDS = [
	{
		id: "new-text",
		label: "Add text",
		categories: [
			{
				id: "basic",
				label: "Basic text",
				content: "Default text",
				palette: {
					primary: "#ffffff",
					secondary: "#111827",
					dark: "#000000",
					light: "#ffffff",
					accent: "#60a5fa",
				},
			},
			{
				id: "title",
				label: "Title",
				content: "Title",
				palette: {
					primary: "#f8fafc",
					secondary: "#2563eb",
					dark: "#0f172a",
					light: "#dbeafe",
					accent: "#facc15",
				},
			},
			{
				id: "caption",
				label: "Description",
				content: "Description text",
				palette: {
					primary: "#f9fafb",
					secondary: "#374151",
					dark: "#111827",
					light: "#e5e7eb",
					accent: "#22c55e",
				},
			},
			{
				id: "lower-third",
				label: "Corner badge",
				content: "Meet the person",
				palette: {
					primary: "#ffffff",
					secondary: "#0ea5e9",
					dark: "#082f49",
					light: "#e0f2fe",
					accent: "#fb7185",
				},
			},
			{
				id: "quote",
				label: "Quote",
				content: "Quote",
				palette: {
					primary: "#fef3c7",
					secondary: "#92400e",
					dark: "#451a03",
					light: "#fffbeb",
					accent: "#f97316",
				},
			},
		],
	},
	{
		id: "mine",
		label: "My library",
		categories: [
			{
				id: "favorites",
				label: "Favorites",
				content: "Favorites",
				palette: {
					primary: "#fff1f2",
					secondary: "#e11d48",
					dark: "#4c0519",
					light: "#ffe4e6",
					accent: "#fb7185",
				},
			},
			{
				id: "recent",
				label: "Recent",
				content: "Recent",
				palette: {
					primary: "#ecfeff",
					secondary: "#0891b2",
					dark: "#164e63",
					light: "#cffafe",
					accent: "#a3e635",
				},
			},
			{
				id: "brand-kit",
				label: "Brand text",
				content: "Brand",
				palette: {
					primary: "#f5f3ff",
					secondary: "#7c3aed",
					dark: "#2e1065",
					light: "#ede9fe",
					accent: "#f59e0b",
				},
			},
			{
				id: "downloaded",
				label: "Downloaded",
				content: "Downloaded",
				palette: {
					primary: "#f0fdf4",
					secondary: "#16a34a",
					dark: "#052e16",
					light: "#dcfce7",
					accent: "#38bdf8",
				},
			},
			{
				id: "drafts",
				label: "Draft",
				content: "Draft",
				palette: {
					primary: "#fafaf9",
					secondary: "#78716c",
					dark: "#1c1917",
					light: "#e7e5e4",
					accent: "#f43f5e",
				},
			},
		],
	},
	{
		id: "smart-packaging",
		label: "Smart styling",
		categories: [
			{
				id: "cover-pack",
				label: "Cover design",
				content: "Cover",
				contentSamples: [
					"Viral cover",
					"Today's pick",
					"Must watch",
					"Hype alert",
				],
				keywords: ["cover", "thumbnail", "封面", "包装", "标题"],
				palette: {
					primary: "#fef2f2",
					secondary: "#dc2626",
					dark: "#450a0a",
					light: "#fee2e2",
					accent: "#facc15",
				},
			},
			{
				id: "intro-outro",
				label: "Intro and outro",
				content: "Opening",
				contentSamples: [
					"Opening",
					"In this episode",
					"See you next time",
					"Thanks for watching",
				],
				keywords: ["intro", "outro", "片头", "片尾", "开场"],
				palette: {
					primary: "#eef2ff",
					secondary: "#4f46e5",
					dark: "#1e1b4b",
					light: "#e0e7ff",
					accent: "#22d3ee",
				},
			},
			{
				id: "talking-head",
				label: "Talking head card",
				content: "Key point",
				contentSamples: [
					"Here's the point",
					"Remember this",
					"Don't scroll away",
					"Explained in 3 seconds",
				],
				keywords: ["talking head", "口播", "重点", "讲解"],
				palette: {
					primary: "#fff7ed",
					secondary: "#ea580c",
					dark: "#431407",
					light: "#ffedd5",
					accent: "#14b8a6",
				},
			},
			{
				id: "commerce-badge",
				label: "Sales sign",
				content: "Deal",
				contentSamples: [
					"Limited-time deal",
					"Final price",
					"New today",
					"Same item link",
				],
				keywords: ["commerce", "带货", "价格", "促销", "电商"],
				palette: {
					primary: "#fefce8",
					secondary: "#ca8a04",
					dark: "#422006",
					light: "#fef9c3",
					accent: "#ef4444",
				},
			},
			{
				id: "info-strip",
				label: "Info bar",
				content: "Info bar",
				contentSamples: ["Location", "Time", "Step 01", "Source"],
				keywords: ["info", "strip", "信息条", "说明", "资料"],
				palette: {
					primary: "#eff6ff",
					secondary: "#2563eb",
					dark: "#172554",
					light: "#dbeafe",
					accent: "#84cc16",
				},
			},
		],
	},
	{
		id: "fancy",
		label: "Styled text library",
		categories: [
			{
				id: "popular",
				label: "Trending",
				content: "Fancy text",
				palette: {
					primary: "#ffffff",
					secondary: "#2563eb",
					dark: "#1e1b4b",
					light: "#dbeafe",
					accent: "#f59e0b",
				},
			},
			{
				id: "latest",
				label: "Latest",
				content: "Fancy text",
				palette: {
					primary: "#f8fafc",
					secondary: "#7c3aed",
					dark: "#2e1065",
					light: "#ede9fe",
					accent: "#22d3ee",
				},
			},
			{
				id: "summer",
				label: "Summer",
				content: "Summer",
				palette: {
					primary: "#fff7ed",
					secondary: "#fb923c",
					dark: "#7c2d12",
					light: "#ffedd5",
					accent: "#06b6d4",
				},
			},
			{
				id: "variety",
				label: "Variety show",
				content: "Fancy text",
				palette: {
					primary: "#fef3c7",
					secondary: "#ef4444",
					dark: "#450a0a",
					light: "#fef9c3",
					accent: "#22c55e",
				},
			},
			{
				id: "guofeng",
				label: "Chinese style",
				content: "Chinese style",
				palette: {
					primary: "#fef2f2",
					secondary: "#b91c1c",
					dark: "#3f1d0b",
					light: "#fee2e2",
					accent: "#d6a84f",
				},
			},
			{
				id: "glow",
				label: "Glow",
				content: "Fancy text",
				palette: {
					primary: "#ecfeff",
					secondary: "#06b6d4",
					dark: "#083344",
					light: "#cffafe",
					accent: "#f0abfc",
				},
			},
			{
				id: "gradient",
				label: "Gradient",
				content: "Fancy text",
				palette: {
					primary: "#faf5ff",
					secondary: "#9333ea",
					dark: "#581c87",
					light: "#f3e8ff",
					accent: "#fb7185",
				},
			},
			{
				id: "texture",
				label: "Texture",
				content: "Fancy text",
				palette: {
					primary: "#f5f5f4",
					secondary: "#78716c",
					dark: "#1c1917",
					light: "#e7e5e4",
					accent: "#fbbf24",
				},
			},
			{
				id: "red",
				label: "Red",
				content: "Fancy text",
				palette: {
					primary: "#fee2e2",
					secondary: "#dc2626",
					dark: "#450a0a",
					light: "#fef2f2",
					accent: "#facc15",
				},
			},
			{
				id: "yellow",
				label: "Yellow",
				content: "Fancy text",
				palette: {
					primary: "#fef9c3",
					secondary: "#eab308",
					dark: "#422006",
					light: "#fefce8",
					accent: "#111827",
				},
			},
			{
				id: "black-white",
				label: "Black & White",
				content: "Fancy text",
				palette: {
					primary: "#ffffff",
					secondary: "#111827",
					dark: "#000000",
					light: "#f9fafb",
					accent: "#9ca3af",
				},
			},
			{
				id: "blue",
				label: "Blue",
				content: "Fancy text",
				palette: {
					primary: "#dbeafe",
					secondary: "#2563eb",
					dark: "#172554",
					light: "#eff6ff",
					accent: "#22d3ee",
				},
			},
			{
				id: "pink",
				label: "Pink",
				content: "Fancy text",
				palette: {
					primary: "#fce7f3",
					secondary: "#db2777",
					dark: "#500724",
					light: "#fdf2f8",
					accent: "#f9a8d4",
				},
			},
			{
				id: "green",
				label: "Green",
				content: "Fancy text",
				palette: {
					primary: "#dcfce7",
					secondary: "#16a34a",
					dark: "#052e16",
					light: "#f0fdf4",
					accent: "#84cc16",
				},
			},
			{
				id: "purple",
				label: "Violet",
				content: "Fancy text",
				palette: {
					primary: "#ede9fe",
					secondary: "#7c3aed",
					dark: "#2e1065",
					light: "#f5f3ff",
					accent: "#c084fc",
				},
			},
		],
	},
	{
		id: "templates",
		label: "Text templates",
		categories: [
			{
				id: "headline-template",
				label: "Title templates",
				content: "Title",
				contentSamples: [
					"Three-part title",
					"Core idea",
					"Viral title",
					"Conclusion first",
				],
				keywords: ["headline", "标题模板", "结构", "开头"],
				palette: {
					primary: "#f8fafc",
					secondary: "#0f172a",
					dark: "#020617",
					light: "#e2e8f0",
					accent: "#38bdf8",
				},
			},
			{
				id: "quote-template",
				label: "Quote templates",
				content: "Quote",
				contentSamples: [
					"Memorable quote",
					"In the user's words",
					"One-line summary",
					"Quoted opinion",
				],
				keywords: ["quote", "引用模板", "金句", "摘录"],
				palette: {
					primary: "#fff7ed",
					secondary: "#c2410c",
					dark: "#431407",
					light: "#ffedd5",
					accent: "#facc15",
				},
			},
			{
				id: "list-template",
				label: "List templates",
				content: "List",
				contentSamples: [
					"Step one",
					"Three takeaways",
					"Checklist",
					"Method list",
				],
				keywords: ["list", "列表模板", "步骤", "清单"],
				palette: {
					primary: "#f0fdf4",
					secondary: "#15803d",
					dark: "#052e16",
					light: "#dcfce7",
					accent: "#2563eb",
				},
			},
			{
				id: "split-template",
				label: "Split screen templates",
				content: "Compare",
				contentSamples: [
					"Before redesign",
					"After redesign",
					"Option A",
					"Option B",
				],
				keywords: ["split", "对比", "分屏", "前后"],
				palette: {
					primary: "#eff6ff",
					secondary: "#1d4ed8",
					dark: "#172554",
					light: "#dbeafe",
					accent: "#f43f5e",
				},
			},
			{
				id: "timeline-template",
				label: "Timeline templates",
				content: "Stage",
				contentSamples: ["Stage one", "Today", "Tomorrow", "Result"],
				keywords: ["timeline", "时间线", "阶段", "流程"],
				palette: {
					primary: "#faf5ff",
					secondary: "#9333ea",
					dark: "#3b0764",
					light: "#f3e8ff",
					accent: "#22c55e",
				},
			},
		],
	},
	{
		id: "smart-text",
		label: "Smart text",
		categories: [
			{
				id: "summary",
				label: "Auto summary",
				content: "Summary",
				contentSamples: [
					"AI summary",
					"30-second recap",
					"Key conclusion",
					"Overview",
				],
				keywords: ["summary", "ai", "摘要", "总结"],
				palette: {
					primary: "#ecfeff",
					secondary: "#0e7490",
					dark: "#164e63",
					light: "#cffafe",
					accent: "#f97316",
				},
			},
			{
				id: "key-point",
				label: "Key point extraction",
				content: "Key point",
				contentSamples: [
					"Key point 1",
					"Key data",
					"Things to note",
					"Common questions",
				],
				keywords: ["key point", "ai", "重点", "提取"],
				palette: {
					primary: "#fef9c3",
					secondary: "#ca8a04",
					dark: "#422006",
					light: "#fefce8",
					accent: "#ef4444",
				},
			},
			{
				id: "chapter",
				label: "Chapter title",
				content: "Chapter",
				contentSamples: ["Chapter 1", "Background", "Method", "Conclusion"],
				keywords: ["chapter", "ai", "章节", "分段"],
				palette: {
					primary: "#dbeafe",
					secondary: "#2563eb",
					dark: "#172554",
					light: "#eff6ff",
					accent: "#a855f7",
				},
			},
			{
				id: "subtitle-title",
				label: "Captions to title",
				content: "Caption title",
				contentSamples: [
					"Caption title",
					"What this part covers",
					"Auto subheading",
					"Section title",
				],
				keywords: ["subtitle", "ai", "字幕", "标题"],
				palette: {
					primary: "#fdf2f8",
					secondary: "#db2777",
					dark: "#500724",
					light: "#fce7f3",
					accent: "#22d3ee",
				},
			},
			{
				id: "rewrite",
				label: "AI rewrite",
				content: "Rewrite",
				contentSamples: [
					"More conversational",
					"More punchy",
					"A bit shorter",
					"More professional",
				],
				keywords: ["rewrite", "ai", "改写", "润色"],
				palette: {
					primary: "#f5f3ff",
					secondary: "#7c3aed",
					dark: "#2e1065",
					light: "#ede9fe",
					accent: "#84cc16",
				},
			},
		],
	},
] as const;

export const MARKETPLACE_RECOMMENDED_TEXT_CATEGORY_ID = "recommended";
export const MARKETPLACE_TRENDING_TEXT_CATEGORY_ID = "trending";

export type TextTemplateGroupId =
	(typeof TEXT_TEMPLATE_GROUP_SEEDS)[number]["id"];
export type TextTemplateCategoryId =
	| (typeof TEXT_TEMPLATE_GROUP_SEEDS)[number]["categories"][number]["id"]
	| typeof MARKETPLACE_RECOMMENDED_TEXT_CATEGORY_ID
	| typeof MARKETPLACE_TRENDING_TEXT_CATEGORY_ID;

const TRANSPARENT_TEXT_TEMPLATE_GROUPS = new Set<TextTemplateGroupId>([
	"new-text",
	"fancy",
]);

export function usesTransparentTextTemplateBackground({
	groupId,
}: {
	groupId: TextTemplateGroupId;
}): boolean {
	return TRANSPARENT_TEXT_TEMPLATE_GROUPS.has(groupId);
}

export interface TextTemplateCategory {
	id: TextTemplateCategoryId;
	groupId: TextTemplateGroupId;
	label: string;
	content: string;
	virtual?: boolean;
}

export interface TextTemplateGroup {
	id: TextTemplateGroupId;
	label: string;
	categories: readonly TextTemplateCategory[];
}

function marketplaceRecommendedTextCategory({
	groupId,
}: {
	groupId: TextTemplateGroupId;
}): TextTemplateCategory {
	return {
		id: MARKETPLACE_RECOMMENDED_TEXT_CATEGORY_ID,
		groupId,
		label: "Recommended",
		content: "Recommended",
		virtual: true,
	};
}

function marketplaceTrendingTextCategory({
	groupId,
}: {
	groupId: TextTemplateGroupId;
}): TextTemplateCategory {
	return {
		id: MARKETPLACE_TRENDING_TEXT_CATEGORY_ID,
		groupId,
		label: "Trending now",
		content: "Trending",
		virtual: true,
	};
}

export type TextTemplateResourceEntitlement = "free" | "svip";

export interface TextTemplateResource {
	assetId: string;
	packageId: string;
	version: number;
	entitlement: TextTemplateResourceEntitlement;
	cacheKey: string;
	sizeKb: number;
}

export interface TextTemplateDefinition {
	id: string;
	name: string;
	category: TextTemplateCategoryId;
	groupId: TextTemplateGroupId;
	variantId: string;
	content: string;
	stylePresetId: string;
	keywords: readonly string[];
	premium: boolean;
	resource?: TextTemplateResource;
	catalogVisible?: boolean;
	overrides?: Partial<TextElement>;
}

type TextTemplateVariant = {
	id: string;
	label: string;
	stylePresetId: string;
	keywords: readonly string[];
	premium?: boolean;
	getContent?: (category: TextTemplateCategorySeed) => string;
	buildOverrides: (props: {
		category: TextTemplateCategorySeed;
		index: number;
	}) => Partial<TextElement>;
};

export const MIN_TEXT_TEMPLATES_PER_CATEGORY = 20;

function buildScaleUpTextAnimations(): NonNullable<
	TextElement["textAnimations"]
> {
	const preset = getTextAnimationPreset({
		phase: "entrance",
		presetId: "scale-up",
	});
	return {
		schemaVersion: 1,
		entrance: createTextAnimationPhaseSnapshot({ preset }),
	};
}

const TEMPLATE_VARIANTS: readonly TextTemplateVariant[] = [
	{
		id: "plain",
		label: "Basic",
		stylePresetId: "clean-white",
		keywords: ["基础", "干净", "白色", "plain", "clean"],
		buildOverrides: ({ category }) => ({
			fontSize: category.id === "basic" ? 48 : 64,
			color: category.palette.primary,
			fontWeight: category.id === "basic" ? "normal" : "bold",
			strokeColor: category.palette.dark,
			strokeWidth: category.id === "basic" ? 0 : 1,
			shadowColor: category.palette.dark,
			shadowOpacity: category.id === "basic" ? 0 : 0.25,
			shadowOffsetX: 2,
			shadowOffsetY: 4,
			shadowBlur: 8,
			width: 720,
			height: 180,
		}),
	},
	{
		id: "outline",
		label: "Outline",
		stylePresetId: "blue-outline",
		keywords: ["描边", "轮廓", "outline", "stroke"],
		premium: true,
		buildOverrides: ({ category }) => ({
			fontSize: 72,
			color: category.palette.light,
			fontWeight: "bold",
			strokeColor: category.palette.secondary,
			strokeWidth: 5,
			shadowColor: category.palette.dark,
			shadowOpacity: 0.3,
			shadowOffsetX: 4,
			shadowOffsetY: 5,
			shadowBlur: 3,
			width: 760,
			height: 210,
		}),
	},
	{
		id: "label",
		label: "Tag",
		stylePresetId: "rounded-label",
		keywords: ["标签", "贴片", "底板", "label", "badge"],
		buildOverrides: ({ category }) => ({
			fontSize: 56,
			color: category.palette.dark,
			fontWeight: "bold",
			strokeWidth: 0,
			backgroundColor: category.palette.light,
			backgroundOpacity: 1,
			backgroundRadius: 18,
			backgroundPadding: 18,
			shadowColor: category.palette.secondary,
			shadowOpacity: 0.3,
			shadowOffsetX: 0,
			shadowOffsetY: 7,
			shadowBlur: 16,
			width: 620,
			height: 170,
		}),
	},
	{
		id: "pop",
		label: "Bullet comments",
		stylePresetId: "yellow-pop",
		keywords: ["弹幕", "综艺", "冲击", "pop", "variety"],
		premium: true,
		buildOverrides: ({ category, index }) => ({
			fontSize: 72,
			color: category.palette.accent,
			fontWeight: "bold",
			strokeColor: category.palette.dark,
			strokeWidth: 4,
			shadowColor: category.palette.secondary,
			shadowOpacity: 0.45,
			shadowOffsetX: 5,
			shadowOffsetY: 6,
			shadowBlur: 2,
			curve: index % 2 === 0 ? -12 : 14,
			rotation: index % 2 === 0 ? -2 : 2,
			width: 780,
			height: 230,
			animationType: "slide-up",
		}),
	},
	{
		id: "glow",
		label: "Glow",
		stylePresetId: "cyan-neon",
		keywords: ["发光", "霓虹", "夜景", "glow", "neon"],
		premium: true,
		buildOverrides: ({ category }) => ({
			fontSize: 70,
			color: category.palette.primary,
			fontWeight: "bold",
			strokeColor: category.palette.secondary,
			strokeWidth: 1,
			glowColor: category.palette.accent,
			glowOpacity: 0.9,
			glowBlur: 20,
			shadowOpacity: 0,
			width: 740,
			height: 220,
			animationType: "fade",
		}),
	},
	{
		id: "fire",
		label: "Fire",
		stylePresetId: "red-label",
		keywords: ["火焰", "热血", "红色", "fire", "hot"],
		premium: true,
		buildOverrides: ({ category }) => ({
			fontSize: 76,
			color: "#fff7ed",
			fontWeight: "bold",
			strokeColor: "#7f1d1d",
			strokeWidth: 5,
			shadowColor: category.palette.accent,
			shadowOpacity: 0.75,
			shadowOffsetX: 0,
			shadowOffsetY: 6,
			shadowBlur: 14,
			glowColor: "#fb923c",
			glowOpacity: 0.8,
			glowBlur: 22,
			width: 780,
			height: 230,
			textAnimations: buildScaleUpTextAnimations(),
		}),
	},
	{
		id: "sticker",
		label: "Stickers",
		stylePresetId: "rounded-label",
		keywords: ["贴纸", "白边", "可爱", "sticker"],
		buildOverrides: ({ category, index }) => ({
			fontSize: 66,
			color: category.palette.secondary,
			fontWeight: "bold",
			strokeColor: category.palette.light,
			strokeWidth: 7,
			backgroundColor: "#ffffff",
			backgroundOpacity: 0.95,
			backgroundRadius: 26,
			backgroundPadding: 20,
			rotation: index % 2 === 0 ? -4 : 4,
			shadowColor: category.palette.dark,
			shadowOpacity: 0.28,
			shadowOffsetX: 5,
			shadowOffsetY: 7,
			shadowBlur: 8,
			width: 690,
			height: 200,
		}),
	},
	{
		id: "glitch",
		label: "Glitch",
		stylePresetId: "pink-neon",
		keywords: ["故障", "赛博", "抖动", "glitch", "cyber"],
		premium: true,
		buildOverrides: ({ category }) => ({
			fontSize: 68,
			color: category.palette.primary,
			fontWeight: "bold",
			strokeColor: category.palette.dark,
			strokeWidth: 2,
			letterSpacing: 2,
			shadowColor: "#22d3ee",
			shadowOpacity: 0.7,
			shadowOffsetX: -5,
			shadowOffsetY: 0,
			shadowBlur: 0,
			glowColor: "#fb7185",
			glowOpacity: 0.65,
			glowBlur: 10,
			width: 760,
			height: 210,
			animationType: "fade",
		}),
	},
	{
		id: "pixel",
		label: "Pixel",
		stylePresetId: "yellow-pop",
		keywords: ["像素", "游戏", "方块", "pixel", "game"],
		buildOverrides: ({ category }) => ({
			fontSize: 64,
			fontFamily: "monospace",
			color: category.palette.accent,
			fontWeight: "bold",
			strokeColor: category.palette.dark,
			strokeWidth: 4,
			letterSpacing: 3,
			shadowColor: category.palette.secondary,
			shadowOpacity: 1,
			shadowOffsetX: 5,
			shadowOffsetY: 5,
			shadowBlur: 0,
			width: 760,
			height: 210,
		}),
	},
	{
		id: "ink",
		label: "Ink wash",
		stylePresetId: "editorial",
		keywords: ["水墨", "国风", "书法", "ink", "brush"],
		premium: true,
		buildOverrides: ({ category }) => ({
			fontSize: 76,
			fontFamily: "serif",
			color: category.palette.dark,
			fontWeight: "bold",
			fontStyle: "italic",
			strokeColor: category.palette.light,
			strokeWidth: 1,
			shadowColor: category.palette.secondary,
			shadowOpacity: 0.45,
			shadowOffsetX: 3,
			shadowOffsetY: 5,
			shadowBlur: 7,
			width: 760,
			height: 230,
		}),
	},
	{
		id: "gold",
		label: "Gilded",
		stylePresetId: "yellow-callout",
		keywords: ["金色", "鎏金", "高级", "gold", "luxury"],
		premium: true,
		buildOverrides: ({ category }) => ({
			fontSize: 72,
			color: "#fef3c7",
			fontWeight: "bold",
			strokeColor: "#78350f",
			strokeWidth: 4,
			shadowColor: category.palette.accent,
			shadowOpacity: 0.55,
			shadowOffsetX: 3,
			shadowOffsetY: 6,
			shadowBlur: 8,
			glowColor: "#facc15",
			glowOpacity: 0.5,
			glowBlur: 12,
			width: 760,
			height: 220,
		}),
	},
	{
		id: "chrome",
		label: "Metal",
		stylePresetId: "soft-shadow",
		keywords: ["金属", "银色", "质感", "chrome", "metal"],
		premium: true,
		buildOverrides: ({ category }) => ({
			fontSize: 70,
			color: category.palette.light,
			fontWeight: "bold",
			strokeColor: category.palette.dark,
			strokeWidth: 3,
			shadowColor: "#ffffff",
			shadowOpacity: 0.45,
			shadowOffsetX: -2,
			shadowOffsetY: -2,
			shadowBlur: 2,
			glowColor: category.palette.secondary,
			glowOpacity: 0.25,
			glowBlur: 14,
			width: 760,
			height: 220,
		}),
	},
	{
		id: "comic",
		label: "Comic",
		stylePresetId: "yellow-pop",
		keywords: ["漫画", "综艺", "爆炸", "comic", "boom"],
		premium: true,
		buildOverrides: ({ category, index }) => ({
			fontSize: 72,
			color: category.palette.primary,
			fontWeight: "bold",
			strokeColor: category.palette.dark,
			strokeWidth: 6,
			backgroundColor: category.palette.accent,
			backgroundOpacity: 0.85,
			backgroundRadius: 8,
			backgroundPadding: 18,
			rotation: index % 2 === 0 ? -3 : 3,
			shadowColor: category.palette.dark,
			shadowOpacity: 0.65,
			shadowOffsetX: 5,
			shadowOffsetY: 5,
			shadowBlur: 0,
			width: 700,
			height: 210,
		}),
	},
	{
		id: "bubble",
		label: "Bubble",
		stylePresetId: "pink-neon",
		keywords: ["气泡", "圆润", "可爱", "bubble"],
		buildOverrides: ({ category }) => ({
			fontSize: 66,
			color: category.palette.secondary,
			fontWeight: "bold",
			strokeColor: "#ffffff",
			strokeWidth: 6,
			backgroundColor: category.palette.light,
			backgroundOpacity: 1,
			backgroundRadius: 42,
			backgroundPadding: 22,
			shadowColor: category.palette.accent,
			shadowOpacity: 0.45,
			shadowOffsetX: 0,
			shadowOffsetY: 8,
			shadowBlur: 14,
			width: 680,
			height: 210,
		}),
	},
	{
		id: "stamp",
		label: "Stamp",
		stylePresetId: "red-label",
		keywords: ["印章", "国风", "红色", "stamp"],
		buildOverrides: ({ category }) => ({
			fontSize: 60,
			color: category.palette.secondary,
			fontWeight: "bold",
			strokeColor: category.palette.secondary,
			strokeWidth: 2,
			backgroundColor: category.palette.light,
			backgroundOpacity: 0.9,
			backgroundRadius: 4,
			backgroundPadding: 16,
			letterSpacing: 2,
			rotation: -6,
			width: 560,
			height: 170,
		}),
	},
	{
		id: "cutout",
		label: "Paper cut",
		stylePresetId: "blue-outline",
		keywords: ["剪纸", "贴边", "层次", "cutout"],
		premium: true,
		buildOverrides: ({ category }) => ({
			fontSize: 70,
			color: category.palette.light,
			fontWeight: "bold",
			strokeColor: category.palette.secondary,
			strokeWidth: 7,
			shadowColor: category.palette.dark,
			shadowOpacity: 0.4,
			shadowOffsetX: 7,
			shadowOffsetY: 7,
			shadowBlur: 0,
			width: 760,
			height: 220,
		}),
	},
	{
		id: "glass",
		label: "Glass",
		stylePresetId: "cyan-neon",
		keywords: ["玻璃", "透明", "冰感", "glass"],
		premium: true,
		buildOverrides: ({ category }) => ({
			fontSize: 70,
			color: category.palette.light,
			fontWeight: "bold",
			strokeColor: "#ffffff",
			strokeWidth: 2,
			backgroundColor: category.palette.secondary,
			backgroundOpacity: 0.22,
			backgroundRadius: 18,
			backgroundPadding: 18,
			glowColor: category.palette.accent,
			glowOpacity: 0.55,
			glowBlur: 18,
			width: 700,
			height: 210,
		}),
	},
	{
		id: "shadow",
		label: "Ghosting",
		stylePresetId: "soft-shadow",
		keywords: ["投影", "重影", "立体", "shadow"],
		buildOverrides: ({ category }) => ({
			fontSize: 72,
			color: category.palette.primary,
			fontWeight: "bold",
			strokeColor: category.palette.dark,
			strokeWidth: 2,
			shadowColor: category.palette.secondary,
			shadowOpacity: 0.9,
			shadowOffsetX: 8,
			shadowOffsetY: 8,
			shadowBlur: 0,
			width: 760,
			height: 220,
		}),
	},
	{
		id: "candy",
		label: "Candy",
		stylePresetId: "pink-neon",
		keywords: ["糖果", "甜美", "粉色", "candy"],
		premium: true,
		buildOverrides: ({ category }) => ({
			fontSize: 70,
			color: category.palette.primary,
			fontWeight: "bold",
			strokeColor: category.palette.accent,
			strokeWidth: 5,
			backgroundColor: category.palette.light,
			backgroundOpacity: 0.8,
			backgroundRadius: 30,
			backgroundPadding: 16,
			glowColor: "#ffffff",
			glowOpacity: 0.45,
			glowBlur: 8,
			width: 700,
			height: 210,
		}),
	},
	{
		id: "warning",
		label: "Warning",
		stylePresetId: "yellow-callout",
		keywords: ["警示", "醒目", "黄色", "warning"],
		buildOverrides: ({ category }) => ({
			fontSize: 68,
			color: category.palette.dark,
			fontWeight: "bold",
			strokeColor: category.palette.accent,
			strokeWidth: 2,
			backgroundColor: category.palette.primary,
			backgroundOpacity: 1,
			backgroundRadius: 2,
			backgroundPadding: 16,
			rotation: -2,
			shadowColor: category.palette.dark,
			shadowOpacity: 0.35,
			shadowOffsetX: 4,
			shadowOffsetY: 5,
			shadowBlur: 0,
			width: 650,
			height: 190,
		}),
	},
	{
		id: "soft-card",
		label: "Soft card",
		stylePresetId: "highlight",
		keywords: ["柔和", "卡片", "清新", "soft"],
		buildOverrides: ({ category }) => ({
			fontSize: 60,
			color: category.palette.dark,
			fontWeight: "bold",
			strokeWidth: 0,
			backgroundColor: category.palette.light,
			backgroundOpacity: 1,
			backgroundRadius: 20,
			backgroundPadding: 18,
			shadowColor: category.palette.secondary,
			shadowOpacity: 0.18,
			shadowOffsetX: 0,
			shadowOffsetY: 9,
			shadowBlur: 18,
			width: 660,
			height: 190,
		}),
	},
	{
		id: "ribbon",
		label: "Ribbon",
		stylePresetId: "red-label",
		keywords: ["飘带", "横幅", "促销", "ribbon"],
		premium: true,
		buildOverrides: ({ category }) => ({
			fontSize: 62,
			color: category.palette.primary,
			fontWeight: "bold",
			strokeColor: category.palette.dark,
			strokeWidth: 2,
			backgroundColor: category.palette.secondary,
			backgroundOpacity: 1,
			backgroundRadius: 4,
			backgroundPadding: 18,
			curve: -8,
			width: 720,
			height: 190,
		}),
	},
	{
		id: "red-burst",
		label: "Viral red",
		stylePresetId: "red-label",
		keywords: ["红色", "爆款", "放射", "burst", "red"],
		premium: true,
		buildOverrides: ({ category }) => ({
			fontSize: 74,
			color: "#fff7ed",
			fontWeight: "bold",
			strokeColor: "#7f1d1d",
			strokeWidth: 6,
			backgroundColor: category.palette.secondary,
			backgroundOpacity: 0.9,
			backgroundRadius: 999,
			backgroundPadding: 18,
			shadowColor: "#111827",
			shadowOpacity: 0.55,
			shadowOffsetX: 5,
			shadowOffsetY: 6,
			shadowBlur: 0,
			glowColor: "#facc15",
			glowOpacity: 0.65,
			glowBlur: 16,
			width: 740,
			height: 220,
			textAnimations: buildScaleUpTextAnimations(),
		}),
	},
	{
		id: "lava",
		label: "Lava",
		stylePresetId: "red-label",
		keywords: ["红色", "火焰", "熔岩", "lava", "hot"],
		premium: true,
		buildOverrides: () => ({
			fontSize: 76,
			color: "#fef3c7",
			fontWeight: "bold",
			strokeColor: "#450a0a",
			strokeWidth: 5,
			shadowColor: "#dc2626",
			shadowOpacity: 0.9,
			shadowOffsetX: 0,
			shadowOffsetY: 7,
			shadowBlur: 10,
			glowColor: "#fb923c",
			glowOpacity: 0.85,
			glowBlur: 20,
			width: 780,
			height: 230,
			textAnimations: buildScaleUpTextAnimations(),
		}),
	},
	{
		id: "texture-grain",
		label: "Grain",
		stylePresetId: "soft-shadow",
		keywords: ["纹理", "颗粒", "磨砂", "grain", "texture"],
		premium: true,
		buildOverrides: ({ category }) => ({
			fontSize: 70,
			color: category.palette.light,
			fontWeight: "bold",
			strokeColor: category.palette.dark,
			strokeWidth: 4,
			letterSpacing: 1,
			shadowColor: category.palette.secondary,
			shadowOpacity: 0.5,
			shadowOffsetX: 5,
			shadowOffsetY: 5,
			shadowBlur: 0,
			width: 760,
			height: 220,
		}),
	},
	{
		id: "torn-paper",
		label: "Torn paper",
		stylePresetId: "rounded-label",
		keywords: ["纹理", "纸张", "撕纸", "paper", "torn"],
		buildOverrides: ({ category, index }) => ({
			fontSize: 64,
			color: category.palette.dark,
			fontWeight: "bold",
			strokeColor: "#ffffff",
			strokeWidth: 3,
			backgroundColor: category.palette.light,
			backgroundOpacity: 1,
			backgroundRadius: 8,
			backgroundPadding: 18,
			rotation: index % 2 === 0 ? -3 : 3,
			shadowColor: category.palette.dark,
			shadowOpacity: 0.35,
			shadowOffsetX: 5,
			shadowOffsetY: 7,
			shadowBlur: 3,
			width: 700,
			height: 200,
		}),
	},
	{
		id: "gradient-duotone",
		label: "Two-tone",
		stylePresetId: "pink-neon",
		keywords: ["渐变", "双色", "霓虹", "gradient", "duotone"],
		premium: true,
		buildOverrides: ({ category }) => ({
			fontSize: 72,
			color: category.palette.primary,
			fontWeight: "bold",
			strokeColor: category.palette.secondary,
			strokeWidth: 4,
			shadowColor: category.palette.accent,
			shadowOpacity: 0.55,
			shadowOffsetX: 4,
			shadowOffsetY: 5,
			shadowBlur: 8,
			glowColor: category.palette.light,
			glowOpacity: 0.55,
			glowBlur: 16,
			width: 760,
			height: 220,
		}),
	},
	{
		id: "gradient-shine",
		label: "Shimmer",
		stylePresetId: "cyan-neon",
		keywords: ["渐变", "流光", "高光", "gradient", "shine"],
		premium: true,
		buildOverrides: ({ category }) => ({
			fontSize: 72,
			color: category.palette.light,
			fontWeight: "bold",
			strokeColor: category.palette.dark,
			strokeWidth: 3,
			shadowColor: category.palette.secondary,
			shadowOpacity: 0.5,
			shadowOffsetX: 3,
			shadowOffsetY: 6,
			shadowBlur: 7,
			glowColor: category.palette.accent,
			glowOpacity: 0.75,
			glowBlur: 18,
			width: 760,
			height: 220,
			animationType: "fade",
		}),
	},
	{
		id: "blue-ice",
		label: "Ice blue",
		stylePresetId: "cyan-neon",
		keywords: ["蓝色", "冰感", "发光", "blue", "ice"],
		premium: true,
		buildOverrides: () => ({
			fontSize: 72,
			color: "#eff6ff",
			fontWeight: "bold",
			strokeColor: "#2563eb",
			strokeWidth: 4,
			shadowColor: "#7dd3fc",
			shadowOpacity: 0.8,
			shadowOffsetX: 0,
			shadowOffsetY: 6,
			shadowBlur: 10,
			glowColor: "#22d3ee",
			glowOpacity: 0.9,
			glowBlur: 22,
			width: 760,
			height: 220,
		}),
	},
	{
		id: "pink-heart",
		label: "Sweetheart",
		stylePresetId: "pink-neon",
		keywords: ["粉色", "甜美", "可爱", "pink", "heart"],
		buildOverrides: () => ({
			fontSize: 70,
			color: "#fdf2f8",
			fontWeight: "bold",
			strokeColor: "#db2777",
			strokeWidth: 5,
			backgroundColor: "#f9a8d4",
			backgroundOpacity: 0.72,
			backgroundRadius: 32,
			backgroundPadding: 18,
			shadowColor: "#831843",
			shadowOpacity: 0.35,
			shadowOffsetX: 4,
			shadowOffsetY: 7,
			shadowBlur: 8,
			width: 720,
			height: 210,
		}),
	},
	{
		id: "green-fresh",
		label: "Fresh",
		stylePresetId: "highlight",
		keywords: ["绿色", "清新", "叶片", "green", "fresh"],
		buildOverrides: () => ({
			fontSize: 68,
			color: "#f0fdf4",
			fontWeight: "bold",
			strokeColor: "#15803d",
			strokeWidth: 4,
			backgroundColor: "#84cc16",
			backgroundOpacity: 0.35,
			backgroundRadius: 24,
			backgroundPadding: 16,
			shadowColor: "#14532d",
			shadowOpacity: 0.35,
			shadowOffsetX: 4,
			shadowOffsetY: 6,
			shadowBlur: 6,
			width: 720,
			height: 210,
		}),
	},
	{
		id: "purple-dream",
		label: "Dreamy purple",
		stylePresetId: "pink-neon",
		keywords: ["紫色", "梦幻", "星光", "purple", "dream"],
		premium: true,
		buildOverrides: () => ({
			fontSize: 72,
			color: "#f5f3ff",
			fontWeight: "bold",
			strokeColor: "#7c3aed",
			strokeWidth: 4,
			shadowColor: "#c084fc",
			shadowOpacity: 0.7,
			shadowOffsetX: 2,
			shadowOffsetY: 5,
			shadowBlur: 12,
			glowColor: "#f0abfc",
			glowOpacity: 0.65,
			glowBlur: 18,
			width: 760,
			height: 220,
		}),
	},
];

const DEFAULT_CATALOG_VARIANT_IDS = [
	"plain",
	"outline",
	"label",
	"pop",
	"glow",
	"fire",
	"sticker",
	"glitch",
	"pixel",
	"ink",
	"gold",
	"chrome",
	"comic",
	"bubble",
	"stamp",
	"cutout",
	"glass",
	"shadow",
	"candy",
	"warning",
	"soft-card",
	"ribbon",
] as const;

const CATEGORY_VARIANT_CURATIONS: Readonly<Record<string, readonly string[]>> =
	{
		popular: [
			"red-burst",
			"fire",
			"sticker",
			"gradient-shine",
			"comic",
			"glitch",
			"pop",
			"gold",
			"bubble",
			"blue-ice",
			"candy",
			"cutout",
			"outline",
			"lava",
			"glass",
			"pink-heart",
			"shadow",
			"ribbon",
			"texture-grain",
			"purple-dream",
		],
		latest: [
			"gradient-duotone",
			"gradient-shine",
			"texture-grain",
			"blue-ice",
			"purple-dream",
			"pink-heart",
			"green-fresh",
			"torn-paper",
			"glass",
			"chrome",
			"glitch",
			"sticker",
			"cutout",
			"fire",
			"candy",
			"bubble",
			"gold",
			"comic",
			"outline",
			"shadow",
		],
		summer: [
			"green-fresh",
			"blue-ice",
			"glass",
			"candy",
			"bubble",
			"gradient-shine",
			"sticker",
			"soft-card",
			"outline",
			"pop",
			"comic",
			"warning",
			"fire",
			"gold",
			"label",
			"cutout",
			"shadow",
			"gradient-duotone",
			"pink-heart",
			"plain",
		],
		variety: [
			"comic",
			"pop",
			"red-burst",
			"fire",
			"warning",
			"ribbon",
			"sticker",
			"glitch",
			"pixel",
			"cutout",
			"bubble",
			"gold",
			"lava",
			"gradient-shine",
			"candy",
			"shadow",
			"outline",
			"pink-heart",
			"blue-ice",
			"texture-grain",
		],
		guofeng: [
			"ink",
			"stamp",
			"gold",
			"torn-paper",
			"texture-grain",
			"cutout",
			"red-burst",
			"ribbon",
			"shadow",
			"chrome",
			"outline",
			"fire",
			"sticker",
			"label",
			"plain",
			"warning",
			"glass",
			"gradient-shine",
			"soft-card",
			"bubble",
		],
		glow: [
			"glow",
			"gradient-shine",
			"blue-ice",
			"purple-dream",
			"glass",
			"gradient-duotone",
			"chrome",
			"candy",
			"glitch",
			"fire",
			"lava",
			"outline",
			"bubble",
			"pink-heart",
			"green-fresh",
			"gold",
			"shadow",
			"sticker",
			"cutout",
			"pop",
		],
		gradient: [
			"gradient-duotone",
			"gradient-shine",
			"glass",
			"purple-dream",
			"blue-ice",
			"pink-heart",
			"candy",
			"glow",
			"chrome",
			"bubble",
			"fire",
			"gold",
			"green-fresh",
			"sticker",
			"outline",
			"pop",
			"cutout",
			"shadow",
			"comic",
			"soft-card",
		],
		texture: [
			"texture-grain",
			"torn-paper",
			"chrome",
			"pixel",
			"ink",
			"gold",
			"stamp",
			"cutout",
			"shadow",
			"sticker",
			"glass",
			"warning",
			"ribbon",
			"comic",
			"outline",
			"label",
			"pop",
			"soft-card",
			"glitch",
			"plain",
		],
		red: [
			"red-burst",
			"lava",
			"fire",
			"comic",
			"ribbon",
			"warning",
			"stamp",
			"sticker",
			"cutout",
			"outline",
			"pop",
			"gold",
			"shadow",
			"glow",
			"texture-grain",
			"gradient-shine",
			"bubble",
			"candy",
			"label",
			"plain",
		],
		yellow: [
			"gold",
			"warning",
			"pop",
			"comic",
			"gradient-shine",
			"fire",
			"sticker",
			"outline",
			"ribbon",
			"bubble",
			"texture-grain",
			"chrome",
			"label",
			"cutout",
			"shadow",
			"glass",
			"torn-paper",
			"soft-card",
			"pixel",
			"plain",
		],
		"black-white": [
			"chrome",
			"outline",
			"texture-grain",
			"glitch",
			"pixel",
			"torn-paper",
			"cutout",
			"shadow",
			"sticker",
			"ink",
			"stamp",
			"glass",
			"label",
			"plain",
			"pop",
			"comic",
			"warning",
			"soft-card",
			"ribbon",
			"bubble",
		],
		blue: [
			"blue-ice",
			"glass",
			"glow",
			"gradient-shine",
			"gradient-duotone",
			"outline",
			"sticker",
			"chrome",
			"glitch",
			"bubble",
			"cutout",
			"shadow",
			"pixel",
			"soft-card",
			"comic",
			"texture-grain",
			"candy",
			"pop",
			"label",
			"plain",
		],
		pink: [
			"pink-heart",
			"candy",
			"bubble",
			"gradient-duotone",
			"gradient-shine",
			"sticker",
			"glass",
			"glow",
			"purple-dream",
			"outline",
			"comic",
			"pop",
			"soft-card",
			"label",
			"cutout",
			"shadow",
			"ribbon",
			"chrome",
			"texture-grain",
			"plain",
		],
		green: [
			"green-fresh",
			"sticker",
			"glass",
			"gradient-shine",
			"bubble",
			"soft-card",
			"outline",
			"torn-paper",
			"texture-grain",
			"pop",
			"cutout",
			"shadow",
			"glow",
			"comic",
			"label",
			"chrome",
			"pixel",
			"gold",
			"candy",
			"plain",
		],
		purple: [
			"purple-dream",
			"gradient-duotone",
			"gradient-shine",
			"glow",
			"glass",
			"candy",
			"pink-heart",
			"chrome",
			"glitch",
			"outline",
			"bubble",
			"sticker",
			"cutout",
			"shadow",
			"comic",
			"pop",
			"texture-grain",
			"soft-card",
			"label",
			"plain",
		],
	};

const textTemplateVariantsById = new Map<string, TextTemplateVariant>(
	TEMPLATE_VARIANTS.map((variant) => [variant.id, variant])
);

function resolveCategoryVariants({
	category,
}: {
	category: TextTemplateCategorySeed;
}): TextTemplateVariant[] {
	const curatedVariantIds =
		CATEGORY_VARIANT_CURATIONS[category.id] ?? DEFAULT_CATALOG_VARIANT_IDS;
	const variants: TextTemplateVariant[] = [];
	const usedVariantIds = new Set<string>();

	for (const variantId of curatedVariantIds) {
		const variant = textTemplateVariantsById.get(variantId);
		if (!variant || usedVariantIds.has(variant.id)) continue;
		variants.push(variant);
		usedVariantIds.add(variant.id);
	}

	for (const variantId of DEFAULT_CATALOG_VARIANT_IDS) {
		if (variants.length >= MIN_TEXT_TEMPLATES_PER_CATEGORY) break;
		const variant = textTemplateVariantsById.get(variantId);
		if (!variant || usedVariantIds.has(variant.id)) continue;
		variants.push(variant);
		usedVariantIds.add(variant.id);
	}

	return variants;
}

export const TEXT_TEMPLATE_GROUPS: readonly TextTemplateGroup[] =
	TEXT_TEMPLATE_GROUP_SEEDS.map((group) => ({
		id: group.id,
		label: group.label,
		categories: [
			...(group.id === "fancy"
				? [
						marketplaceRecommendedTextCategory({ groupId: group.id }),
						marketplaceTrendingTextCategory({ groupId: group.id }),
					]
				: []),
			...group.categories.map((category) => ({
				id: category.id,
				groupId: group.id,
				label: category.label,
				content: category.content,
			})),
		],
	}));

export const TEXT_TEMPLATE_CATEGORIES: readonly TextTemplateCategory[] =
	TEXT_TEMPLATE_GROUPS.flatMap((group) => group.categories);

export const DEFAULT_TEXT_TEMPLATE_CATEGORY_ID: TextTemplateCategoryId =
	"basic";

const BASE_TEXT_TEMPLATE: TextElement = {
	id: "default-text",
	type: "text",
	name: "Default text",
	content: "Default text",
	fontSize: 48,
	fontFamily: "Arial",
	color: "#ffffff",
	backgroundColor: "transparent",
	textAlign: "center",
	fontWeight: "normal",
	fontStyle: "normal",
	textDecoration: "none",
	x: 0,
	y: 0,
	rotation: 0,
	opacity: 1,
	width: 640,
	height: 180,
	letterSpacing: 0,
	lineHeight: 1.2,
	verticalAlign: "middle",
	strokeColor: "#000000",
	strokeWidth: 0,
	strokeOpacity: 1,
	backgroundOpacity: 0,
	backgroundRadius: 4,
	backgroundPadding: 12,
	shadowColor: "#000000",
	shadowOpacity: 0,
	shadowOffsetX: 4,
	shadowOffsetY: 4,
	shadowBlur: 8,
	glowColor: "#ffffff",
	glowOpacity: 0,
	glowBlur: 12,
	curve: 0,
	animationType: "none",
	animationDuration: 0.6,
	animationDelay: 0,
	blendMode: "normal",
	duration: TIMELINE_CONSTANTS.DEFAULT_TEXT_DURATION,
	startTime: 0,
	trimStart: 0,
	trimEnd: 0,
};

function buildTextTemplateResource({
	category,
	groupId,
	variant,
}: {
	category: TextTemplateCategorySeed;
	groupId: TextTemplateGroupId;
	variant: TextTemplateVariant;
}): TextTemplateResource {
	const packageId = `text-${groupId}-${category.id}`;
	const assetId = `${packageId}-${variant.id}`;
	const entitlement = variant.premium ? "svip" : "free";
	// Background-policy changes need a new cache key so previously downloaded
	// packs cannot restore old plates or opaque thumbnails after merging.
	const version = groupId === "fancy" ? 3 : groupId === "new-text" ? 2 : 1;
	return {
		assetId,
		packageId,
		version,
		entitlement,
		cacheKey: `text-assets/${packageId}/${variant.id}@${version}`,
		sizeKb: variant.premium ? 384 : 192,
	};
}

/**
 * Perceptual darkness check for template text. An exact palette.dark match
 * misses near-black preset colors (e.g. legacy labels use #111111), which
 * would keep dark text + dark stroke once the background plate is stripped.
 */
function isDarkTemplateTextColor({ color }: { color?: string }): boolean {
	const match = color?.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/iu);
	if (!match) return false;
	const hex =
		match[1].length === 3
			? [...match[1]].map((digit) => digit + digit).join("")
			: match[1];
	const value = Number.parseInt(hex, 16);
	const red = (value >> 16) & 0xff;
	const green = (value >> 8) & 0xff;
	const blue = value & 0xff;
	return 0.2126 * red + 0.7152 * green + 0.0722 * blue < 96;
}

function stripTemplateBackground<T extends Partial<TextElement>>({
	template,
	palette,
}: {
	template: T;
	palette?: TextTemplatePalette;
}): T {
	if (!template.backgroundColor || template.backgroundColor === "transparent") {
		return template;
	}
	const reliedOnPlate = (template.backgroundOpacity ?? 1) >= 0.5;
	const darkText =
		palette && isDarkTemplateTextColor({ color: template.color });
	return {
		...template,
		backgroundColor: "transparent",
		backgroundOpacity: 0,
		backgroundPadding: 0,
		color: darkText ? palette.primary : template.color,
		strokeColor: template.strokeColor ?? palette?.dark,
		strokeWidth: Math.max(template.strokeWidth ?? 0, reliedOnPlate ? 4 : 2),
		shadowColor: template.shadowColor ?? palette?.dark,
		shadowOpacity: Math.max(template.shadowOpacity ?? 0, 0.35),
	} as T;
}

function buildGeneratedDefinition({
	category,
	groupId,
	variant,
	index,
}: {
	category: TextTemplateCategorySeed;
	groupId: TextTemplateGroupId;
	variant: TextTemplateVariant;
	index: number;
}): TextTemplateDefinition {
	const isDefaultText = category.id === "basic" && variant.id === "plain";
	const content =
		variant.getContent?.(category) ??
		category.contentSamples?.[index % category.contentSamples.length] ??
		category.content;
	const overrides = variant.buildOverrides({ category, index });
	return {
		id: isDefaultText ? "default-text" : `${category.id}-${variant.id}`,
		name: isDefaultText
			? "Default text"
			: category.id === "downloaded"
				? variant.label
				: `${category.label}${variant.label}`,
		category: category.id as TextTemplateCategoryId,
		groupId,
		variantId: variant.id,
		content: isDefaultText ? "Default text" : content,
		stylePresetId: variant.stylePresetId,
		keywords: [
			category.id,
			category.label,
			category.content,
			...(category.contentSamples ?? []),
			...(category.keywords ?? []),
			variant.id,
			variant.label,
			...variant.keywords,
		],
		premium: variant.premium ?? false,
		resource: buildTextTemplateResource({ category, groupId, variant }),
		catalogVisible: true,
		overrides: usesTransparentTextTemplateBackground({ groupId })
			? stripTemplateBackground({
					template: overrides,
					palette: category.palette,
				})
			: overrides,
	};
}

const GENERATED_TEXT_TEMPLATE_DEFINITIONS: readonly TextTemplateDefinition[] =
	TEXT_TEMPLATE_GROUP_SEEDS.flatMap((group) =>
		group.categories.flatMap((category, categoryIndex) =>
			resolveCategoryVariants({ category }).map((variant, variantIndex) =>
				buildGeneratedDefinition({
					category,
					groupId: group.id,
					variant,
					index: categoryIndex + variantIndex,
				})
			)
		)
	);

const LEGACY_TEXT_TEMPLATE_DEFINITIONS: readonly TextTemplateDefinition[] = [
	{
		id: "heading-text",
		name: "Heading",
		category: "title",
		groupId: "new-text",
		variantId: "legacy-heading",
		content: "Heading",
		stylePresetId: "soft-shadow",
		keywords: ["heading", "title", "标题"],
		premium: false,
		overrides: { fontSize: 84, fontWeight: "bold", width: 900, height: 220 },
	},
	{
		id: "subtitle-text",
		name: "Subtitle",
		category: "caption",
		groupId: "new-text",
		variantId: "legacy-subtitle",
		content: "Subtitle",
		stylePresetId: "subtitle",
		keywords: ["subtitle", "caption", "说明"],
		premium: false,
		overrides: { width: 820, height: 160 },
	},
	{
		id: "editorial-title",
		name: "Editorial title",
		category: "title",
		groupId: "new-text",
		variantId: "legacy-editorial",
		content: "Editorial",
		stylePresetId: "editorial",
		keywords: ["editorial", "title", "标题"],
		premium: false,
		overrides: { fontSize: 76, width: 800, height: 220 },
	},
	{
		id: "social-hook",
		name: "Social hook",
		category: "talking-head",
		groupId: "smart-packaging",
		variantId: "legacy-social-hook",
		content: "Watch this",
		stylePresetId: "yellow-pop",
		keywords: ["social", "hook", "smart", "口播", "重点"],
		premium: false,
		overrides: {
			fontSize: 72,
			curve: -18,
			width: 760,
			height: 220,
			animationType: "slide-up",
		},
	},
	{
		id: "social-question",
		name: "Question",
		category: "talking-head",
		groupId: "smart-packaging",
		variantId: "legacy-social-question",
		content: "Did you know?",
		stylePresetId: "pink-neon",
		keywords: ["social", "question", "口播", "问题"],
		premium: false,
		overrides: {
			fontSize: 68,
			width: 780,
			height: 220,
			animationType: "fade",
		},
	},
	{
		id: "social-tip",
		name: "Quick tip",
		category: "talking-head",
		groupId: "smart-packaging",
		variantId: "legacy-social-tip",
		content: "Quick tip",
		stylePresetId: "highlight",
		keywords: ["social", "tip", "口播", "提示"],
		premium: false,
		overrides: { fontSize: 60, width: 600, height: 180 },
	},
	{
		id: "social-breaking",
		name: "Breaking",
		category: "cover-pack",
		groupId: "smart-packaging",
		variantId: "legacy-social-breaking",
		content: "BREAKING",
		stylePresetId: "red-label",
		keywords: ["social", "breaking", "cover", "封面"],
		premium: false,
		overrides: {
			fontSize: 58,
			width: 620,
			height: 170,
			animationType: "slide-left",
		},
	},
	{
		id: "rounded-label",
		name: "Rounded label",
		category: "lower-third",
		groupId: "new-text",
		variantId: "legacy-rounded-label",
		content: "Rounded label",
		stylePresetId: "rounded-label",
		keywords: ["label", "badge", "角标"],
		premium: false,
		overrides: { width: 620, height: 150 },
	},
	{
		id: "dark-bubble",
		name: "Dark bubble",
		category: "lower-third",
		groupId: "new-text",
		variantId: "legacy-dark-bubble",
		content: "Dark bubble",
		stylePresetId: "dark-bubble",
		keywords: ["label", "bubble", "角标"],
		premium: false,
		overrides: { width: 600, height: 150 },
	},
	{
		id: "yellow-callout",
		name: "Yellow callout",
		category: "quote",
		groupId: "new-text",
		variantId: "legacy-yellow-callout",
		content: "Important",
		stylePresetId: "yellow-callout",
		keywords: ["callout", "important", "引用"],
		premium: false,
		overrides: { rotation: -3, width: 520, height: 150 },
	},
	{
		id: "blue-outline-label",
		name: "Blue outline",
		category: "lower-third",
		groupId: "new-text",
		variantId: "legacy-blue-outline-label",
		content: "Chapter one",
		stylePresetId: "blue-outline",
		keywords: ["outline", "label", "章节"],
		premium: false,
		overrides: { fontSize: 64, width: 720, height: 190 },
	},
	{
		id: "cyan-neon",
		name: "Cyan neon",
		category: "glow",
		groupId: "fancy",
		variantId: "legacy-cyan-neon",
		content: "Neon",
		stylePresetId: "cyan-neon",
		keywords: ["cyan", "neon", "发光"],
		premium: false,
		overrides: {
			fontSize: 80,
			width: 700,
			height: 240,
			animationType: "fade",
		},
	},
	{
		id: "pink-neon-title",
		name: "Pink neon",
		category: "glow",
		groupId: "fancy",
		variantId: "legacy-pink-neon-title",
		content: "Night life",
		stylePresetId: "pink-neon",
		keywords: ["pink", "neon", "发光"],
		premium: false,
		overrides: { fontSize: 76, width: 760, height: 230 },
	},
	{
		id: "curved-pop",
		name: "Curved pop",
		category: "popular",
		groupId: "fancy",
		variantId: "legacy-curved-pop",
		content: "Big moment",
		stylePresetId: "yellow-pop",
		keywords: ["curved", "pop", "热门"],
		premium: false,
		overrides: { fontSize: 72, curve: 20, width: 760, height: 240 },
	},
	{
		id: "clean-quote",
		name: "Clean quote",
		category: "quote",
		groupId: "new-text",
		variantId: "legacy-clean-quote",
		content: "A memorable line",
		stylePresetId: "editorial",
		keywords: ["quote", "editorial", "引用"],
		premium: false,
		overrides: { fontSize: 60, width: 860, height: 220 },
	},
];

function withSearchableKeywords({
	definition,
}: {
	definition: TextTemplateDefinition;
}): TextTemplateDefinition {
	return {
		...definition,
		catalogVisible:
			definition.catalogVisible ?? !definition.variantId.startsWith("legacy-"),
		keywords: [
			...new Set([
				...definition.keywords,
				definition.id,
				definition.name,
				definition.category,
				definition.groupId,
				definition.variantId,
			]),
		],
	};
}

export const TEXT_TEMPLATE_DEFINITIONS: readonly TextTemplateDefinition[] = [
	...GENERATED_TEXT_TEMPLATE_DEFINITIONS,
	...LEGACY_TEXT_TEMPLATE_DEFINITIONS,
].map((definition) => withSearchableKeywords({ definition }));

export const TEXT_TEMPLATE_LIBRARY_DEFINITIONS: readonly TextTemplateDefinition[] =
	TEXT_TEMPLATE_DEFINITIONS.filter((definition) => definition.catalogVisible);

function getMarketplaceRecommendedTextTemplateDefinitions(): TextTemplateDefinition[] {
	return getRecommendedTextTemplateDefinitions({
		definitions: TEXT_TEMPLATE_LIBRARY_DEFINITIONS.filter(
			(definition) => definition.groupId === "fancy"
		),
		limit: 30,
	});
}

function getMarketplaceTrendingTextTemplateDefinitions(): TextTemplateDefinition[] {
	return getTrendingTextTemplateDefinitions({
		definitions: TEXT_TEMPLATE_LIBRARY_DEFINITIONS.filter(
			(definition) => definition.groupId === "fancy"
		),
		limit: 30,
	});
}

const textPresetsById = new Map<string, TextStylePreset>(
	BUILT_IN_TEXT_PRESETS.map((preset) => [preset.id, preset])
);

function getTextTemplatePalette({
	definition,
}: {
	definition: TextTemplateDefinition;
}): TextTemplatePalette | undefined {
	return TEXT_TEMPLATE_GROUP_SEEDS.find(
		(group) => group.id === definition.groupId
	)?.categories.find((category) => category.id === definition.category)
		?.palette;
}

export function applyTextTemplateBackgroundPolicy<
	T extends Partial<TextElement>,
>({
	definition,
	template,
}: {
	definition: TextTemplateDefinition;
	template: T;
}): T {
	if (!usesTransparentTextTemplateBackground({ groupId: definition.groupId })) {
		return template;
	}
	return stripTemplateBackground({
		template,
		palette: getTextTemplatePalette({ definition }),
	});
}

export function buildTextTemplate({
	definition,
}: {
	definition: TextTemplateDefinition;
}): TextElement {
	const stylePreset = textPresetsById.get(definition.stylePresetId);
	if (!stylePreset) {
		throw new Error(
			`Unknown text style preset '${definition.stylePresetId}' for '${definition.id}'`
		);
	}

	const template: TextElement = {
		...BASE_TEXT_TEMPLATE,
		...stylePreset.updates,
		...definition.overrides,
		id: definition.id,
		name: definition.name,
		content: definition.content,
	};

	return applyTextTemplateBackgroundPolicy({ definition, template });
}

export const TEXT_TEMPLATES: readonly TextElement[] =
	TEXT_TEMPLATE_DEFINITIONS.map((definition) =>
		buildTextTemplate({ definition })
	);

export function getTextTemplateCategoriesByGroup({
	groupId,
}: {
	groupId: TextTemplateGroupId;
}): TextTemplateCategory[] {
	const group = TEXT_TEMPLATE_GROUPS.find(
		(candidate) => candidate.id === groupId
	);
	return group ? [...group.categories] : [];
}

export function getTextTemplateDefinitionsByCategory({
	category,
}: {
	category: TextTemplateCategoryId;
}): TextTemplateDefinition[] {
	if (category === MARKETPLACE_RECOMMENDED_TEXT_CATEGORY_ID) {
		return getMarketplaceRecommendedTextTemplateDefinitions();
	}
	if (category === MARKETPLACE_TRENDING_TEXT_CATEGORY_ID) {
		return getMarketplaceTrendingTextTemplateDefinitions();
	}
	return TEXT_TEMPLATE_LIBRARY_DEFINITIONS.filter(
		(definition) => definition.category === category
	);
}

export function getTextTemplatesByCategory({
	category,
}: {
	category: TextTemplateCategoryId;
}): TextElement[] {
	const templatesById = new Map(
		TEXT_TEMPLATES.map((template) => [template.id, template])
	);
	return getTextTemplateDefinitionsByCategory({ category }).flatMap(
		(definition) => {
			const template = templatesById.get(definition.id);
			return template ? [template] : [];
		}
	);
}
