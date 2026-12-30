import { describe, it, expect, beforeEach } from "vitest";
import {
	STANDARD_EDITOR_TABS,
	Tab,
	TabGroup,
	tabs,
	tabGroups,
	getGroupForTab,
	useMediaPanelStore,
} from "../store";

describe("media-panel store", () => {
	beforeEach(() => {
		// Reset store to defaults before each test
		useMediaPanelStore.setState({
			activeGroup: "media",
			activeTab: "media",
			activeEditSubgroup: "ai-edit",
			lastTabPerGroup: {
				media: "media",
				agents: "remotion",
				edit: "word-timeline",
			},
		});
	});

	describe("tabGroups coverage", () => {
		it("keeps the standard editor tools in the intended order", () => {
			expect(STANDARD_EDITOR_TABS).toEqual([
				"media",
				"audio",
				"mixer",
				"text",
				"stickers",
				"effects",
				"transitions",
				"captions",
				"filters",
				"adjustments",
				"templates",
			]);
		});

		it("every tab appears in exactly one group", () => {
			const allTabs = Object.keys(tabs) as Tab[];
			const groupedTabs: Tab[] = [];

			for (const group of Object.values(tabGroups)) {
				groupedTabs.push(...group.tabs);
			}

			// Every tab is grouped
			for (const tab of allTabs) {
				expect(groupedTabs).toContain(tab);
			}

			// No duplicates
			const unique = new Set(groupedTabs);
			expect(unique.size).toBe(groupedTabs.length);

			// Same count
			expect(groupedTabs.length).toBe(allTabs.length);
		});

		it("every group has at least one tab", () => {
			const groupKeys = Object.keys(tabGroups) as TabGroup[];
			for (const key of groupKeys) {
				expect(tabGroups[key].tabs.length).toBeGreaterThan(0);
			}
		});

		it("every group has an icon and label", () => {
			const groupKeys = Object.keys(tabGroups) as TabGroup[];
			for (const key of groupKeys) {
				expect(tabGroups[key].icon).toBeDefined();
				expect(tabGroups[key].label).toBeTruthy();
			}
		});
	});

	describe("getGroupForTab", () => {
		it("returns correct group for each tab", () => {
			expect(getGroupForTab("media")).toBe("media");
			expect(getGroupForTab("project-folder")).toBe("media");
			expect(getGroupForTab("segmentation")).toBe("edit");

			expect(getGroupForTab("word-timeline")).toBe("edit");

			expect(getGroupForTab("text")).toBe("edit");
			expect(getGroupForTab("stickers")).toBe("edit");
			expect(getGroupForTab("filters")).toBe("edit");
			expect(getGroupForTab("adjustments")).toBe("edit");
			expect(getGroupForTab("templates")).toBe("edit");
			expect(getGroupForTab("effects")).toBe("edit");
			expect(getGroupForTab("transitions")).toBe("edit");

			expect(getGroupForTab("nano-edit")).toBe("agents");
			expect(getGroupForTab("remotion")).toBe("agents");
			expect(getGroupForTab("pty")).toBe("agents");
		});
	});

	describe("setActiveGroup", () => {
		it("sets activeGroup and restores last tab for that group", () => {
			const { setActiveGroup } = useMediaPanelStore.getState();

			setActiveGroup("agents");
			const state = useMediaPanelStore.getState();
			expect(state.activeGroup).toBe("agents");
			expect(state.activeTab).toBe("remotion"); // last tab set for agents
		});

		it("restores previously used tab when switching back", () => {
			const store = useMediaPanelStore.getState();

			// Go to agents, pick pty
			store.setActiveGroup("agents");
			store.setActiveTab("pty");

			// Switch away to edit
			store.setActiveGroup("edit");
			expect(useMediaPanelStore.getState().activeTab).toBe("word-timeline");

			// Switch back to agents — should remember pty
			store.setActiveGroup("agents");
			expect(useMediaPanelStore.getState().activeTab).toBe("pty");
		});
	});

	describe("setActiveTab", () => {
		it("updates activeTab, activeGroup, and lastTabPerGroup", () => {
			const { setActiveTab } = useMediaPanelStore.getState();

			setActiveTab("pty");
			const state = useMediaPanelStore.getState();
			expect(state.activeTab).toBe("pty");
			expect(state.activeGroup).toBe("agents");
			expect(state.lastTabPerGroup.agents).toBe("pty");
		});

		it("does not affect other groups in lastTabPerGroup", () => {
			const { setActiveTab } = useMediaPanelStore.getState();

			setActiveTab("segmentation");
			const state = useMediaPanelStore.getState();
			expect(state.lastTabPerGroup.edit).toBe("segmentation");
			// Other groups unchanged
			expect(state.lastTabPerGroup.media).toBe("media");
			expect(state.lastTabPerGroup.agents).toBe("remotion");
		});

		it("falls back to media for a tab that no longer exists", () => {
			useMediaPanelStore.getState().setActiveTab("ai" as Tab);
			const state = useMediaPanelStore.getState();
			expect(state.activeTab).toBe("media");
			expect(state.activeGroup).toBe("media");
		});
	});
});
