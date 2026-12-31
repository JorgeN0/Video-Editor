import { usePresetName } from "@/lib/i18n/preset-name";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { assetManifestIdentity } from "@qcut/editor-core";
import { FlaskConical, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	loadJianyingFilterRecents,
	rememberJianyingFilter,
} from "@/lib/filters/jianying-filter-lab-preferences";
import { cn } from "@/lib/utils";
import { useAssetLibraryStore } from "@/stores/asset-library-store";
import type {
	ColorCubeLut,
	ColorLutSettings,
	ColorMultiPassSettings,
} from "@/types/timeline";
import type {
	JianyingFilterImplementation,
	JianyingFilterLabFilterSummary,
	JianyingFilterLabLutSummary,
} from "@/types/electron";
import { JIANYING_FILTER_IMPLEMENTATION_LABELS } from "./jianying-filter-lab-labels";
import { JianyingFilterLabSidebar } from "./jianying-filter-lab-sidebar";
import { JianyingFilterLabTile } from "./jianying-filter-lab-tile";
import { JianyingFilterLabControls } from "./jianying-filter-lab-controls";
import { JianyingFilterRuntimeStatus } from "./jianying-filter-runtime-status";
import { useJianyingFilterLab } from "./use-jianying-filter-lab";

type CatalogView = "available" | "favorites" | "recent" | "all";
type ImplementationFilter = "all" | JianyingFilterImplementation;

const ALL_CATEGORIES = "all";
const UNCATEGORIZED = "__uncategorized";
const INITIAL_VISIBLE_FILTERS = 120;

const CATALOG_VIEWS: Array<{ id: CatalogView; label: string }> = [
	{ id: "available", label: "Ready" },
	{ id: "favorites", label: "Favorites" },
	{ id: "recent", label: "Recent" },
	{ id: "all", label: "All catalogs" },
];

const IMPLEMENTATION_OPTIONS: Array<{
	id: ImplementationFilter;
	label: string;
}> = [
	{ id: "all", label: "All types" },
	{ id: "single-lut", label: "Single LUT" },
	{ id: "dual-lut", label: "Dual LUT" },
	{ id: "face-region-lut", label: "Face region LUT" },
	{ id: "shader", label: "Shader" },
	{ id: "face-ai", label: "Face AI" },
	{ id: "unknown", label: "Unidentified" },
];

function unavailableMessage({
	filter,
}: {
	filter: JianyingFilterLabFilterSummary;
}) {
	if (filter.cacheStatus === "partial") {
		return `The locally cached version of "${filter.title}" is incomplete or out of date`;
	}
	if (filter.implementation === "dual-lut") {
		return `"${filter.title}" must be rendered with the background and skin tone LUTs plus a skin mask`;
	}
	if (filter.implementation === "face-region-lut") {
		return `"${filter.title}" must be rendered with face landmarks, region masks, and dual LUTs`;
	}
	if (filter.implementation === "face-ai") {
		return `"${filter.title}" depends on face or skin algorithms and cannot be applied as a regular LUT`;
	}
	if (filter.implementation === "shader") {
		return `"${filter.title}" is a shader effect package whose renderer is not yet integrated`;
	}
	return `The implementation type of "${filter.title}" has not been confirmed`;
}

function filterMatchesQuery({
	filter,
	query,
	showName,
}: {
	filter: JianyingFilterLabFilterSummary;
	query: string;
	showName: (name: string) => string;
}) {
	if (!query) return true;
	return [
		filter.title,
		filter.resourceId,
		filter.version,
		JIANYING_FILTER_IMPLEMENTATION_LABELS[filter.implementation],
		...filter.categories,
		showName(filter.title ?? ""),
		...filter.categories.map(showName),
	]
		.filter((value): value is string => Boolean(value))
		.some((value) => value.toLocaleLowerCase().includes(query));
}

function filterMatchesCatalogView({
	filter,
	view,
}: {
	filter: JianyingFilterLabFilterSummary;
	view: CatalogView;
}) {
	if (view === "available") return filter.available;
	return true;
}

