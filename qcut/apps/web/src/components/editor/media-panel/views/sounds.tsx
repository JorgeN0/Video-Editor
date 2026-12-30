import {
	Clock3,
	Download,
	FileMusic,
	Heart,
	Search,
	Sparkles,
	Upload,
} from "lucide-react";
import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	type ReactNode,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAudioPreview } from "@/hooks/media/use-audio-preview";
import {
	AUDIO_LIBRARY_CATEGORIES,
	BUILT_IN_AUDIO,
	MUSIC_CATEGORIES,
	SOUND_EFFECT_CATEGORIES,
	findAudioLibraryCategory,
	getCatalogAudio,
	restoreSavedAudio,
	type AudioLibraryCategory,
	type AudioLibrarySectionId,
} from "@/lib/audio/audio-library-catalog";
import { useTranslation, type TranslationKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
	useMediaPanelStore,
	type AudioSidebarGroupId,
} from "@/components/editor/media-panel/store";
import { projectAudioToSound } from "@/lib/audio/ai-music";
import {
	AUDIO_LIBRARY_PERSONAL_CHANGED_EVENT,
	audioLibraryAssetKey,
} from "@/lib/audio/audio-library-personal";
import { buildProjectAudioRecommendations } from "@/lib/audio/audio-project-recommendations";
import { useMediaStore } from "@/stores/media/media-store";
import { useSoundsStore } from "@/stores/media/sounds-store";
import { useProjectStore } from "@/stores/project-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import type { SoundEffect } from "@/types/sounds";
import { AudioPreviewPlayer } from "./audio-preview-player";
import { AudioLibraryItem, type AudioAssetKind } from "./sounds-audio-item";
import { AudioFoldersSidebar } from "./sounds-folders-sidebar";
import { SidebarGroupHeader } from "./sounds-sidebar-group";
import { ProjectAudioRecommendationSummary } from "./sounds-project-recommendations";

interface SidebarItem {
	id: AudioLibrarySectionId;
	labelKey: TranslationKey;
	icon?: ReactNode;
}

const MY_LIBRARY_ITEMS: readonly SidebarItem[] = [
	{
		id: "favorites",
		labelKey: "audioLibrary.section.favorites",
		icon: <Heart className="size-3" />,
	},
	{
		id: "recent",
		labelKey: "audioLibrary.section.recent",
		icon: <Clock3 className="size-3" />,
	},
	{
		id: "downloads",
		labelKey: "audioLibrary.section.downloads",
		icon: <Download className="size-3" />,
	},
	{
		id: "project-audio",
		labelKey: "audioLibrary.section.projectAudio",
		icon: <FileMusic className="size-3" />,
	},
	{
		id: "project-recommended",
		labelKey: "audioLibrary.section.projectRecommended",
		icon: <Sparkles className="size-3" />,
	},
] as const;

const AUDIO_VISIBLE_BATCH_SIZE = 60;

/** Saved entries from removed online catalogues cannot play without a network. */
function isLocalAudio(sound: SoundEffect): boolean {
	const url = sound.previewUrl ?? "";
	return Boolean(sound.mediaId) || (url !== "" && !/^https?:/i.test(url));
}

function matchesAudioQuery({
	sound,
	query,
}: {
	sound: SoundEffect;
	query: string;
}): boolean {
	const normalized = query.trim().toLocaleLowerCase();
	if (!normalized) return true;
	return [
		sound.name,
		sound.localizedName,
		sound.description,
		sound.localizedDescription,
		sound.username,
		...sound.tags,
		...(sound.moods ?? []),
		...(sound.scenes ?? []),
	]
		.filter(Boolean)
		.join(" ")
		.toLocaleLowerCase()
		.includes(normalized);
}

