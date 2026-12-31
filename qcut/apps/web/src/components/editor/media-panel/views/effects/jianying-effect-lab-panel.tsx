import { usePresetName } from "@/lib/i18n/preset-name";
import { IndependentEffectCover } from "./independent-effect-cover";
import {
	ChevronRight,
	FlaskConical,
	Gem,
	Loader2,
	Lock,
	RefreshCw,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { EffectPreset } from "@/types/effects";
import type {
	JianyingEffectDefinition,
	JianyingEffectPanel,
	JianyingEffectRuntimeStatus,
} from "@/types/electron";
import type { useJianyingEffectRuntime } from "./use-jianying-effect-runtime";

type DownloadState = "downloading" | "failed";

const COVER_CONCURRENCY = 6;

const PANEL_LABELS: Record<JianyingEffectPanel, string> = {
	effects2: "Video effects",
	"face-prop": "Body effects",
};

function labPreset({
	definition,
	independent = false,
}: {
	definition: JianyingEffectDefinition;
	independent?: boolean;
}): EffectPreset {
	return {
		id: definition.id,
		name: definition.name,
		description: independent
			? `${definition.name} · Rendered by Offcut`
			: `${definition.name} is rendered by the local JianYing runtime. Offcut does not bundle or upload JianYing effect files.`,
		category: "basic",
		icon: independent ? "QC" : "JY",
		parameters: {},
		engine: independent ? "qcut-independent" : "jianying-local",
		packageHash: definition.packageHash,
		adjustParameters: definition.adjustParameters,
	};
}

function EffectCoverTile({
	independent,
	definition,
	coverDataUrl,
	downloadState,
}: {
	definition: JianyingEffectDefinition;
	independent: boolean;
	coverDataUrl: string | undefined;
	downloadState: DownloadState | undefined;
}) {
	const showName = usePresetName();
	return (
		<div className="relative aspect-video w-full overflow-hidden bg-foreground/5">
			{independent ? (
				<IndependentEffectCover
					key={definition.packageHash}
					definition={definition}
				/>
			) : coverDataUrl ? (
				<img
					src={coverDataUrl}
					alt={showName(definition.name)}
					className="h-full w-full object-cover"
					draggable={false}
				/>
			) : (
				<div className="flex h-full w-full items-center justify-center text-muted-foreground">
					{/* "" records a failed fetch; undefined means still loading. */}
					{definition.coverUrl && coverDataUrl === undefined ? (
						<Loader2 className="size-4 animate-spin" />
					) : (
						<FlaskConical className="size-4" />
					)}
				</div>
			)}
			{definition.access === "vip" && (
				<Gem
					aria-label="VIP effects"
					className="absolute top-1 left-1 size-3 text-sky-400 drop-shadow"
				/>
			)}
			{!definition.supported && (
				<div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-black/55 text-white/85">
					<Lock className="size-3.5" />
					<span className="text-[9px]">
						{independent ? "Missing local media" : "Needs JianYing algorithm"}
					</span>
				</div>
			)}
			{definition.supported && downloadState === "downloading" && (
				<div className="absolute inset-0 flex items-center justify-center bg-black/40">
					<Loader2 className="size-4 animate-spin text-white" />
				</div>
			)}
			{downloadState === "failed" && (
				<span className="absolute inset-x-0 bottom-0 bg-red-600/80 py-0.5 text-center text-[9px] text-white">
					Caching failed. Click to retry
				</span>
			)}
		</div>
	);
}

/**
 * Category selection for the lab. Category ids repeat across panels, so the
 * selection keeps both halves of the identity — resolving by id alone can
 * land on another panel's category of the same id.
 */
export interface JianyingEffectLabCategorySelection {
	id: string;
	panel: string;
}

/**
 * The lab's category rail. It renders nested under the 特效实验室 entry in
 * the effects view's own left rail rather than inside the lab, so the lab
 * expands the way 画面特效 does — the panel keeps only the tile grid.
 * Both panels together list 40 categories, so each group folds away.
 */
export function JianyingEffectLabCategoryNav({
	categories,
	effects,
	selectedCategory,
	collapsedPanels,
	onSelectCategory,
	onTogglePanel,
}: {
	categories: JianyingEffectRuntimeStatus["categories"];
	effects: JianyingEffectRuntimeStatus["effects"];
	selectedCategory: JianyingEffectLabCategorySelection | null;
	collapsedPanels: JianyingEffectPanel[];
	onSelectCategory: (selection: JianyingEffectLabCategorySelection) => void;
	onTogglePanel: (panel: JianyingEffectPanel) => void;
}) {
	const showName = usePresetName();
	const activeCategory =
		categories.find(
			(category) =>
				category.id === selectedCategory?.id &&
				category.panel === selectedCategory?.panel
		) ?? categories[0];
	return (
		<div data-testid="effect-lab-category-rail">
			{(Object.keys(PANEL_LABELS) as JianyingEffectPanel[]).map((panel) => {
				const named = new Set(
					categories
						.filter(
							(category) =>
								category.panel === panel && !category.id.endsWith("-other")
						)
						.flatMap((category) => category.categoryIds)
				);
				const panelCategories = categories.filter((category) => {
					if (category.panel !== panel) return false;
					// A catch-all with nothing left over would be an empty tab.
					if (!category.id.endsWith("-other")) return true;
					return effects.some(
						(effect) =>
							effect.panel === panel &&
							!effect.categoryIds.some((id) => named.has(id))
					);
				});
				if (panelCategories.length === 0) return null;
				const isCollapsed = collapsedPanels.includes(panel);
				return (
					<div key={panel} className="mb-2">
						<button
							type="button"
							data-testid={`effect-lab-panel-${panel}`}
							aria-expanded={!isCollapsed}
							className="flex w-full items-center gap-1 px-1.5 py-1 text-left font-medium text-[10px] text-muted-foreground transition-colors hover:text-foreground"
							onClick={() => onTogglePanel(panel)}
						>
							<ChevronRight
								aria-hidden="true"
								className={cn(
									"size-3 shrink-0 transition-transform",
									!isCollapsed && "rotate-90"
								)}
							/>
							<span className="truncate">{PANEL_LABELS[panel]}</span>
							<span className="ml-auto tabular-nums opacity-60">
								{panelCategories.length}
							</span>
						</button>
						{!isCollapsed &&
							panelCategories.map((category) => {
								const isActive =
									activeCategory?.id === category.id &&
									activeCategory.panel === category.panel;
								return (
									<button
										key={`${panel}-${category.id}`}
										type="button"
										data-testid={`effect-lab-category-${category.id}`}
										className={cn(
											"block w-full truncate rounded px-1.5 py-1 pl-5 text-left text-[11px] transition-colors",
											isActive
												? "font-medium text-primary"
												: "text-foreground/75 hover:text-foreground"
										)}
										onClick={() =>
											onSelectCategory({
												id: category.id,
												panel: category.panel,
											})
										}
									>
										{showName(category.name)}
									</button>
								);
							})}
					</div>
				);
			})}
		</div>
	);
}

function EffectLabGrid({
	onApply,
	searchQuery = "",
	runtime,
	selectedCategory,
}: {
	onApply: (preset: EffectPreset) => void;
	searchQuery?: string;
	/** Owned by the effects view, which also feeds the category rail. */
	runtime: ReturnType<typeof useJianyingEffectRuntime>;
	/** Category selection lives in the effects view's own rail, one level up. */
	selectedCategory: JianyingEffectLabCategorySelection | null;
}) {
	const { checking, status, error, refresh, backend } = runtime;
	const independent = backend === "independent";
	const [downloads, setDownloads] = useState<Record<string, DownloadState>>({});
	// "" marks a cover that failed so the pump advances instead of retrying
	// forever; anything else is a data URL from the main-process cache.
	const [covers, setCovers] = useState<Record<string, string>>({});
	const coversInFlight = useRef(new Set<string>());

	const showName = usePresetName();
	const effects = status?.effects ?? [];
	const categories = status?.categories ?? [];

	const query = searchQuery.trim().replace(/\s+/g, " ").toLowerCase();
	const activeCategory =
		categories.find(
			(category) =>
				category.id === selectedCategory?.id &&
				category.panel === selectedCategory?.panel
		) ?? categories[0];
	// The catch-all tab is a complement, not a list: it holds exactly what no
	// named tab in its panel can show, so nothing is unreachable and nothing
	// is duplicated into it.
	const isCatchAll = activeCategory?.id.endsWith("-other") ?? false;
	const namedCategoryIds = new Set(
		categories
			.filter(
				(category) =>
					category.panel === activeCategory?.panel &&
					!category.id.endsWith("-other")
			)
			.flatMap((category) => category.categoryIds)
	);
	// A search covers everything, like Jianying's 搜索全部特效 box.
	const visibleEffects = query
		? effects.filter((effect) =>
				`${effect.name}\n${showName(effect.name)}`
					.replace(/\s+/g, " ")
					.toLowerCase()
					.includes(query)
			)
		: activeCategory
			? effects.filter((effect) => {
					if (effect.panel !== activeCategory.panel) return false;
					if (isCatchAll) {
						return !effect.categoryIds.some((id) => namedCategoryIds.has(id));
					}
					return effect.categoryIds.some((id) =>
						activeCategory.categoryIds.includes(id)
					);
				})
			: effects;

	// Covers stream in through the main process at a small concurrency; the
	// disk cache makes revisits instant.
	useEffect(() => {
		const api = window.electronAPI?.jianyingEffects;
		if (independent || !api?.cover) return;
		const pending = visibleEffects.filter(
			(effect) =>
				Boolean(effect.coverUrl) &&
				covers[effect.effectId] === undefined &&
				!coversInFlight.current.has(effect.effectId)
		);
		const capacity = COVER_CONCURRENCY - coversInFlight.current.size;
		if (pending.length === 0 || capacity <= 0) return;

		// No per-run cancellation: the effect re-runs on every cover update,
		// and cancelling the rest of the batch then would discard results that
		// nothing re-requests (deleting from the in-flight ref does not
		// re-trigger the effect). Results are keyed by effectId, so a late
		// write is idempotent even after the deps change.
		const batch = pending.slice(0, capacity);
		for (const effect of batch) {
			coversInFlight.current.add(effect.effectId);
		}
		void Promise.all(
			batch.map(async (effect) => {
				try {
					const result = await api.cover({ effectId: effect.effectId });
					setCovers((current) => ({
						...current,
						[effect.effectId]: result.dataUrl,
					}));
				} catch {
					setCovers((current) => ({ ...current, [effect.effectId]: "" }));
				} finally {
					coversInFlight.current.delete(effect.effectId);
				}
			})
		);
	}, [visibleEffects, covers, independent]);

	const handleDownload = useCallback(
		async ({ definition }: { definition: JianyingEffectDefinition }) => {
			const api = window.electronAPI?.jianyingEffects;
			if (!api?.download) {
				if (definition.installed) onApply(labPreset({ definition }));
				return;
			}
			setDownloads((current) => ({
				...current,
				[definition.effectId]: "downloading",
			}));
			try {
				const cached = await api.download({ effectId: definition.effectId });
				if (cached.packageHash !== definition.packageHash) {
					throw new Error(
						"The effect package version has changed. Please select it again."
					);
				}
				const refreshedStatus = await refresh();
				const refreshedDefinition = refreshedStatus?.effects.find(
					(effect) => effect.effectId === definition.effectId
				);
				if (!refreshedStatus) return;
				if (
					!refreshedDefinition ||
					refreshedDefinition.packageHash !== definition.packageHash
				)
					throw new Error(
						"The effect package version has changed. Please select it again."
					);
				if (!refreshedDefinition.supported) {
					throw new Error(
						refreshedDefinition.unsupportedReason ??
							"This effect has not passed local verification yet."
					);
				}
				onApply(
					labPreset({
						definition: {
							...refreshedDefinition,
							installed: true,
							packagePath: cached.packagePath,
						},
					})
				);
			} catch (cause) {
				setDownloads((current) => ({
					...current,
					[definition.effectId]: "failed",
				}));
				toast.error(
					cause instanceof Error
						? showName(cause.message)
						: "Could not cache the effect package."
				);
			} finally {
				setDownloads((current) => {
					if (current[definition.effectId] !== "downloading") return current;
					const { [definition.effectId]: _finished, ...remaining } = current;
					return remaining;
				});
			}
		},
		[onApply, refresh, showName]
	);

	const handleTileClick = useCallback(
		({ definition }: { definition: JianyingEffectDefinition }) => {
			if (independent) {
				if (definition.installed && definition.supported)
					onApply(labPreset({ definition, independent }));
				return;
			}
			if (downloads[definition.effectId] === "downloading") return;
			void handleDownload({ definition });
		},
		[downloads, handleDownload, independent, onApply]
	);

	if (checking) {
		return (
			<div className="flex h-full items-center justify-center gap-2 text-muted-foreground text-xs">
				<Loader2 className="size-4 animate-spin" />
				{independent
					? "Checking standalone effects…"
					: "Detecting the local JianYing runtime…"}
			</div>
		);
	}

	if (error || !status || status.state !== "ready") {
		return (
			<div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
				<FlaskConical className="size-6 text-muted-foreground" />
				<p className="text-muted-foreground text-xs">
					{showName(
						error ||
							status?.message ||
							"Local JianYing effects are unavailable."
					)}
				</p>
				<Button size="sm" variant="outline" onClick={() => void refresh()}>
					<RefreshCw className="mr-1.5 size-3" />
					Check again
				</Button>
			</div>
		);
	}

	const installedCount = visibleEffects.filter(
		(effect) => effect.supported && effect.installed
	).length;

	return (
		<div className="flex h-full min-h-0" data-testid="effect-lab-panel">
			<div className="flex min-h-0 flex-1 flex-col">
				<div className="flex items-center justify-between px-3 py-2 text-[11px] text-muted-foreground">
					<span>
						{query ? "Search results" : showName(activeCategory?.name ?? "All")}{" "}
						· {installedCount} installed
					</span>
					<Button
						size="sm"
						variant="text"
						aria-label={
							independent
								? "Recheck standalone effects"
								: "Recheck local JianYing effects"
						}
						onClick={() => void refresh()}
					>
						<RefreshCw aria-hidden="true" className="size-3" />
					</Button>
				</div>
				<div className="grid min-h-0 flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2 overflow-y-auto p-3 pt-0">
					{visibleEffects.map((definition) => (
						<button
							key={definition.id}
							type="button"
							disabled={!definition.supported}
							title={showName(definition.unsupportedReason ?? definition.name)}
							data-testid={`effect-lab-card-${definition.id}`}
							className={cn(
								"group flex flex-col overflow-hidden rounded border border-border/60 text-left transition-colors",
								definition.supported
									? "hover:border-primary/60"
									: "cursor-not-allowed opacity-60"
							)}
							onClick={() => handleTileClick({ definition })}
						>
							<EffectCoverTile
								independent={independent}
								definition={definition}
								coverDataUrl={
									independent ? undefined : covers[definition.effectId]
								}
								downloadState={downloads[definition.effectId]}
							/>
							<span className="truncate px-1.5 py-1 text-[10px]">
								{showName(definition.name)}
							</span>
						</button>
					))}
				</div>
			</div>
		</div>
	);
}

export function JianyingEffectLabPanel(
	props: Parameters<typeof EffectLabGrid>[0]
) {
	const { backend, selectBackend } = props.runtime;
	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<div
				role="group"
				aria-label="Effect engine"
				className="mx-3 mt-2 grid grid-cols-2 gap-1 rounded-md bg-muted p-1"
			>
				{(["native", "independent"] as const).map((engine) => (
					<button
						key={engine}
						type="button"
						aria-pressed={backend === engine}
						data-testid={`effect-lab-engine-${engine}`}
						className={cn(
							"rounded px-1.5 py-1 text-xs text-muted-foreground",
							backend === engine &&
								"bg-background font-medium text-foreground shadow-sm"
						)}
						onClick={() => selectBackend({ backend: engine })}
					>
						{engine === "independent" ? "Offcut standalone" : "JianYing native"}
					</button>
				))}
			</div>
			<div className="min-h-0 flex-1">
				<EffectLabGrid key={backend} {...props} />
			</div>
		</div>
	);
}
