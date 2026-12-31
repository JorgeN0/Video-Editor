import {
	ArrowLeftRightIcon,
	SparklesIcon,
	StickerIcon,
	VideoIcon,
	BlendIcon,
	LucideIcon,
	TypeIcon,
	PaletteIcon,
	ScissorsIcon,
	Layers,
	SquareTerminalIcon,
	TextSelect,
	FolderSync,
	FolderOpenIcon,
	WrenchIcon,
	SearchIcon,
	AudioLinesIcon,
	CaptionsIcon,
	LayoutTemplateIcon,
	SlidersHorizontalIcon,
	SlidersVerticalIcon,
	CodeXmlIcon,
} from "lucide-react";
import { create } from "zustand";
import type { AudioLibrarySectionId } from "@/lib/audio/audio-library-catalog";

export type Tab =
	| "media"
	| "text"
	| "audio"
	| "mixer"
	| "captions"
	| "stickers"
	| "effects"
	| "transitions"
	| "filters"
	| "adjustments"
	| "templates"
	| "nano-edit"
	| "segmentation"
	| "remotion"
	| "hyperframes"
	| "pty"
	| "word-timeline"
	| "project-folder"
	| "search";

export const tabs: { [key in Tab]: { icon: LucideIcon; label: string } } = {
	media: {
		icon: VideoIcon,
		label: "Media",
	},
	"nano-edit": {
		icon: PaletteIcon,
		label: "Skills",
	},
	text: {
		icon: TypeIcon,
		label: "Text",
	},
	audio: {
		icon: AudioLinesIcon,
		label: "Audio",
	},
	mixer: {
		icon: SlidersVerticalIcon,
		label: "Mixer",
	},
	captions: {
		icon: CaptionsIcon,
		label: "Captions",
	},
	stickers: {
		icon: StickerIcon,
		label: "Stickers",
	},
	remotion: {
		icon: Layers,
		label: "Remotion",
	},
	hyperframes: {
		icon: CodeXmlIcon,
		label: "HyperFrames",
	},
	pty: {
		icon: SquareTerminalIcon,
		label: "Terminal",
	},
	"word-timeline": {
		icon: TextSelect,
		label: "Smart Speech",
	},
	"project-folder": {
		icon: FolderSync,
		label: "Project",
	},
	// WIP panels below
	filters: {
		icon: BlendIcon,
		label: "Filters",
	},
	adjustments: {
		icon: SlidersHorizontalIcon,
		label: "Adjust",
	},
	templates: {
		icon: LayoutTemplateIcon,
		label: "Templates",
	},
	segmentation: {
		icon: ScissorsIcon,
		label: "Segment (WIP)",
	},
	effects: {
		icon: SparklesIcon,
		label: "Effects",
	},
	transitions: {
		icon: ArrowLeftRightIcon,
		label: "Transitions",
	},
	search: {
		icon: SearchIcon,
		label: "Search",
	},
};

// --- Tab Groups ---

export type TabGroup = "media" | "agents" | "edit";

export type EditSubgroup = "ai-edit" | "manual-edit";

export interface Subgroup {
	label: string;
	tabs: Tab[];
}

export interface TabGroupDef {
	icon: LucideIcon;
	label: string;
	tabs: Tab[];
	subgroups?: Record<EditSubgroup, Subgroup>;
}

const editSubgroups: Record<EditSubgroup, Subgroup> = {
	"ai-edit": {
		label: "Smart tools",
		tabs: ["word-timeline", "segmentation"],
	},
	"manual-edit": {
		label: "Manual Edit",
		tabs: [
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
		],
	},
};

export const STANDARD_EDITOR_TABS = [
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
] as const satisfies readonly Tab[];

export type StandardEditorTab = (typeof STANDARD_EDITOR_TABS)[number];
export type SoundsPanelTab = AudioLibrarySectionId;

/** Collapsible groups in the sounds panel sidebar (Jianying-style). */
export type AudioSidebarGroupId = "my" | "folders" | "music" | "sfx";