function SidebarButton({
	active,
	icon,
	label,
	onSelect,
}: {
	active: boolean;
	icon?: ReactNode;
	label: string;
	onSelect: () => void;
}) {
	return (
		<button
			type="button"
			className={cn(
				"flex h-7 w-full items-center gap-1.5 rounded px-2 text-left text-[10px] transition-colors",
				active
					? "bg-primary/15 text-primary"
					: "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
			)}
			aria-pressed={active}
			title={label}
			onClick={onSelect}
			onKeyDown={(event) => {
				if (event.key === "Enter" || event.key === " ") {
					event.preventDefault();
					onSelect();
				}
			}}
		>
			{icon}
			<span className="truncate">{label}</span>
		</button>
	);
}

function CategoryList({
	title,
	categories,
	activeSection,
	collapsed,
	onSelect,
	onToggle,
}: {
	title: string;
	categories: readonly AudioLibraryCategory[];
	activeSection: AudioLibrarySectionId;
	collapsed: boolean;
	onSelect: ({ section }: { section: AudioLibrarySectionId }) => void;
	onToggle: () => void;
}) {
	const { t } = useTranslation();
	return (
		<div className="mt-3">
			<SidebarGroupHeader
				title={title}
				collapsed={collapsed}
				onToggle={onToggle}
			/>
			{collapsed ? null : (
				<div className="space-y-0.5">
					{categories.map((category) => (
						<SidebarButton
							key={category.id}
							active={activeSection === category.id}
							label={t(category.labelKey)}
							onSelect={() => onSelect({ section: category.id })}
						/>
					))}
				</div>
			)}
		</div>
	);
}

function isKnownCategory({ section }: { section: AudioLibrarySectionId }) {
	return AUDIO_LIBRARY_CATEGORIES.some((category) => category.id === section);
}

