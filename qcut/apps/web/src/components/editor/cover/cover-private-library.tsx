import { usePresetName } from "@/lib/i18n/preset-name";
import { useEffect, useState } from "react";
import { Ban, Check, AlertTriangle, RefreshCw, Type } from "lucide-react";
import {
	JIANYING_COVER_CATEGORIES,
	type CoverLibraryResult,
} from "../../../../../../electron/jianying-cover/jianying-cover-contract";
import { loadPrivateCoverLibrary } from "@/lib/cover/private-cover-library";
import { useTranslation } from "@/lib/i18n";
import { activateCoverControl } from "./cover-tool";

function dependencySourceLabel({
	source,
	reference,
	zh,
}: {
	source: string;
	reference: string;
	zh: boolean;
}) {
	if (source === "filter-lab") return zh ? "Filter Lab" : "Filter Lab";
	if (source === "application-builtin")
		return zh ? "Apply built-in resources" : "Application builtin";
	if (reference.startsWith("textEffect/"))
		return zh ? "Styled Text Lab" : "Word Art Lab";
	return zh ? "Font Lab" : "Font Lab";
}

export function CoverPrivateLibrary({
	onClear,
	disabled,
	onApply,
	importing = false,
}: {
	onClear: () => void;
	disabled: boolean;
	onApply?: (packageHash: string) => void;
	importing?: boolean;
}) {
	const { locale } = useTranslation();
	const zh = locale === "zh";
	const showName = usePresetName();
	const [category, setCategory] = useState("default");
	const [catalog, setCatalog] = useState<CoverLibraryResult | null>(null);
	const [error, setError] = useState(false);
	const [revision, setRevision] = useState(0);
	const [selected, setSelected] = useState<string | null>(null);
	// biome-ignore lint/correctness/useExhaustiveDependencies: Refresh explicitly starts a new cache read.
	useEffect(() => {
		let cancelled = false;
		setCatalog(null);
		setError(false);
		void loadPrivateCoverLibrary()
			.then((result) => {
				if (!cancelled) setCatalog(result);
			})
			.catch(() => {
				if (!cancelled) setError(true);
			});
		return () => {
			cancelled = true;
		};
	}, [revision]);
	const entries =
		catalog?.entries.filter(
			(entry) =>
				category === "default" || entry.categories.some((id) => id === category)
		) ?? [];
	const detail = entries.find((entry) => entry.packageHash === selected);
	const nativeAvailable = Boolean(window.electronAPI?.jianyingTextRuntime);
	const canApply = ({
		entry,
	}: {
		entry: CoverLibraryResult["entries"][number];
	}) =>
		Boolean(
			onApply &&
				entry.textLayout?.ready &&
				(!entry.textLayout.requiresNative || nativeAvailable) &&
				!disabled &&
				!importing
		);
	return (
		<div className="cover-template-body" data-testid="cover-private-library">
			<nav
				className="cover-categories"
				aria-label={
					zh ? "JianYing cover categories" : "Jianying cover categories"
				}
			>
				{JIANYING_COVER_CATEGORIES.map((item) => (
					<button
						type="button"
						key={item.id}
						aria-pressed={category === item.id}
						onClick={() => {
							setCategory(item.id);
							setSelected(null);
						}}
						onKeyDown={(event) => activateCoverControl({ event })}
					>
						{zh ? item.zh : item.en}
					</button>
				))}
			</nav>
			<div className="cover-private-content">
				<div className="cover-cache-status">
					<span>
						{zh ? "Cached" : "Cached"} {entries.length}
					</span>
					<button
						type="button"
						className="cover-tool"
						title={zh ? "Refresh cache" : "Refresh cache"}
						aria-label={zh ? "Refresh cache" : "Refresh cache"}
						onClick={() => setRevision((value) => value + 1)}
						onKeyDown={(event) => activateCoverControl({ event })}
					>
						<RefreshCw size={14} />
					</button>
				</div>
				{error ? (
					<p role="alert">
						{zh
							? "Could not read or verify the cache"
							: "Cache unavailable or invalid"}
					</p>
				) : catalog ? null : (
					<p role="status">{zh ? "Reading cache…" : "Loading cache…"}</p>
				)}
				<div className="cover-template-grid">
					{category === "default" && (
						<button
							type="button"
							className="cover-template"
							disabled={disabled || importing}
							onClick={onClear}
							onKeyDown={(event) => activateCoverControl({ event })}
						>
							<div className="cover-template-image">
								<Ban size={22} />
							</div>
							<span>{zh ? "No template" : "None"}</span>
						</button>
					)}
					{entries.map((entry) => (
						<button
							type="button"
							className={`cover-template ${selected === entry.packageHash ? "is-selected" : ""}`}
							key={entry.packageHash}
							title={showName(entry.title)}
							aria-pressed={selected === entry.packageHash}
							disabled={disabled || importing}
							onClick={() => {
								setSelected(entry.packageHash);
								if (canApply({ entry })) onApply?.(entry.packageHash);
							}}
							onKeyDown={(event) => activateCoverControl({ event })}
							data-testid={`cover-cached-${entry.packageHash}`}
						>
							<div className="cover-template-image">
								<img src={entry.previewDataUrl} alt="" />
							</div>
							<span>{showName(entry.title)}</span>
							<small>
								{entry.cacheStatus === "complete" ? (
									<Check size={12} />
								) : (
									<AlertTriangle size={12} />
								)}
								{entry.cacheStatus === "complete"
									? zh
										? "Resources cached"
										: "Resources cached"
									: entry.dependencies
												.filter((item) => item.status !== "cached")
												.every((item) => item.usage?.role === "background")
										? zh
											? "Background filter missing"
											: "Background filter missing"
										: zh
											? "Incomplete dependencies"
											: "Missing dependencies"}
							</small>
							{entry.textLayout?.ready && (
								<small>
									{zh ? "Text resources ready" : "Text resources ready"}
								</small>
							)}
						</button>
					))}
				</div>
				{catalog && !entries.length && (
					<p role="status">
						{zh
							? "No cached templates in this category yet"
							: "No cached templates in this category"}
					</p>
				)}
				{detail && (
					<section
						className="cover-cache-detail"
						aria-label={
							zh ? "Template cache details" : "Template cache details"
						}
					>
						<strong>{showName(detail.title)}</strong>
						<p>
							{zh
								? "Full template: not integrated"
								: "Full template: not connected"}
						</p>
						{detail.textLayout?.ready ? (
							<button
								type="button"
								className="cover-command"
								disabled={!canApply({ entry: detail })}
								onClick={() => onApply?.(detail.packageHash)}
								onKeyDown={(event) => activateCoverControl({ event })}
							>
								<Type size={14} />
								{importing
									? zh
										? "Preparing…"
										: "Preparing…"
									: zh
										? "Apply text layout"
										: "Apply text layout"}
							</button>
						) : (
							<p>
								{detail.textLayout?.reason === "vertical-text"
									? zh
										? "Vertical text not yet supported"
										: "Vertical text pending"
									: zh
										? "Text layout unavailable"
										: "Text layout unavailable"}
							</p>
						)}
						{detail.textLayout?.requiresNative && !nativeAvailable && (
							<p>
								{zh
									? "Native styled text requires the Offcut desktop app"
									: "Native word art requires Offcut desktop"}
							</p>
						)}
						{detail.textLayout?.ready && (
							<p>
								{zh
									? "Background: keep current image and crop"
									: "Background: current image and crop"}
							</p>
						)}
						<p>
							{detail.textCount}{" "}
							{detail.textCount === 1 ? "text layer" : "text layers"} ·{" "}
							{
								detail.dependencies.filter((item) => item.status === "cached")
									.length
							}
							/{detail.dependencies.length}{" "}
							{detail.dependencies.length === 1
								? "dependency cached"
								: "dependencies cached"}
						</p>
						<ul>
							{detail.dependencies.map((item) => (
								<li key={item.reference}>
									{item.status === "cached" ? "✓" : "!"}{" "}
									{showName(
										item.usage?.name || item.resolution?.label || item.reference
									)}
									{item.usage && (
										<small>
											{item.usage.role === "background"
												? zh
													? "Background track"
													: "Background track"
												: item.usage.role === "text"
													? zh
														? "Text layer"
														: "Text layer"
													: zh
														? "Purpose to be confirmed"
														: "Usage unresolved"}
											{item.usage.resourceId
												? ` · ${item.usage.resourceId}`
												: ""}
										</small>
									)}
									{item.resolution && (
										<small>
											{dependencySourceLabel({
												source: item.resolution.source,
												reference: item.reference,
												zh,
											})}
											{item.resolution.method === "catalog-version" &&
												" · Mapped to current version"}
										</small>
									)}
									{item.reason && (
										<small>
											{item.reason === "catalog-missing"
												? zh
													? "This ID was not found in the resource directory"
													: "ID absent from resource catalog"
												: zh
													? "Not yet restored"
													: "Not recovered"}
										</small>
									)}
								</li>
							))}
						</ul>
					</section>
				)}
			</div>
		</div>
	);
}
