import { usePresetName } from "@/lib/i18n/preset-name";
import { onBeautyRuntimeInstalled } from "@/lib/portrait/independent-runtime-events";
import { useEffect, useMemo, useState, type ComponentProps } from "react";
import {
	ChevronLeft,
	ChevronRight,
	Cpu,
	RefreshCw,
	Search,
} from "lucide-react";
import type { JianyingFilterCatalogCard } from "../../../../../../../../electron/jianying-filter/jianying-filter-catalog-export";
import type { JianyingFilterLab } from "./jianying-filter-lab";
import { JianyingFilterLabControls } from "./jianying-filter-lab-controls";
import { useJianyingFilterThumbnail } from "./use-jianying-filter-thumbnail";

const PAGE_SIZE = 36;
const RENDERER_LABELS = {
	"cinematic-soft-glow": "Standalone CPU - unverified",
	"skin-dual-lut": "Dual LUT - JianYing mask",
	fog: "Fog - 4 Pass",
	lut: "3D LUT",
	direct: "3DL",
	sharpen: "Sharpen - 2 Pass",
	vignette: "Texture vignette - 3 Pass",
	soften: "Soften - 2 Pass",
	"detail-chain": "Detail enhance - 3–5 Pass",
	"tiled-alpha": "LUT - alpha blend",
	spring: "Soft glow - 4 Pass",
	"edge-camera": "Edges and chromatic aberration - 7 Pass",
	"edge-glow": "Edge soft glow - 11 Pass",
	"edge-soft-light": "Edge soft glow - 12 Pass",
	"film-soft-light": "Film soft glow - 17 Pass",
	"paper-soft-light": "Paper texture soft glow - 1 Pass",
	"steam-sequence": "Animated smoke - 89 frames",
	"vinyl-grain": "Animated film grain - 6 Pass",
	"portrait-dual-lut": "Portrait zone grading - dual LUT",
	"paradise-film": "Matte film - 10 Pass",
	polarizer: "Portrait cutout - triple LUT",
	"vintage-detail": "Vintage detail enhance - 12 Pass",
	"atmospheric-blur": "Triple Gaussian soft focus - 9 Pass",
	"mask-invariant": "Equivalent dual LUT - 1 Pass",
	"mask-invariant-sharpen": "Equivalent dual LUT - 2 Pass",
};

const MASK_LABELS = {
	"qcut-v50-skin-v1": "Dual LUT - ONNX v5.0 trial",
	"qcut-coreml-skin-v1": "Dual LUT - Core ML trial",
	"qcut-onnx-skin-v1": "Dual LUT - ONNX trial",
	"jianying-local-skin-v1": RENDERER_LABELS["skin-dual-lut"],
};

function IndependentLutTile({
	card,
	disabled,
	pending,
	onApply,
}: {
	card: JianyingFilterCatalogCard;
	disabled: boolean;
	pending: boolean;
	onApply: (card: JianyingFilterCatalogCard) => void;
}) {
	const showName = usePresetName();
	const title = showName(card.title);
	const rendererLabel = card.maskProvider
		? MASK_LABELS[card.maskProvider]
		: RENDERER_LABELS[card.independentKind ?? "lut"];
	const thumbnail = useJianyingFilterThumbnail({
		resourceId: card.resourceId,
		hasThumbnail: true,
	});
	return (
		<button
			type="button"
			aria-label={`Apply ${title} Offcut ${card.independentKind === "cinematic-soft-glow" ? "CPU" : "Metal"}`}
			disabled={disabled}
			className="min-w-0 overflow-hidden rounded-md border border-border text-left hover:border-primary disabled:opacity-50"
			onClick={() => onApply(card)}
			onKeyDown={(event) => {
				if (event.key === "Escape") event.currentTarget.blur();
			}}
		>
			<div
				ref={thumbnail.containerRef}
				className="grid aspect-square place-items-center bg-muted"
			>
				{thumbnail.state === "ready" ? (
					<img
						src={thumbnail.url}
						alt={title}
						className="size-full object-cover"
					/>
				) : (
					<Cpu className="size-5" aria-hidden="true" />
				)}
			</div>
			<div className="h-12 p-2 text-xs">
				<div className="truncate" title={title}>
					{title}
				</div>
				<div className="text-[10px] text-muted-foreground">
					{pending ? "Loading…" : rendererLabel}
				</div>
			</div>
		</button>
	);
}

