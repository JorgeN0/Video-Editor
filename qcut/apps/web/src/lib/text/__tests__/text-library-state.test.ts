import { describe, expect, it } from "vitest";
import {
	EMPTY_TEXT_LIBRARY_STATE,
	getTextDefinitionsForLibraryCategory,
	markTextTemplateUsed,
	parseTextLibraryState,
	toggleFavoriteTextTemplate,
} from "../text-library-state";
import type { TextTemplateDefinition } from "../text-template-registry";

const templateDefinitions = [
	createDefinition({ id: "first", category: "basic" }),
	createDefinition({ id: "second", category: "basic" }),
	createDefinition({ id: "third", category: "favorites" }),
] as const;

function createDefinition({
	id,
	category,
}: {
	id: string;
	category: TextTemplateDefinition["category"];
}): TextTemplateDefinition {
	return {
		id,
		name: id,
		category,
		groupId: "new-text",
		variantId: "plain",
		content: id,
		stylePresetId: "clean-white",
		keywords: [id, category, "text", "template", "test"],
		premium: false,
		resource: {
			assetId: `text-new-text-${category}-${id}`,
			packageId: `text-new-text-${category}`,
			version: 1,
			entitlement: "free",
			cacheKey: `text-assets/text-new-text-${category}/${id}@1`,
			sizeKb: 192,
		},
		catalogVisible: true,
	};
}

describe("text library state", () => {
	it("parses persisted state defensively", () => {
		expect(parseTextLibraryState({ value: null })).toEqual(
			EMPTY_TEXT_LIBRARY_STATE
		);
		expect(
			parseTextLibraryState({
				value: {
					favoriteIds: ["first", "first", "", 3],
					recentIds: ["third", "first"],
					downloadRecords: [{ templateId: "second", status: "cached" }],
					hasSvipAccess: true,
				},
			})
		).toEqual({
			favoriteIds: ["first"],
			recentIds: ["third", "first"],
		});
	});

	it("toggles favorites and recent usage without duplicates", () => {
		const favorited = toggleFavoriteTextTemplate({
			state: EMPTY_TEXT_LIBRARY_STATE,
			templateId: "first",
		});
		expect(favorited.favoriteIds).toEqual(["first"]);
		expect(
			toggleFavoriteTextTemplate({ state: favorited, templateId: "first" })
				.favoriteIds
		).toEqual([]);

		const recent = markTextTemplateUsed({
			state: { ...EMPTY_TEXT_LIBRARY_STATE, recentIds: ["first", "second"] },
			templateId: "second",
		});
		expect(recent.recentIds).toEqual(["second", "first"]);
	});

	it("resolves virtual categories from user state", () => {
		const state = {
			...EMPTY_TEXT_LIBRARY_STATE,
			favoriteIds: ["second", "missing"],
			recentIds: ["third", "first"],
		};

		expect(
			getTextDefinitionsForLibraryCategory({
				category: "favorites",
				definitions: templateDefinitions,
				state,
			}).map((definition) => definition.id)
		).toEqual(["second"]);
		expect(
			getTextDefinitionsForLibraryCategory({
				category: "recent",
				definitions: templateDefinitions,
				state,
			}).map((definition) => definition.id)
		).toEqual(["third", "first"]);
		expect(
			getTextDefinitionsForLibraryCategory({
				category: "brand-kit",
				definitions: templateDefinitions,
				state,
			})
		).toEqual([]);
		expect(
			getTextDefinitionsForLibraryCategory({
				category: "drafts",
				definitions: templateDefinitions,
				state,
			})
		).toEqual([]);
	});

	it("resolves marketplace recommendations from metadata overrides", () => {
		expect(
			getTextDefinitionsForLibraryCategory({
				category: "recommended",
				definitions: templateDefinitions,
				state: EMPTY_TEXT_LIBRARY_STATE,
			})
		).toEqual([]);
		expect(
			getTextDefinitionsForLibraryCategory({
				category: "recommended",
				definitions: templateDefinitions,
				marketplaceOverrides: {
					second: { remoteTags: ["market:recommended"] },
				},
				state: EMPTY_TEXT_LIBRARY_STATE,
			}).map((definition) => definition.id)
		).toEqual(["second"]);
		expect(
			getTextDefinitionsForLibraryCategory({
				category: "recommended",
				definitions: templateDefinitions,
				marketplaceSections: [
					{
						id: "recommended",
						templateIds: ["second", "missing", "first", "second"],
						title: "Recommended",
					},
				],
				state: EMPTY_TEXT_LIBRARY_STATE,
			}).map((definition) => definition.id)
		).toEqual(["second", "first"]);
	});

	it("resolves marketplace trending from remote sections before heat fallback", () => {
		expect(
			getTextDefinitionsForLibraryCategory({
				category: "trending",
				definitions: templateDefinitions,
				marketplaceSections: [
					{
						id: "trending",
						templateIds: ["third", "missing", "second", "third"],
						title: "Trending now",
					},
				],
				state: EMPTY_TEXT_LIBRARY_STATE,
			}).map((definition) => definition.id)
		).toEqual(["third", "second"]);
	});
});
