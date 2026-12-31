import { usePresetName } from "@/lib/i18n/preset-name";
import { useEffect, useMemo, useRef, useState } from "react";
import {
	createCoverText,
	type CoverTextLayerV1,
} from "@qcut/editor-core/cover";
import {
	BUILT_IN_TEXT_PRESETS,
	type TextStylePreset,
} from "@/lib/text/text-presets";
import {
	coverLabPreset,
	coverTextPresetChanges,
	coverWordArtChanges,
} from "@/lib/cover/cover-text-presets";
import { paintCoverText } from "@/lib/cover/cover-text-renderer";
import { useTranslation } from "@/lib/i18n";
import { useJianyingTextStyleLab } from "../media-panel/views/text-style-lab/use-jianying-text-style-lab";
import { activateCoverControl } from "./cover-tool";
import "./cover-text-style.css";
import { CoverWordArtCard } from "./cover-word-art-card";

const PRESET_ZH: Record<string, string> = {
	"clean-white": "Pure white",
	subtitle: "Captions",
	"yellow-pop": "Bold yellow",
	"soft-shadow": "Soft shadow",
	highlight: "Highlighter",
	"red-label": "Red label",
	"cyan-neon": "Cyan neon",
	"pink-neon": "Pink neon",
	"blue-outline": "Blue outline",
	editorial: "Magazine",
	"rounded-label": "Rounded label",
	"dark-bubble": "Dark bubble",
	"yellow-callout": "Yellow callout",
};

function StyleCard({
	preset,
	label,
	disabled,
	onApply,
}: {
	preset: TextStylePreset;
	label: string;
	disabled: boolean;
	onApply: () => void;
}) {
	const ref = useRef<HTMLCanvasElement>(null);
	const { locale } = useTranslation();
	const [failed, setFailed] = useState(false);
	useEffect(() => {
		const canvas = ref.current;
		const ctx = canvas?.getContext("2d");
		if (!ctx || !canvas) return;
		let cancelled = false;
		setFailed(false);
		const paint = () => {
			if (cancelled) return;
			ctx.clearRect(0, 0, canvas.width, canvas.height);
			ctx.fillStyle = "#292929";
			ctx.fillRect(0, 0, canvas.width, canvas.height);
			try {
				const dimensions = {
					width: 720,
					height: 240,
					backgroundColor: "#292929",
				};
				const layer = {
					...createCoverText({
						canvas: dimensions,
						content: locale === "zh" ? "Cover text" : "Cover",
						id: "sample",
					}),
					fontSize: 96,
					width: 0.96,
					height: 0.96,
				};
				paintCoverText({
					ctx,
					canvas: dimensions,
					layer: {
						...layer,
						...coverTextPresetChanges({ layer, canvas: dimensions, preset }),
					},
				});
			} catch {
				setFailed(true);
			}
		};
		paint();
		void document.fonts?.ready.then(paint);
		return () => {
			cancelled = true;
		};
	}, [preset, locale]);
	return (
		<button
			type="button"
			className="cover-style-card"
			title={label}
			aria-label={label}
			disabled={disabled || failed}
			onClick={onApply}
			onKeyDown={(event) => activateCoverControl({ event })}
			data-testid={`cover-preset-${preset.id}`}
		>
			<canvas ref={ref} width={720} height={240} />
			<span>{label}</span>
			{failed && (
				<span>
					{locale === "zh" ? "Style unavailable" : "Style unavailable"}
				</span>
			)}
		</button>
	);
}