export function IndependentLutLibrary({
	activeEffect,
	onApplyMultiPass,
	onEffectEnabledChange,
	onEffectIntensityChange,
	onEffectIntensityCommit,
}: ComponentProps<typeof JianyingFilterLab>) {
	const [cards, setCards] = useState<JianyingFilterCatalogCard[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [attempt, setAttempt] = useState(0);
	const [query, setQuery] = useState("");
	const [category, setCategory] = useState("");
	const [page, setPage] = useState(0);
	const [pending, setPending] = useState("");
	const showName = usePresetName();
	useEffect(
		() =>
			onBeautyRuntimeInstalled({
				refresh: () => setAttempt((value) => value + 1),
			}),
		[]
	);
	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		setError("");
		const api = window.electronAPI?.qcutIndependentFilter;
		if (!api?.list) {
			setLoading(false);
			return;
		}
		api
			.list({ refresh: attempt > 0 })
			.then((result) => {
				if (!cancelled)
					setCards(
						result.cards.filter(
							(card) => card.resourceId !== "7160594413847203085"
						)
					);
			})
			.catch((cause: unknown) => {
				if (!cancelled)
					setError(cause instanceof Error ? cause.message : String(cause));
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [attempt]);
	const categories = useMemo(
		() => [...new Set(cards.flatMap((card) => card.categories))],
		[cards]
	);
	const matches = useMemo(
		() =>
			cards.filter(
				(card) =>
					(!category || card.categories.includes(category)) &&
					`${card.title} ${showName(card.title)} ${card.resourceId}`
						.toLocaleLowerCase()
						.includes(query.trim().toLocaleLowerCase())
			),
		[cards, category, query, showName]
	);
	const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
	const current = Math.min(page, pages - 1);
	const visible = matches.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);
	const active =
		(activeEffect?.name.endsWith(" · Offcut Metal") &&
			activeEffect.name !== "迷雾 · Offcut Metal") ||
		activeEffect?.name === "电影柔光 · Offcut CPU"
			? activeEffect
			: undefined;
	const apply = async (card: JianyingFilterCatalogCard) => {
		const api = window.electronAPI?.qcutIndependentFilter;
		if (!api || !card.version || pending) return;
		setPending(card.resourceId);
		setError("");
		try {
			const settings = await api.load({
				resourceId: card.resourceId,
				version: card.version,
			});
			onApplyMultiPass?.({ settings, layerName: settings.name });
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : String(cause));
		} finally {
			setPending("");
		}
	};
	return (
		<section
			className="space-y-2 border-t border-border pt-3"
			data-testid="independent-lut-library"
		>
			<div className="flex items-center justify-between text-xs">
				<span role="status">
					{loading
						? "Scanning local filters…"
						: `Local filters - ${cards.length}`}
				</span>
				<button
					type="button"
					aria-label="Refresh local LUTs"
					title="Refresh local LUTs"
					disabled={loading}
					className="grid size-7 place-items-center"
					onClick={() => setAttempt((value) => value + 1)}
					onKeyDown={(event) => {
						if (event.key === "Escape") event.currentTarget.blur();
					}}
				>
					<RefreshCw className="size-3.5" aria-hidden="true" />
				</button>
			</div>
			{active &&
				onEffectEnabledChange &&
				onEffectIntensityChange &&
				onEffectIntensityCommit && (
					<JianyingFilterLabControls
						effect={active}
						onEnabledChange={onEffectEnabledChange}
						onIntensityChange={onEffectIntensityChange}
						onIntensityCommit={onEffectIntensityCommit}
					/>
				)}
			<div className="flex items-center gap-2 rounded-md border border-border px-2">
				<Search className="size-3.5 shrink-0" aria-hidden="true" />
				<input
					type="search"
					aria-label="Search Offcut local LUTs"
					placeholder="Search filters"
					value={query}
					onChange={(event) => {
						setQuery(event.target.value);
						setPage(0);
					}}
					className="h-8 min-w-0 flex-1 bg-transparent text-xs outline-none"
				/>
			</div>
			<select
				aria-label="Offcut LUT categories"
				value={category}
				onChange={(event) => {
					setCategory(event.target.value);
					setPage(0);
				}}
				className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
			>
				<option value="">All categories</option>
				{categories.map((name) => (
					<option key={name} value={name}>
						{showName(name)}
					</option>
				))}
			</select>
			{error && (
				<p role="alert" className="break-words text-xs text-destructive">
					{showName(error)}
				</p>
			)}
			{!loading && !matches.length && (
				<p className="py-4 text-center text-xs text-muted-foreground">
					No matching filters
				</p>
			)}
			<div className="grid grid-cols-3 gap-2">
				{visible.map((card) => (
					<IndependentLutTile
						key={`${card.resourceId}/${card.version}`}
						card={card}
						disabled={Boolean(pending) || !onApplyMultiPass}
						pending={pending === card.resourceId}
						onApply={(entry) => {
							void apply(entry);
						}}
					/>
				))}
			</div>
			<div className="flex items-center justify-between text-xs">
				<button
					type="button"
					aria-label="Previous page of LUTs"
					title="Previous page"
					disabled={current === 0}
					className="grid size-8 place-items-center disabled:opacity-30"
					onClick={() => setPage(current - 1)}
					onKeyDown={(event) => {
						if (event.key === "Escape") event.currentTarget.blur();
					}}
				>
					<ChevronLeft className="size-4" aria-hidden="true" />
				</button>
				<span>
					{current + 1} / {pages} · {matches.length}
				</span>
				<button
					type="button"
					aria-label="Next page of LUTs"
					title="Next page"
					disabled={current + 1 >= pages}
					className="grid size-8 place-items-center disabled:opacity-30"
					onClick={() => setPage(current + 1)}
					onKeyDown={(event) => {
						if (event.key === "Escape") event.currentTarget.blur();
					}}
				>
					<ChevronRight className="size-4" aria-hidden="true" />
				</button>
			</div>
		</section>
	);
}