export function JianyingFilterLab({
	targetName,
	activeEffect,
	sidebarHost,
	onApply,
	onApplyMultiPass,
	onEffectEnabledChange,
	onEffectIntensityChange,
	onEffectIntensityCommit,
}: {
	targetName?: string;
	activeEffect?:
		| ColorLutSettings
		| Pick<ColorMultiPassSettings, "enabled" | "name" | "intensity">
		| null;
	sidebarHost?: HTMLElement | null;
	onApply: ({
		name,
		cube,
		skinCube,
		entry,
		localRuntimeReady,
	}: {
		name: string;
		cube: ColorCubeLut;
		skinCube?: ColorCubeLut;
		entry: JianyingFilterLabLutSummary;
		localRuntimeReady?: boolean;
	}) => void;
	onApplyMultiPass?: ({
		settings,
		layerName,
		successMessage,
	}: {
		settings: ColorMultiPassSettings;
		layerName?: string;
		successMessage?: string;
	}) => void;
	onEffectEnabledChange?: ({ enabled }: { enabled: boolean }) => void;
	onEffectIntensityChange?: ({ value }: { value: number }) => void;
	onEffectIntensityCommit?: () => void;
}) {
	const showName = usePresetName();
	const {
		checking,
		count,
		cachedCount,
		availableCount,
		filters,
		categories,
		error,
		refresh,
	} = useJianyingFilterLab();
	const [query, setQuery] = useState("");
	const [catalogView, setCatalogView] = useState<CatalogView>("available");
	const [implementation, setImplementation] =
		useState<ImplementationFilter>("all");
	const [category, setCategory] = useState(ALL_CATEGORIES);
	const [loadingResourceId, setLoadingResourceId] = useState("");
	const [visibleLimit, setVisibleLimit] = useState(INITIAL_VISIBLE_FILTERS);
	const [recentIds, setRecentIds] = useState(loadJianyingFilterRecents);
	const favorites = useAssetLibraryStore((state) => state.favorites);
	const toggleFavorite = useAssetLibraryStore((state) => state.toggleFavorite);
	const favoriteIds = useMemo(
		() =>
			new Set(
				filters
					.filter(
						({ resourceId }) =>
							favorites[
								assetManifestIdentity({
									kind: "filter",
									id: `jianying:${resourceId}`,
								})
							] === true
					)
					.map(({ resourceId }) => resourceId)
			),
		[favorites, filters]
	);

	const categoryOptions = useMemo(() => {
		const options = [
			{
				id: ALL_CATEGORIES,
				label: "All",
				total: count,
				available: availableCount,
			},
			...categories.map((entry) => ({
				id: entry.name,
				label: showName(entry.name),
				...entry,
			})),
		];
		const uncategorized = filters.filter(
			({ categories: names }) => names.length === 0
		);
		if (uncategorized.length > 0) {
			options.push({
				id: UNCATEGORIZED,
				label: "Uncategorized",
				total: uncategorized.length,
				available: uncategorized.filter(({ available }) => available).length,
			});
		}
		return options;
	}, [availableCount, categories, count, filters, showName]);
	const activeCategory = categoryOptions.some(({ id }) => id === category)
		? category
		: ALL_CATEGORIES;
	// The accessible names here are the panel's contract: a category tab reads
	// "夏日 1/2", a view tab reads "已缓存". Keep them stable when restyling.
	const sidebarGroups = useMemo(
		() => [
			{
				id: "views",
				label: "Browse",
				activeId: catalogView,
				entries: CATALOG_VIEWS.map(({ id, label }) => ({ id, label })),
				onSelect: ({ id }: { id: string }) => {
					setCatalogView(id as CatalogView);
					setVisibleLimit(INITIAL_VISIBLE_FILTERS);
				},
			},
			{
				id: "categories",
				label: "Filter library",
				activeId: activeCategory,
				entries: categoryOptions.map((option) => ({
					id: option.id,
					label: option.label,
					count: `${option.available}/${option.total}`,
				})),
				onSelect: ({ id }: { id: string }) => {
					setCategory(id);
					setVisibleLimit(INITIAL_VISIBLE_FILTERS);
				},
			},
		],
		[activeCategory, catalogView, categoryOptions]
	);
	const matchingFilters = useMemo(() => {
		const normalizedQuery = query.trim().toLocaleLowerCase();
		const recentOrder = new Map(recentIds.map((id, index) => [id, index]));
		const matched = filters.filter((filter) => {
			if (!filterMatchesCatalogView({ filter, view: catalogView }))
				return false;
			if (catalogView === "favorites" && !favoriteIds.has(filter.resourceId)) {
				return false;
			}
			if (catalogView === "recent" && !recentOrder.has(filter.resourceId)) {
				return false;
			}
			if (
				implementation !== "all" &&
				filter.implementation !== implementation
			) {
				return false;
			}
			if (activeCategory === UNCATEGORIZED) {
				if (filter.categories.length > 0) return false;
			} else if (
				activeCategory !== ALL_CATEGORIES &&
				!filter.categories.includes(activeCategory)
			) {
				return false;
			}
			return filterMatchesQuery({
				filter,
				query: normalizedQuery,
				showName,
			});
		});
		if (catalogView === "recent") {
			matched.sort(
				(left, right) =>
					(recentOrder.get(left.resourceId) ?? Number.MAX_SAFE_INTEGER) -
					(recentOrder.get(right.resourceId) ?? Number.MAX_SAFE_INTEGER)
			);
		}
		return matched;
	}, [
		activeCategory,
		catalogView,
		favoriteIds,
		filters,
		implementation,
		query,
		recentIds,
		showName,
	]);
	const visibleFilters = matchingFilters.slice(0, visibleLimit);

	const applyFilter = async ({
		filter,
	}: {
		filter: JianyingFilterLabFilterSummary;
	}) => {
		if (!filter.available) {
			toast.info(showName(unavailableMessage({ filter })));
			return;
		}
		if (filter.implementation === "face-region-lut") {
			if (!filter.version) {
				toast.error("This filter has no verifiable local version");
				return;
			}
			if (!onApplyMultiPass) {
				toast.error(
					"The interface for applying local face-region filters is unavailable"
				);
				return;
			}
			onApplyMultiPass({
				settings: {
					enabled: true,
					presetId: `jianying-face-region-${filter.resourceId}`,
					name: filter.title,
					intensity: 100,
					fidelity: "native-local",
					nativeEffect: {
						provider: "jianying-local-effect-v1",
						resourceId: filter.resourceId,
						version: filter.version,
					},
					passes: [],
				},
				layerName: `JianYing face region - ${filter.title}`,
				successMessage: `Applied ${showName(filter.title)} local face-region filter`,
			});
			setRecentIds((current) =>
				rememberJianyingFilter({ resourceId: filter.resourceId, current })
			);
			return;
		}
		const reference = filter.luts.find(({ role }) =>
			filter.implementation === "dual-lut"
				? role === "background"
				: role === "single"
		);
		const skinReference = filter.luts.find(({ role }) => role === "skin");
		if (
			!filter.renderer &&
			(!reference || (filter.implementation === "dual-lut" && !skinReference))
		) {
			toast.error("This filter has no complete, loadable LUT");
			return;
		}
		const api = window.electronAPI?.jianyingFilterLab;
		if (!api) {
			toast.error("Filter Lab is only available in the Offcut desktop app");
			return;
		}
		setLoadingResourceId(filter.resourceId);
		try {
			if (filter.renderer) {
				if (!onApplyMultiPass) {
					throw new Error(
						"The interface for applying multi-pass shaders is unavailable"
					);
				}
				const loaded = await api.loadRenderer({
					resourceId: filter.resourceId,
				});
				onApplyMultiPass({ settings: loaded });
				setRecentIds((current) =>
					rememberJianyingFilter({ resourceId: filter.resourceId, current })
				);
				return;
			}
			if (!reference) {
				throw new Error("This filter has no loadable LUT");
			}
			const [loaded, loadedSkin, localRuntime] = await Promise.all([
				api.load({ lutId: reference.lutId }),
				skinReference ? api.load({ lutId: skinReference.lutId }) : undefined,
				skinReference && typeof api.inspectLocalRuntime === "function"
					? api.inspectLocalRuntime()
					: undefined,
			]);
			onApply({
				name: filter.title,
				cube: loaded.cube,
				...(loadedSkin ? { skinCube: loadedSkin.cube } : {}),
				...(localRuntime
					? { localRuntimeReady: localRuntime.state === "ready" }
					: {}),
				entry: loaded,
			});
			setRecentIds((current) =>
				rememberJianyingFilter({ resourceId: filter.resourceId, current })
			);
		} catch (cause) {
			toast.error(
				cause instanceof Error
					? showName(cause.message)
					: "Could not load the JianYing LUT"
			);
		} finally {
			setLoadingResourceId("");
		}
	};
	const externalSidebar = sidebarHost !== undefined;
	const sidebar = (
		<JianyingFilterLabSidebar groups={sidebarGroups} nested={externalSidebar} />
	);

	return (
		<div className="space-y-2.5" data-testid="jianying-filter-lab">
			<div className="flex items-center gap-1.5">
				<div className="relative min-w-0 flex-1">
					<Search
						className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
						aria-hidden="true"
					/>
					<input
						type="search"
						value={query}
						placeholder="Search filters"
						aria-label="Search JianYing filter catalog"
						className="h-8 w-full rounded-sm border border-border/70 bg-background pl-7 pr-2 text-xs outline-none transition-colors placeholder:text-muted-foreground focus:border-primary/60"
						onChange={(event) => {
							setQuery(event.target.value);
							setVisibleLimit(INITIAL_VISIBLE_FILTERS);
						}}
					/>
				</div>
				<Button
					type="button"
					variant="outline"
					size="icon"
					className="size-8 shrink-0"
					disabled={checking}
					title="Rescan the local JianYing cache"
					aria-label="Rescan the local JianYing cache"
					onClick={() => void refresh()}
					onKeyDown={(event) => {
						if (event.key === "Escape") event.currentTarget.blur();
					}}
				>
					<RefreshCw className={cn("size-3.5", checking && "animate-spin")} />
				</Button>
			</div>

			<div className="flex items-center gap-1.5">
				<select
					value={implementation}
					aria-label="Filter by implementation type"
					className="h-7 min-w-0 flex-1 rounded-sm border border-border/60 bg-background px-1 text-[10px] text-foreground outline-none focus:border-primary/60"
					onChange={(event) => {
						setImplementation(event.target.value as ImplementationFilter);
						setVisibleLimit(INITIAL_VISIBLE_FILTERS);
					}}
				>
					{IMPLEMENTATION_OPTIONS.map((option) => (
						<option key={option.id} value={option.id}>
							{option.label}
						</option>
					))}
				</select>
			</div>

			<div className="flex h-5 items-center gap-1.5 text-[10px] text-muted-foreground">
				<FlaskConical className="size-3" aria-hidden="true" />
				<span className="min-w-0 flex-1 truncate">
					{checking
						? "Scanning local cache"
						: error ||
							`Showing ${matchingFilters.length} · Available ${availableCount}/${count} · Cached ${cachedCount}`}
				</span>
				{targetName ? (
					<span className="max-w-[36%] truncate" title={targetName}>
						{targetName}
					</span>
				) : null}
			</div>

			<JianyingFilterRuntimeStatus />

			{activeEffect &&
			onEffectEnabledChange &&
			onEffectIntensityChange &&
			onEffectIntensityCommit ? (
				<JianyingFilterLabControls
					effect={activeEffect}
					onEnabledChange={onEffectEnabledChange}
					onIntensityChange={onEffectIntensityChange}
					onIntensityCommit={onEffectIntensityCommit}
				/>
			) : null}

			<div className="flex min-w-0 gap-2">
				{externalSidebar
					? sidebarHost
						? createPortal(sidebar, sidebarHost)
						: null
					: sidebar}

				<div className="min-w-0 flex-1 space-y-2">
					{!checking && !error && matchingFilters.length === 0 ? (
						<div className="grid h-28 place-items-center rounded-md border border-border/50 px-4 text-center text-xs text-muted-foreground">
							{filters.length === 0
								? "No JianYing filter catalog found"
								: "No matching filters"}
						</div>
					) : null}

					<div className="grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2">
						{visibleFilters.map((filter) => (
							<JianyingFilterLabTile
								key={filter.resourceId}
								filter={filter}
								loading={loadingResourceId === filter.resourceId}
								favorite={favoriteIds.has(filter.resourceId)}
								onApply={({ filter: selectedFilter }) =>
									void applyFilter({ filter: selectedFilter })
								}
								onToggleFavorite={({ filter: selectedFilter }) =>
									toggleFavorite({
										kind: "filter",
										id: `jianying:${selectedFilter.resourceId}`,
									})
								}
							/>
						))}
					</div>

					{visibleFilters.length < matchingFilters.length ? (
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="h-8 w-full"
							onClick={() => setVisibleLimit((current) => current + 120)}
						>
							Show more
						</Button>
					) : null}
				</div>
			</div>
		</div>
	);
}