export const tabGroups: { [key in TabGroup]: TabGroupDef } = {
	edit: {
		icon: ScissorsIcon,
		label: "Edit",
		tabs: [
			...editSubgroups["ai-edit"].tabs,
			...editSubgroups["manual-edit"].tabs,
		],
		subgroups: editSubgroups,
	},
	media: {
		icon: FolderOpenIcon,
		label: "Library",
		tabs: ["media", "project-folder", "search"],
	},
	agents: {
		icon: WrenchIcon,
		label: "Agents",
		tabs: ["nano-edit", "pty", "remotion", "hyperframes"],
	},
};

/** Reverse lookup: given a tab in the edit group, return its subgroup. */
function getEditSubgroupForTab(tab: Tab): EditSubgroup | undefined {
	for (const [key, sub] of Object.entries(editSubgroups)) {
		if (sub.tabs.includes(tab)) return key as EditSubgroup;
	}
	return;
}

/** Reverse lookup: given a tab, return which group it belongs to. */
export function getGroupForTab(tab: Tab): TabGroup {
	for (const [groupKey, group] of Object.entries(tabGroups)) {
		if (group.tabs.includes(tab)) {
			return groupKey as TabGroup;
		}
	}
	return "media";
}

// --- Store ---

interface MediaPanelStore {
	activeGroup: TabGroup;
	setActiveGroup: (group: TabGroup) => void;

	activeTab: Tab;
	setActiveTab: (tab: Tab) => void;

	activeEditSubgroup: EditSubgroup;
	setActiveEditSubgroup: (subgroup: EditSubgroup) => void;

	lastTabPerGroup: Record<TabGroup, Tab>;

	activeSoundsTab: SoundsPanelTab;
	setActiveSoundsTab: (tab: SoundsPanelTab) => void;

	collapsedAudioGroups: Record<AudioSidebarGroupId, boolean>;
	setAudioGroupCollapsed: ({
		group,
		collapsed,
	}: {
		group: AudioSidebarGroupId;
		collapsed: boolean;
	}) => void;
}

const defaultLastTabPerGroup: Record<TabGroup, Tab> = {
	media: "media",
	agents: "nano-edit",
	edit: "word-timeline",
};

export const useMediaPanelStore = create<MediaPanelStore>((set) => ({
	activeGroup: "media",
	setActiveGroup: (group) =>
		set((state) => {
			// Callers outside the app (bridges, debug eval) can ask for a removed group.
			const activeGroup = group in tabGroups ? group : "media";
			return { activeGroup, activeTab: state.lastTabPerGroup[activeGroup] };
		}),

	activeTab: "media",
	setActiveTab: (requested) =>
		set((state) => {
			const tab = requested in tabs ? requested : "media";
			const group = getGroupForTab(tab);
			const editSubgroup =
				group === "edit" ? getEditSubgroupForTab(tab) : undefined;
			return {
				activeTab: tab,
				activeGroup: group,
				lastTabPerGroup: { ...state.lastTabPerGroup, [group]: tab },
				...(editSubgroup && { activeEditSubgroup: editSubgroup }),
			};
		}),

	activeEditSubgroup: "ai-edit",
	setActiveEditSubgroup: (subgroup) =>
		set((state) => {
			const firstTab = editSubgroups[subgroup].tabs[0];
			if (!firstTab) return { activeEditSubgroup: subgroup };
			return {
				activeEditSubgroup: subgroup,
				activeTab: firstTab,
				lastTabPerGroup: { ...state.lastTabPerGroup, edit: firstTab },
			};
		}),

	lastTabPerGroup: { ...defaultLastTabPerGroup },

	activeSoundsTab: "music-latest",
	setActiveSoundsTab: (activeSoundsTab) => set({ activeSoundsTab }),

	// Sound effects start collapsed to keep the sidebar short, like Jianying.
	collapsedAudioGroups: {
		my: false,
		folders: false,
		music: false,
		sfx: true,
	},
	setAudioGroupCollapsed: ({ group, collapsed }) =>
		set((state) => ({
			collapsedAudioGroups: {
				...state.collapsedAudioGroups,
				[group]: collapsed,
			},
		})),
}));

// Expose for iPad CLI debugging (qcut://eval, qcut://panel)
(window as any).__mediaPanelStore = useMediaPanelStore;
