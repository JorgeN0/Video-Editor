import { usePresetName } from "@/lib/i18n/preset-name";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	AlertTriangle,
	ArrowLeft,
	Check,
	FlaskConical,
	ImageOff,
	Layers3,
	Loader2,
	RefreshCw,
	Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type {
	JianyingTextAnimationLabSummary,
	JianyingTextAnimationReferences,
	JianyingTextAnimationSlot,
	JianyingTextStyleLabStyleSummary,
} from "@/types/electron";
import { useJianyingTextStyleLab } from "./use-jianying-text-style-lab";
import { useJianyingTextAnimationLab } from "./use-jianying-text-animation-lab";
import { JianyingTextAnimationPicker } from "./jianying-text-animation-picker";
import { updateTextStyleLabAnimationSelection } from "./text-style-lab-mapping";
import type { LabView } from "./jianying-text-style-lab-category-nav";
import { displayTitle, selectTrialStyles } from "./text-style-lab-selection";

export {
	JianyingTextStyleLabCategoryNav,
	type LabView,
} from "./jianying-text-style-lab-category-nav";

const INITIAL_STYLE_BATCH = 40;
const STYLE_BATCH_SIZE = 40;
type CoverState = "loading" | "ready" | "error" | "missing";

function compatibilityLabel({
	style,
}: {
	style: JianyingTextStyleLabStyleSummary;
}) {
	if (style.compatibility === "flat-compatible") return "Direct mapping";
	if (style.compatibility === "approximated") return "Offcut approximation";
	if (style.compatibility === "native-runtime")
		return "Local original rendering";
	return "Reference preview only";
}

function packageKindLabel({
	style,
}: {
	style: JianyingTextStyleLabStyleSummary;
}) {
	if (style.packageKind === "InfoSticker") return "Dynamic component";
	if (style.packageKind === "ScriptInfoSticker") return "Script component";
	if (style.packageKind === "AmazingFeature") return "Engine component";
	if (style.fillKind === "solid") return "Solid color";
	if (style.fillKind === "gradient") return "Gradient";
	if (style.fillKind === "texture") return "Texture";
	return "Runtime";
}

export function useStyleCover({
	style,
}: {
	style: JianyingTextStyleLabStyleSummary;
}) {
	const [state, setState] = useState<CoverState>(
		style.hasCover ? "loading" : "missing"
	);
	const [url, setUrl] = useState("");

	useEffect(() => {
		if (!style.hasCover) {
			setState("missing");
			setUrl("");
			return;
		}
		const api = window.electronAPI?.jianyingTextStyleLab;
		if (!api) {
			setState("error");
			return;
		}
		let active = true;
		let objectUrl = "";
		setState("loading");
		void api
			.cover({ styleId: style.styleId })
			.then((result) => {
				if (!active) return;
				objectUrl = URL.createObjectURL(
					new Blob([new Uint8Array(result.bytes)], { type: result.mimeType })
				);
				setUrl(objectUrl);
				setState("ready");
			})
			.catch(() => {
				if (active) setState("error");
			});
		return () => {
			active = false;
			if (objectUrl) URL.revokeObjectURL(objectUrl);
		};
	}, [style.hasCover, style.styleId]);

	return { state, url };
}

function TextStyleLabCard({
	style,
	selected,
	onApply,
}: {
	style: JianyingTextStyleLabStyleSummary;
	selected: boolean;
	onApply: ({ style }: { style: JianyingTextStyleLabStyleSummary }) => void;
}) {
	const cover = useStyleCover({ style });
	const canApply = Boolean(style.approximation || style.runtimeReference);
	const showName = usePresetName();
	const title = showName(displayTitle({ style }));

	return (
		<button
			type="button"
			aria-label={
				canApply ? `Apply styled text ${title}` : `${title} is preview only`
			}
			aria-pressed={selected}
			className={cn(
				"group relative aspect-square min-w-0 overflow-hidden rounded-md border bg-[#303030] p-0 text-left transition-colors",
				selected
					? "border-cyan-400 bg-cyan-400/10"
					: "border-transparent hover:border-white/25 hover:bg-[#383838]",
				!canApply && "cursor-not-allowed opacity-65"
			)}
			disabled={!canApply}
			data-layout="compact"
			data-testid="jianying-text-style-lab-card"
			title={`${title} · ${compatibilityLabel({ style })}`}
			onClick={() => onApply({ style })}
			onKeyDown={(event) => {
				if (event.key === "Escape") event.currentTarget.blur();
			}}
		>
			<div className="relative h-full w-full overflow-hidden bg-[#262626]">
				{cover.state === "ready" ? (
					<img
						alt=""
						className="h-full w-full object-contain"
						draggable={false}
						src={cover.url}
					/>
				) : null}
				{cover.state === "loading" ? (
					<div className="flex h-full items-center justify-center">
						<Loader2 className="size-5 animate-spin text-muted-foreground" />
					</div>
				) : null}
				{cover.state === "error" || cover.state === "missing" ? (
					<div className="flex h-full items-center justify-center">
						<ImageOff className="size-5 text-muted-foreground" />
					</div>
				) : null}
				<div className="absolute left-1 top-1 flex items-center gap-1">
					<span
						className={cn(
							"flex size-4 items-center justify-center rounded-full bg-black/75 shadow-sm",
							style.compatibility === "flat-compatible"
								? "text-emerald-300"
								: style.compatibility === "approximated"
									? "text-amber-300"
									: style.compatibility === "native-runtime"
										? "text-cyan-300"
										: "text-muted-foreground"
						)}
						title={compatibilityLabel({ style })}
					>
						{style.compatibility === "flat-compatible" ? (
							<Check className="size-3" />
						) : style.compatibility === "approximated" ? (
							<AlertTriangle className="size-3" />
						) : (
							<Layers3 className="size-3" />
						)}
					</span>
				</div>
				{selected ? (
					<span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-cyan-400 text-black shadow-sm">
						<Check className="size-3" />
					</span>
				) : null}
			</div>
		</button>
	);
}