export function SoundsView() {
	const { t } = useTranslation();
	const activeSection = useMediaPanelStore((state) => state.activeSoundsTab);
	const setActiveSection = useMediaPanelStore(
		(state) => state.setActiveSoundsTab
	);
	const setActiveTab = useMediaPanelStore((state) => state.setActiveTab);
	const collapsedGroups = useMediaPanelStore(
		(state) => state.collapsedAudioGroups
	);
	const setAudioGroupCollapsed = useMediaPanelStore(
		(state) => state.setAudioGroupCollapsed
	);
	const toggleGroup = (group: AudioSidebarGroupId) =>
		setAudioGroupCollapsed({ group, collapsed: !collapsedGroups[group] });
	const [query, setQuery] = useState("");
	const [continuousPlayback, setContinuousPlayback] = useState(false);
	const [isPlacingSuggestions, setIsPlacingSuggestions] = useState(false);
	const playNextRef = useRef<
		(({ sound }: { sound: SoundEffect }) => void) | undefined
	>(undefined);
	const savedSounds = useSoundsStore((state) => state.savedSounds);
	const recentSounds = useSoundsStore((state) => state.recentSounds);
	const audioFolders = useSoundsStore((state) => state.audioFolders);
	const loadSavedSounds = useSoundsStore((state) => state.loadSavedSounds);
	const reloadPersonalLibrary = useSoundsStore(
		(state) => state.reloadPersonalLibrary
	);
	const toggleSavedSound = useSoundsStore((state) => state.toggleSavedSound);
	const toggleSoundInFolder = useSoundsStore(
		(state) => state.toggleSoundInFolder
	);
	const createAudioFolder = useSoundsStore((state) => state.createAudioFolder);
	const renameAudioFolder = useSoundsStore((state) => state.renameAudioFolder);
	const deleteAudioFolder = useSoundsStore((state) => state.deleteAudioFolder);
	const markSoundRecent = useSoundsStore((state) => state.markSoundRecent);
	const addSoundCuesToTimeline = useSoundsStore(
		(state) => state.addSoundCuesToTimeline
	);
	const mediaItems = useMediaStore((state) => state.mediaItems);
	const tracks = useTimelineStore((state) => state.tracks);
	const activeProject = useProjectStore((state) => state.activeProject);
	const projectName = activeProject?.name ?? "";
	const preview = useAudioPreview({
		onEnded: ({ sound }) => playNextRef.current?.({ sound }),
	});
	const category = findAudioLibraryCategory({ categoryId: activeSection });
	const catalogActive = isKnownCategory({ section: activeSection });
	// Personal sections (favorites, recents, folders) have no catalog category;
	// untyped legacy items there default to sound effects, never to the
	// fallback music category.
	const fallbackKind: AudioAssetKind = catalogActive
		? category.kind
		: "sound-effect";
	useEffect(() => {
		void loadSavedSounds();
	}, [loadSavedSounds]);

	useEffect(() => {
		window.addEventListener(
			AUDIO_LIBRARY_PERSONAL_CHANGED_EVENT,
			reloadPersonalLibrary
		);
		return () =>
			window.removeEventListener(
				AUDIO_LIBRARY_PERSONAL_CHANGED_EVENT,
				reloadPersonalLibrary
			);
	}, [reloadPersonalLibrary]);

	const catalogResults = useMemo(
		() => getCatalogAudio({ category, query }),
		[category, query]
	);
	const projectItems = useMemo(
		() =>
			mediaItems
				.filter((mediaItem) => mediaItem.type === "audio")
				.map((mediaItem) => projectAudioToSound({ mediaItem })),
		[mediaItems]
	);
	const projectItemsByMediaId = useMemo(
		() => new Map(projectItems.map((sound) => [sound.mediaId, sound])),
		[projectItems]
	);
	const savedItems = useMemo(
		() =>
			savedSounds
				.map((savedSound) =>
					savedSound.mediaId
						? (projectItemsByMediaId.get(savedSound.mediaId) ??
							restoreSavedAudio({ savedSound }))
						: restoreSavedAudio({ savedSound })
				)
				.filter(isLocalAudio),
		[projectItemsByMediaId, savedSounds]
	);
	const recentItems = useMemo(
		() =>
			recentSounds
				.map((savedSound) =>
					savedSound.mediaId
						? (projectItemsByMediaId.get(savedSound.mediaId) ??
							restoreSavedAudio({ savedSound }))
						: restoreSavedAudio({ savedSound })
				)
				.filter(isLocalAudio),
		[projectItemsByMediaId, recentSounds]
	);
	const projectRecommendations = useMemo(
		() =>
			buildProjectAudioRecommendations({
				catalog: BUILT_IN_AUDIO,
				mediaItems,
				projectName,
				tracks,
			}),
		[mediaItems, projectName, tracks]
	);
	const activeFolder = activeSection.startsWith("audio-folder:")
		? audioFolders.find(
				(folder) => folder.id === activeSection.slice("audio-folder:".length)
			)
		: undefined;
	const folderItems = useMemo(() => {
		if (!activeFolder) return [];
		const folderAssetKeys = new Set(activeFolder.assetKeys);
		return savedItems.filter((sound) =>
			folderAssetKeys.has(
				audioLibraryAssetKey({
					kind: sound.kind ?? "sound-effect",
					id: sound.id,
				})
			)
		);
	}, [activeFolder, savedItems]);
	const personalItems = useMemo(() => {
		const source =
			activeSection === "favorites"
				? savedItems
				: activeSection === "recent"
					? recentItems
					: activeSection === "project-audio"
						? projectItems
						: activeSection === "project-recommended"
							? projectRecommendations.sounds
							: activeSection.startsWith("audio-folder:")
								? folderItems
								: BUILT_IN_AUDIO;
		return source.filter((sound) => matchesAudioQuery({ sound, query }));
	}, [
		activeSection,
		folderItems,
		projectItems,
		projectRecommendations.sounds,
		query,
		recentItems,
		savedItems,
	]);
	const displayedItems = catalogActive ? catalogResults : personalItems;
	// Keep large personal libraries bounded.
	const [visibleCount, setVisibleCount] = useState(AUDIO_VISIBLE_BATCH_SIZE);
	// Switching category or search starts a fresh window.
	// biome-ignore lint/correctness/useExhaustiveDependencies: reset the batch when either selection changes
	useEffect(() => {
		setVisibleCount(AUDIO_VISIBLE_BATCH_SIZE);
	}, [activeSection, query]);
	const visibleItems = useMemo(
		() => displayedItems.slice(0, visibleCount),
		[displayedItems, visibleCount]
	);
	const canLoadMore = displayedItems.length > visibleCount;
	const showMore = () =>
		setVisibleCount((count) => count + AUDIO_VISIBLE_BATCH_SIZE);
	const title = catalogActive
		? t(category.labelKey)
		: activeSection === "favorites"
			? t("audioLibrary.section.favorites")
			: activeSection === "recent"
				? t("audioLibrary.section.recent")
				: activeSection === "project-audio"
					? t("audioLibrary.section.projectAudio")
					: activeSection === "project-recommended"
						? t("audioLibrary.section.projectRecommended")
						: (activeFolder?.name ?? t("audioLibrary.section.downloads"));

	const selectSection = ({ section }: { section: AudioLibrarySectionId }) => {
		setActiveSection(section);
		setQuery("");
	};

	useEffect(() => {
		if (activeSection.startsWith("audio-folder:") && !activeFolder) {
			setActiveSection("favorites");
			setQuery("");
		}
	}, [activeFolder, activeSection, setActiveSection]);
	const playSound = ({
		sound,
		kind,
	}: {
		sound: SoundEffect;
		kind: AudioAssetKind;
	}) => {
		markSoundRecent(sound, kind);
		void preview.togglePreview({ sound });
	};
	const autoPlaceSuggestedSfx = async () => {
		if (projectRecommendations.cues.length === 0 || isPlacingSuggestions)
			return;
		setIsPlacingSuggestions(true);
		try {
			const count = await addSoundCuesToTimeline({
				cues: projectRecommendations.cues.map((cue) => ({
					sound: cue.sound,
					kind: "sound-effect" as const,
					startTime: cue.time,
				})),
			});
			toast.success(t("audioLibrary.recommendation.placed", { count }));
		} catch {
			toast.error(t("audioLibrary.recommendation.placeFailed"));
		} finally {
			setIsPlacingSuggestions(false);
		}
	};
	useEffect(() => {
		playNextRef.current = ({ sound }) => {
			if (!continuousPlayback) return;
			const currentIndex = displayedItems.findIndex(
				(item) => item.id === sound.id
			);
			const nextSound = displayedItems[currentIndex + 1];
			if (!nextSound) return;
			const nextKind = nextSound.kind ?? fallbackKind;
			markSoundRecent(nextSound, nextKind);
			void preview.togglePreview({ sound: nextSound });
		};
	}, [
		fallbackKind,
		continuousPlayback,
		displayedItems,
		markSoundRecent,
		preview.togglePreview,
	]);

	return (
		<div
			className="relative flex h-full min-h-0 bg-panel"
			data-testid="audio-library"
		>
			<aside className="w-[118px] shrink-0 border-r border-border/60 bg-panel-accent/40">
				<ScrollArea className="h-full">
					<div className="p-2 pb-20">
						<Button
							type="button"
							variant="secondary"
							size="sm"
							className="mb-3 h-8 w-full justify-start px-2 text-[10px]"
							onClick={() => setActiveTab("media")}
							onKeyDown={(event) => {
								if (event.key === "Enter" || event.key === " ") {
									event.preventDefault();
									setActiveTab("media");
								}
							}}
						>
							<Upload className="size-3" />
							{t("audioLibrary.import")}
						</Button>

						<SidebarGroupHeader
							title={t("audioLibrary.my")}
							collapsed={collapsedGroups.my}
							onToggle={() => toggleGroup("my")}
						/>
						{collapsedGroups.my ? null : (
							<div className="space-y-0.5">
								{MY_LIBRARY_ITEMS.map((item) => (
									<SidebarButton
										key={item.id}
										active={activeSection === item.id}
										icon={item.icon}
										label={t(item.labelKey)}
										onSelect={() => selectSection({ section: item.id })}
									/>
								))}
							</div>
						)}

						<AudioFoldersSidebar
							activeSection={activeSection}
							collapsed={collapsedGroups.folders}
							folders={audioFolders}
							onSelect={selectSection}
							onToggle={() => toggleGroup("folders")}
							onCreate={({ name }) => {
								const folderId = createAudioFolder({ name });
								if (folderId) {
									setAudioGroupCollapsed({
										group: "folders",
										collapsed: false,
									});
									selectSection({ section: `audio-folder:${folderId}` });
								}
								return folderId;
							}}
							onRename={renameAudioFolder}
							onDelete={deleteAudioFolder}
						/>

						<CategoryList
							title={t("audioLibrary.music")}
							categories={MUSIC_CATEGORIES}
							activeSection={activeSection}
							collapsed={collapsedGroups.music}
							onSelect={selectSection}
							onToggle={() => toggleGroup("music")}
						/>
						<CategoryList
							title={t("audioLibrary.soundEffects")}
							categories={SOUND_EFFECT_CATEGORIES}
							activeSection={activeSection}
							collapsed={collapsedGroups.sfx}
							onSelect={selectSection}
							onToggle={() => toggleGroup("sfx")}
						/>
					</div>
				</ScrollArea>
			</aside>

			<section className="flex min-w-0 flex-1 flex-col pb-[62px]">
				<div className="shrink-0 border-b border-border/60 p-3">
					<div className="flex items-center gap-2">
						<div className="relative min-w-0 flex-1">
							<Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
							<Input
								value={query}
								onChange={(event) => setQuery(event.target.value)}
								placeholder={t("audioLibrary.search.placeholder")}
								aria-label={t("audioLibrary.search.label")}
								className="h-8 pl-8 text-xs"
							/>
						</div>
					</div>
					<div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
						<span className="font-medium text-foreground">{title}</span>
						<span>
							{t("audioLibrary.resultCount", {
								count: displayedItems.length,
							})}
						</span>
					</div>
				</div>

				<ScrollArea className="min-h-0 flex-1">
					<div className="p-3">
						{activeSection === "project-recommended" ? (
							<ProjectAudioRecommendationSummary
								recommendations={projectRecommendations}
								isPlacing={isPlacingSuggestions}
								onAutoPlace={() => void autoPlaceSuggestedSfx()}
							/>
						) : null}
						{displayedItems.length > 0 ? (
							<div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-2">
								{visibleItems.map((sound) => {
									const kind = sound.kind ?? fallbackKind;
									return (
										<AudioLibraryItem
											key={`${kind}-${sound.id}`}
											sound={sound}
											assetKind={kind}
											folders={audioFolders}
											isPlaying={preview.playingId === sound.id}
											onPlay={() => playSound({ sound, kind })}
											onToggleSaved={() => void toggleSavedSound(sound, kind)}
											onToggleFolder={({ folderId }) =>
												void toggleSoundInFolder({ folderId, sound, kind })
											}
										/>
									);
								})}
							</div>
						) : (
							<div className="flex h-48 items-center justify-center text-xs text-muted-foreground">
								{t("audioLibrary.empty")}
							</div>
						)}
						{canLoadMore ? (
							<Button
								type="button"
								variant="outline"
								size="sm"
								className="mt-3 w-full"
								onClick={showMore}
								onKeyDown={(event) => {
									if (event.key === "Enter" || event.key === " ") {
										event.preventDefault();
										showMore();
									}
								}}
							>
								{t("audioLibrary.loadMore")}
							</Button>
						) : null}
					</div>
				</ScrollArea>
			</section>

			{preview.playingSound ? (
				<AudioPreviewPlayer
					sound={preview.playingSound}
					isPlaying={preview.isPlaying}
					currentTime={preview.currentTime}
					duration={preview.duration}
					volume={preview.volume}
					continuousPlayback={continuousPlayback}
					onToggle={() => {
						const sound = preview.playingSound;
						if (sound) void preview.togglePreview({ sound });
					}}
					onSeek={preview.seek}
					onVolumeChange={preview.setVolume}
					onContinuousPlaybackChange={({ enabled }) =>
						setContinuousPlayback(enabled)
					}
					onClose={preview.stop}
				/>
			) : null}
		</div>
	);
}
