import type { JianyingTextStyleCategoryId } from "./jianying-text-style-lab-contract.js";

export const JIANYING_FLOWER_CATEGORIES = [
	{ id: "popular", label: "Trending", sourceId: "10721", groupId: "charts" },
	{ id: "latest", label: "Latest", sourceId: "11754", groupId: "charts" },
	{ id: "summer", label: "Summer", sourceId: "5914419", groupId: "styles" },
	{
		id: "variety",
		label: "Variety show",
		sourceId: "5914008",
		groupId: "styles",
	},
	{
		id: "guofeng",
		label: "Chinese style",
		sourceId: "5913894",
		groupId: "styles",
	},
	{ id: "glow", label: "Glow", sourceId: "10729", groupId: "effects" },
	{ id: "gradient", label: "Gradient", sourceId: "10728", groupId: "effects" },
	{ id: "texture", label: "Texture", sourceId: "5914009", groupId: "effects" },
	{ id: "red", label: "Red", sourceId: "10723", groupId: "colors" },
	{ id: "yellow", label: "Yellow", sourceId: "10727", groupId: "colors" },
	{
		id: "black-white",
		label: "Black & White",
		sourceId: "10726",
		groupId: "colors",
	},
	{ id: "blue", label: "Blue", sourceId: "10725", groupId: "colors" },
	{ id: "pink", label: "Pink", sourceId: "10724", groupId: "colors" },
	{ id: "green", label: "Green", sourceId: "10722", groupId: "colors" },
	{ id: "purple", label: "Violet", sourceId: "11886", groupId: "colors" },
] as const satisfies readonly {
	id: JianyingTextStyleCategoryId;
	label: string;
	sourceId: string;
	groupId: string;
}[];

export const JIANYING_FLOWER_CATEGORY_GROUPS = [
	{ id: "charts", label: "Charts" },
	{ id: "styles", label: "Style" },
	{ id: "effects", label: "Effects" },
	{ id: "colors", label: "Color" },
] as const;

export interface JianyingFlowerCategoryDefinition {
	id: JianyingTextStyleCategoryId;
	sourceId: string;
	label: string;
	groupId: string;
	order: number;
}

export interface JianyingFlowerCategoryGroupDefinition {
	id: string;
	label: string;
	categoryIds: JianyingTextStyleCategoryId[];
	order: number;
}

interface FlowerPanelCategory {
	sourceId: string;
	label: string;
	parentSourceId?: string;
	isGroup?: boolean;
}

function asRecord({ value }: { value: unknown }) {
	return value && typeof value === "object" && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;
}

function parsePanelCategories({ value }: { value: string | null }) {
	if (!value) return [];
	let parsed: unknown;
	try {
		parsed = JSON.parse(value) as unknown;
	} catch {
		return [];
	}
	if (!Array.isArray(parsed)) return [];
	const categories: FlowerPanelCategory[] = [];
	const visit = ({
		items,
		parentSourceId,
	}: {
		items: unknown[];
		parentSourceId?: string;
	}) => {
		for (const item of items) {
			const record = asRecord({ value: item });
			if (!record) continue;
			const rawSourceId = record.category_id ?? record.id;
			const sourceId =
				typeof rawSourceId === "string" || typeof rawSourceId === "number"
					? String(rawSourceId)
					: "";
			if (!/^[a-z0-9_-]{1,64}$/i.test(sourceId)) continue;
			const rawLabel = record.category_name ?? record.name ?? record.title;
			const label =
				typeof rawLabel === "string" && rawLabel.trim()
					? rawLabel.trim()
					: `Category ${sourceId}`;
			const children = record.sub_categories ?? record.children;
			if (Array.isArray(children) && children.length > 0) {
				categories.push({
					sourceId,
					label,
					...(parentSourceId ? { parentSourceId } : {}),
					isGroup: true,
				});
				visit({ items: children, parentSourceId: sourceId });
				continue;
			}
			categories.push({
				sourceId,
				label,
				...(parentSourceId ? { parentSourceId } : {}),
			});
		}
	};
	visit({ items: parsed });
	return categories;
}

function fallbackCategories(): JianyingFlowerCategoryDefinition[] {
	return JIANYING_FLOWER_CATEGORIES.map((category, order) => ({
		...category,
		order,
	}));
}

function internalCategoryId({ sourceId }: { sourceId: string }) {
	return (
		JIANYING_FLOWER_CATEGORIES.find(
			(category) => category.sourceId === sourceId
		)?.id ?? (`source-${sourceId}` as const)
	);
}

function buildCategoryGroups({
	categories,
	panelCategories,
}: {
	categories: JianyingFlowerCategoryDefinition[];
	panelCategories: FlowerPanelCategory[];
}) {
	const panelLabels = new Map(
		panelCategories.map(({ label, sourceId }) => [`panel-${sourceId}`, label])
	);
	const fallbackLabels = new Map<string, string>([
		...JIANYING_FLOWER_CATEGORY_GROUPS.map(
			({ id, label }) => [id, label] as const
		),
		["other", "Other"],
	]);
	const groupIds = [...new Set(categories.map(({ groupId }) => groupId))];
	return groupIds.map(
		(id, order) =>
			({
				id,
				label: panelLabels.get(id) ?? fallbackLabels.get(id) ?? "Other",
				categoryIds: categories
					.filter(({ groupId }) => groupId === id)
					.map(({ id: categoryId }) => categoryId),
				order,
			}) satisfies JianyingFlowerCategoryGroupDefinition
	);
}

export function resolveJianyingFlowerTaxonomy({
	categoriesJson,
}: {
	categoriesJson: string | null;
}) {
	const panelCategories = parsePanelCategories({ value: categoriesJson });
	const sourceIds =
		panelCategories.length > 0
			? panelCategories
					.filter(({ isGroup }) => !isGroup)
					.map(({ sourceId }) => sourceId)
			: JIANYING_FLOWER_CATEGORIES.map(({ sourceId }) => sourceId);
	if (sourceIds.length === 0) {
		const categories = fallbackCategories();
		return {
			categories,
			categoryGroups: buildCategoryGroups({ categories, panelCategories: [] }),
		};
	}
	const panelBySourceId = new Map(
		panelCategories.map((category) => [category.sourceId, category])
	);
	const fallbackBySourceId = new Map<
		string,
		(typeof JIANYING_FLOWER_CATEGORIES)[number]
	>(
		JIANYING_FLOWER_CATEGORIES.map((category) => [category.sourceId, category])
	);
	const categories = [...new Set(sourceIds)].map((sourceId, order) => {
		const panelCategory = panelBySourceId.get(sourceId);
		const fallback = fallbackBySourceId.get(sourceId);
		return {
			id: internalCategoryId({ sourceId }),
			sourceId,
			label: panelCategory?.label ?? fallback?.label ?? `Category ${sourceId}`,
			groupId: panelCategory?.parentSourceId
				? `panel-${panelCategory.parentSourceId}`
				: (fallback?.groupId ?? "other"),
			order,
		} satisfies JianyingFlowerCategoryDefinition;
	});
	return {
		categories,
		categoryGroups: buildCategoryGroups({ categories, panelCategories }),
	};
}