export function JianyingTextStyleLabPanel({
	onApply,
	onClose,
	view,
	lab,
}: {
	onApply: ({
		animations,
		style,
	}: {
		animations?: JianyingTextAnimationReferences;
		style: JianyingTextStyleLabStyleSummary;
	}) => void;
	/** Returns to the template list; the panel owns no open state of its own. */
	onClose: () => void;
	/** Category selection lives in the panel's own nav rail, one level up. */
	view: LabView;
	lab: ReturnType<typeof useJianyingTextStyleLab>;
}) {
	const [query, setQuery] = useState("");
	const showName = usePresetName();
	const [selectedStyleId, setSelectedStyleId] = useState("");
	const [selectedAnimations, setSelectedAnimations] =
		useState<JianyingTextAnimationReferences>({});
	const [visibleCount, setVisibleCount] = useState(INITIAL_STYLE_BATCH);
	const loadMoreRef = useRef<HTMLDivElement>(null);
	const { checking, result, error, refresh } = lab;
	const animationLab = useJianyingTextAnimationLab({ enabled: true });
	const trialStyles = useMemo(
		() => selectTrialStyles({ styles: result.styles }),
		[result.styles]
	);
	const filteredStyles = useMemo(() => {
		const normalizedQuery = query.trim().toLocaleLowerCase();
		const source = (() => {
			if (normalizedQuery || view === "all") return result.styles;
			if (view === "trial") return trialStyles;
			return result.styles.filter(({ categoryIds }) =>
				categoryIds.includes(view)
			);
		})();
		if (!normalizedQuery) return source;
		return source.filter((style) =>
			[
				displayTitle({ style }),
				showName(displayTitle({ style })),
				style.resourceId,
				packageKindLabel({ style }),
				compatibilityLabel({ style }),
				...style.categoryIds,
			]
				.join(" ")
				.toLocaleLowerCase()
				.includes(normalizedQuery)
		);
	}, [query, result.styles, showName, trialStyles, view]);
	const visibleStyles = useMemo(
		() =>
			view === "trial" ? filteredStyles : filteredStyles.slice(0, visibleCount),
		[filteredStyles, view, visibleCount]
	);
	const hasMore = visibleStyles.length < filteredStyles.length;
	const loadMore = useCallback(() => {
		setVisibleCount((current) =>
			Math.min(current + STYLE_BATCH_SIZE, filteredStyles.length)
		);
	}, [filteredStyles.length]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: each data/filter change starts at the first page
	useEffect(() => {
		setVisibleCount(INITIAL_STYLE_BATCH);
	}, [query, result.styles, view]);
	useEffect(() => {
		const target = loadMoreRef.current;
		if (!hasMore || !target || typeof IntersectionObserver === "undefined") {
			return;
		}
		const observer = new IntersectionObserver((entries) => {
			if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
			loadMore();
		});
		observer.observe(target);
		return () => observer.disconnect();
	}, [hasMore, loadMore]);
	const activeCategory =
		view === "trial" || view === "all"
			? undefined
			: result.categories.find(({ id }) => id === view);
	const selectedStyle = result.styles.find(
		({ styleId }) => styleId === selectedStyleId
	);
	const animationPickerVisible = Boolean(
		selectedStyle?.runtimeReference && selectedStyle.packageKind === "TextStyle"
	);

	const applyStyle = ({
		style,
	}: {
		style: JianyingTextStyleLabStyleSummary;
	}) => {
		if (!(style.approximation || style.runtimeReference)) return;
		if (style.styleId !== selectedStyleId) {
			// Seed from the style's bundled slots so a later single-slot pick
			// doesn't wipe them: buildTextStyleLabUpdates gives a supplied
			// animations object full priority over runtimeReference.animations.
			setSelectedAnimations(style.runtimeReference?.animations ?? {});
		}
		setSelectedStyleId(style.styleId);
		onApply({ style });
	};
	const applyAnimation = ({
		animation,
		slot,
	}: {
		animation?: JianyingTextAnimationLabSummary;
		slot: JianyingTextAnimationSlot;
	}) => {
		if (!selectedStyle?.runtimeReference) return;
		const nextAnimations = updateTextStyleLabAnimationSelection({
			animation,
			animations: selectedAnimations,
			slot,
		});
		setSelectedAnimations(nextAnimations);
		onApply({ animations: nextAnimations, style: selectedStyle });
	};

	return (
		<div
			className="flex h-full min-h-0 flex-col gap-2"
			data-testid="jianying-text-style-lab-panel"
		>
			<div className="flex h-7 shrink-0 items-center gap-1.5">
				<Button
					type="button"
					variant="text"
					size="icon"
					className="size-6"
					aria-label="Back to text templates"
					onClick={onClose}
					onKeyDown={(event) => {
						if (event.key === "Enter" || event.key === " ") {
							onClose();
						}
					}}
				>
					<ArrowLeft className="size-3.5">
						<title>Back to text templates</title>
					</ArrowLeft>
				</Button>
				<FlaskConical className="size-3.5 shrink-0 text-cyan-300" />
				<h2 className="truncate font-medium text-foreground text-sm">
					Styled Text Lab
				</h2>
			</div>
			<div className="flex items-center gap-2">
				<label className="relative min-w-0 flex-1">
					<Search className="-translate-y-1/2 pointer-events-none absolute left-2.5 top-1/2 size-3.5 text-muted-foreground" />
					<Input
						aria-label="Search Styled Text Lab"
						className="h-8 bg-black/20 pl-8 text-xs"
						placeholder="Search styled text name/structure"
						value={query}
						onChange={(event) => setQuery(event.target.value)}
					/>
				</label>
				<Button
					type="button"
					variant="text"
					size="icon"
					className="size-8"
					aria-label="Sync Offcut private styled text backup"
					disabled={checking}
					onClick={() => void refresh({ force: true })}
					onKeyDown={(event) => {
						if (event.key === "Enter" || event.key === " ") {
							void refresh({ force: true });
						}
					}}
				>
					<RefreshCw className={cn("size-3.5", checking && "animate-spin")} />
				</Button>
			</div>
			<div className="flex min-h-0 flex-1 gap-2">
				<section className="flex min-h-0 min-w-0 flex-1 flex-col">
					<div className="flex h-7 items-center justify-between gap-2 border-white/10 border-b pb-2">
						<span className="text-xs font-medium text-foreground">
							{showName(
								activeCategory?.label ??
									(view === "trial" ? "Five previews" : "All styled text")
							)}
						</span>
						<span className="text-[10px] text-muted-foreground">
							{filteredStyles.length} styles
						</span>
					</div>
					{error ? (
						<div className="flex h-56 items-center justify-center text-xs text-amber-300">
							<AlertTriangle className="mr-2 size-4" />
							{showName(error)}
						</div>
					) : null}
					{!error && checking && result.count === 0 ? (
						<div className="flex h-56 items-center justify-center text-xs text-muted-foreground">
							<Loader2 className="mr-2 size-4 animate-spin" />
							Reading Offcut private styled text backup
						</div>
					) : null}
					{!error && (!checking || result.count > 0) ? (
						<div
							data-testid="jianying-text-style-lab-grid"
							className={cn(
								"mt-2 grid auto-rows-max content-start grid-cols-[repeat(auto-fill,minmax(82px,1fr))] gap-2 overflow-y-auto pr-1",
								animationPickerVisible ? "max-h-[16rem]" : "flex-1"
							)}
						>
							{visibleStyles.map((style) => (
								<TextStyleLabCard
									key={style.styleId}
									style={style}
									selected={selectedStyleId === style.styleId}
									onApply={applyStyle}
								/>
							))}
							{hasMore ? (
								<div
									ref={loadMoreRef}
									className="col-span-full flex h-10 items-center justify-center"
								>
									<Button
										type="button"
										variant="text"
										size="sm"
										onClick={loadMore}
										onKeyDown={(event) => {
											if (event.key === "Enter" || event.key === " ") {
												event.preventDefault();
												loadMore();
											}
										}}
									>
										Load more
									</Button>
								</div>
							) : null}
						</div>
					) : null}
					{animationPickerVisible ? (
						<JianyingTextAnimationPicker
							animations={animationLab.result.animations}
							catalogCount={animationLab.result.catalogCount}
							checking={animationLab.checking}
							error={animationLab.error}
							invalidPackageCount={animationLab.result.invalidPackageCount}
							selected={selectedAnimations}
							onChange={applyAnimation}
							onRefresh={() => void animationLab.refresh({ force: true })}
						/>
					) : null}
				</section>
			</div>
		</div>
	);
}