export function CoverTextStyleLibrary({
	layer,
	canvas,
	disabled,
	onChange,
	onError,
}: {
	layer?: CoverTextLayerV1;
	canvas?: { width: number; height: number };
	disabled: boolean;
	onChange: (changes: Partial<CoverTextLayerV1>) => void;
	onError: (message: string) => void;
}) {
	const { locale } = useTranslation();
	const zh = locale === "zh";
	const showName = usePresetName();
	const [source, setSource] = useState("presets");
	const [query, setQuery] = useState("");
	const [category, setCategory] = useState("all");
	const [limit, setLimit] = useState(24);
	const lab = useJianyingTextStyleLab({ enabled: source === "lab" });
	const labPresets = useMemo(
		() =>
			lab.result.styles.flatMap((style) => {
				const preset = coverLabPreset({ style });
				return preset || style.runtimeReference
					? [
							{
								preset: preset ?? {
									id: style.styleId,
									name: style.title ?? style.resourceId,
									updates: {},
								},
								style,
								categoryIds: style.categoryIds,
								approximate: style.compatibility !== "flat-compatible",
							},
						]
					: [];
			}),
		[lab.result.styles]
	);
	const candidates =
		source === "lab"
			? labPresets
			: BUILT_IN_TEXT_PRESETS.map((preset) => ({
					preset,
					style: undefined,
					categoryIds: [] as string[],
					approximate: false,
				}));
	const entries = candidates
		.map((entry) => ({
			...entry,
			label:
				source === "lab"
					? `${entry.style?.runtimeReference ? (zh ? "Local original rendering" : "Native runtime") : entry.approximate ? (zh ? "Approximate style" : "Approximate") : zh ? "Compatible style" : "Compatible"} · ${showName(entry.preset.name)}`
					: zh
						? (PRESET_ZH[entry.preset.id] ?? entry.preset.name)
						: entry.preset.name,
		}))
		.filter(
			(entry) =>
				(source !== "lab" ||
					category === "all" ||
					entry.categoryIds.some((id) => id === category)) &&
				`${entry.label} ${entry.preset.name} ${entry.style?.resourceId ?? ""}`
					.toLowerCase()
					.includes(query.trim().toLowerCase())
		);
	return (
		<section
			className="cover-style-library"
			aria-label={zh ? "Text style" : "Text styles"}
		>
			<div
				className="cover-tabs"
				role="group"
				aria-label={zh ? "Style source" : "Style source"}
			>
				{["presets", "lab"].map((id) => (
					<button
						type="button"
						key={id}
						aria-pressed={source === id}
						onClick={() => {
							setSource(id);
							setLimit(24);
							setQuery("");
						}}
						onKeyDown={(event) => activateCoverControl({ event })}
					>
						{id === "presets"
							? zh
								? "Text presets"
								: "Presets"
							: zh
								? "Styled Text Lab"
								: "Word-art lab"}
					</button>
				))}
			</div>
			<input
				type="search"
				aria-label={zh ? "Search text styles" : "Search text styles"}
				placeholder={zh ? "Search" : "Search"}
				value={query}
				onChange={(event) => {
					setQuery(event.target.value);
					setLimit(24);
				}}
			/>
			{source === "lab" && (
				<>
					<select
						aria-label={zh ? "Styled text category" : "Word-art category"}
						value={category}
						onChange={(event) => {
							setCategory(event.target.value);
							setLimit(24);
						}}
					>
						<option value="all">{zh ? "All" : "All"}</option>
						{lab.result.categories.map((item) => (
							<option key={item.id} value={item.id}>
								{item.label}
							</option>
						))}
					</select>
					<div className="cover-style-status" role="status">
						{lab.checking
							? zh
								? "Loading Styled Text Lab…"
								: "Loading word-art lab…"
							: lab.error ||
								`${labPresets.length} / ${lab.result.count} ${zh ? "Applicable styled text" : "applicable styles"}`}
					</div>
				</>
			)}
			{!layer && (
				<div className="cover-style-status">
					{zh ? "No text selected" : "No text selected"}
				</div>
			)}
			<div className="cover-style-grid">
				{entries.slice(0, limit).map(({ preset, label, style }) =>
					style ? (
						<CoverWordArtCard
							key={style.styleId}
							style={style}
							zh={zh}
							disabled={disabled || !layer || !canvas}
							selected={
								layer?.jianyingTextStyle?.resourceId === style.resourceId &&
								layer?.jianyingTextStyle?.packageHash ===
									style.runtimeReference?.packageHash
							}
							onApply={() => {
								if (!layer || !canvas) return;
								try {
									onChange(coverWordArtChanges({ layer, canvas, style }));
								} catch (reason) {
									onError(
										reason instanceof Error ? reason.message : String(reason)
									);
								}
							}}
						/>
					) : (
						<StyleCard
							key={preset.id}
							preset={preset}
							label={label}
							disabled={disabled || !layer || !canvas}
							onApply={() => {
								if (!layer || !canvas) return;
								try {
									onChange(coverTextPresetChanges({ layer, canvas, preset }));
								} catch (reason) {
									onError(
										reason instanceof Error ? reason.message : String(reason)
									);
								}
							}}
						/>
					)
				)}
			</div>
			{!entries.length && !lab.checking && !lab.error && (
				<div className="cover-style-status">
					{zh ? "No matching styles" : "No matching styles"}
				</div>
			)}
			{entries.length > limit && (
				<button
					type="button"
					className="cover-command"
					onClick={() => setLimit((value) => value + 24)}
					onKeyDown={(event) => activateCoverControl({ event })}
				>
					{zh ? "Load more" : "Load more"}
				</button>
			)}
		</section>
	);
}
