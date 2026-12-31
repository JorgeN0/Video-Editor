"use client";

import { usePresetName } from "@/lib/i18n/preset-name";
import { AlertCircle, ImageIcon, Loader2, Play } from "lucide-react";
import {
	useEffect,
	useRef,
	useState,
	type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { debugError } from "@/lib/debug/debug-config";
import {
	buildStickerReferenceUsageMetadata,
	loadStickerLabReferenceFile,
	loadStickerLabReferenceRuntimePackage,
	releaseLocalStickerReferenceFile,
	type StickerLabReference,
	type StickerReferenceUsageMetadata,
} from "@/lib/stickers/local-sticker-reference";
import type { PreparedStickerRuntimePackage } from "@/lib/stickers/sticker-runtime-package";
import type { LocalStickerPlayback } from "@/lib/stickers/local-sticker-manifest";
import { isLocalBridgeStickerReference } from "@/lib/stickers/local-sticker-manifest";
import { cn } from "@/lib/utils";

interface LoadedReference {
	file: File;
	loadKey: string;
	previewUrl: string;
}

const PREVIEW_RELEASE_DELAY_MS = 750;
const PREVIEW_ROOT_MARGIN = "160px 0px";

function getReferenceKey({
	reference,
}: {
	reference: StickerLabReference;
}): string {
	const resourceKey =
		"filePath" in reference
			? reference.filePath
			: isLocalBridgeStickerReference(reference)
				? [
						reference.asset.rootPath,
						reference.asset.batchId,
						reference.asset.stickerId,
						reference.asset.byteSize,
						reference.asset.checksumSha256,
					].join("\0")
				: reference.sourceAsset.path;
	return [
		reference.id,
		resourceKey,
		reference.fileName,
		reference.mimeType,
	].join("\0");
}

function playbackDescription({
	playback,
}: {
	playback: LocalStickerPlayback;
}): string {
	if (playback.kind === "static") return "Static";

	const segments = ["Motion", `${playback.frameCount} frames`];
	if (playback.frameRate) segments.push(`${playback.frameRate} FPS`);
	segments.push(
		`${playback.cycleDuration} s${playback.loop ? "Loop" : "Duration"}`
	);
	return segments.join(" · ");
}

function isAbortError({ error }: { error: unknown }): boolean {
	return (
		(error instanceof DOMException && error.name === "AbortError") ||
		(error instanceof Error && error.name === "AbortError")
	);
}

export function LocalStickerReferenceItem({
	onSelect,
	reference,
}: {
	onSelect: ({
		file,
		metadata,
	}: {
		file: File;
		metadata?: StickerReferenceUsageMetadata;
		runtimePackage?: PreparedStickerRuntimePackage;
	}) => Promise<void>;
	reference: StickerLabReference;
}) {
	const showName = usePresetName();
	const displayName = showName(reference.displayName);
	const itemRef = useRef<HTMLDivElement>(null);
	const [loaded, setLoaded] = useState<LoadedReference | null>(null);
	const [hasError, setHasError] = useState(false);
	const [isAdding, setIsAdding] = useState(false);
	const [loadAttempt, setLoadAttempt] = useState(0);
	const [selectError, setSelectError] = useState<string | null>(null);
	const [shouldLoad, setShouldLoad] = useState(false);
	const referenceKey = getReferenceKey({ reference });
	const loadKey = `${referenceKey}\0${loadAttempt}`;
	const activeLoaded = loaded?.loadKey === loadKey ? loaded : null;
	const loadErrorId = `local-sticker-load-error-${reference.id}`;

	useEffect(() => {
		const item = itemRef.current;
		if (!item || typeof IntersectionObserver === "undefined") {
			setShouldLoad(true);
			return;
		}

		let releaseTimer: ReturnType<typeof setTimeout> | undefined;
		const observer = new IntersectionObserver(
			(entries) => {
				const entry =
					entries.find((candidate) => candidate.target === item) ?? entries[0];
				if (entry?.isIntersecting) {
					if (releaseTimer) clearTimeout(releaseTimer);
					releaseTimer = undefined;
					setShouldLoad(true);
					return;
				}
				if (releaseTimer) clearTimeout(releaseTimer);
				releaseTimer = setTimeout(() => {
					setShouldLoad(false);
					releaseTimer = undefined;
				}, PREVIEW_RELEASE_DELAY_MS);
			},
			{ rootMargin: PREVIEW_ROOT_MARGIN }
		);
		observer.observe(item);
		return () => {
			if (releaseTimer) clearTimeout(releaseTimer);
			observer.disconnect();
		};
	}, []);

	useEffect(() => {
		setLoaded(null);
		setHasError(false);
		setSelectError(null);
		if (!shouldLoad) return;

		const abortController = new AbortController();
		let disposed = false;
		let publishedPreview = false;
		let previewUrl: string | undefined;
		const localBridgeReference = isLocalBridgeStickerReference(reference)
			? reference
			: null;
		const releaseLocalFile = () => {
			if (localBridgeReference) {
				releaseLocalStickerReferenceFile({ reference: localBridgeReference });
			}
		};

		const loadPreview = async () => {
			try {
				const blob = await loadStickerLabReferenceFile({
					reference,
					signal: abortController.signal,
				});
				previewUrl = URL.createObjectURL(blob);
				if (disposed) {
					URL.revokeObjectURL(previewUrl);
					return;
				}
				publishedPreview = true;
				setLoaded({
					file: blob,
					loadKey,
					previewUrl,
				});
			} catch (error) {
				if (disposed || isAbortError({ error })) return;
				debugError("[StickerLab] Failed to load reference", error);
				setHasError(true);
			} finally {
				if (!publishedPreview) releaseLocalFile();
			}
		};

		loadPreview();
		return () => {
			disposed = true;
			abortController.abort();
			if (previewUrl) URL.revokeObjectURL(previewUrl);
			releaseLocalFile();
		};
	}, [loadKey, reference, shouldLoad]);

	const handleSelect = async () => {
		if (!activeLoaded || isAdding) return;
		setIsAdding(true);
		setSelectError(null);
		try {
			const { file } = activeLoaded;
			const metadata = buildStickerReferenceUsageMetadata({ reference });
			const runtimePackage = await loadStickerLabReferenceRuntimePackage({
				primaryFile: file,
				reference,
			});
			await onSelect({
				file,
				...(metadata ? { metadata } : {}),
				...(runtimePackage ? { runtimePackage } : {}),
			});
		} catch (error) {
			debugError("[StickerLab] Failed to add local reference", error);
			setSelectError("Could not add to the timeline. Please try again");
		} finally {
			setIsAdding(false);
		}
	};
	const retryLoad = () => setLoadAttempt((attempt) => attempt + 1);
	const handleRetryKeyDown = ({
		event,
	}: {
		event: ReactKeyboardEvent<HTMLButtonElement>;
	}) => {
		if (event.key !== "Enter" && event.key !== " ") return;
		event.preventDefault();
		retryLoad();
	};

	return (
		<div ref={itemRef} className="min-w-0">
			<button
				type="button"
				className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg bg-foreground/[0.06] transition-colors hover:bg-foreground/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed"
				disabled={!activeLoaded || hasError || isAdding}
				title={`${displayName} · ${playbackDescription({
					playback: reference.playback,
				})}`}
				aria-label={`Add ${displayName} to timeline`}
				aria-describedby={hasError ? loadErrorId : undefined}
				data-testid="local-sticker-reference-item"
				data-sticker-reference-id={reference.id}
				onClick={handleSelect}
				onKeyDown={(event) => {
					if (event.key === " ") {
						event.preventDefault();
						handleSelect();
					}
				}}
			>
				{shouldLoad && !activeLoaded && !hasError && (
					<Loader2 className="size-6 animate-spin text-muted-foreground">
						<title>Loading experimental sticker</title>
					</Loader2>
				)}
				{!shouldLoad && (
					<ImageIcon className="size-6 text-muted-foreground/60">
						<title>Sticker loads when scrolled into view</title>
					</ImageIcon>
				)}
				{hasError && (
					<AlertCircle className="size-6 text-destructive">
						<title>Could not load experimental sticker</title>
					</AlertCircle>
				)}
				{activeLoaded && (
					<img
						src={activeLoaded.previewUrl}
						alt={displayName}
						className={cn(
							"size-full object-contain p-1.5",
							isAdding && "opacity-50"
						)}
						draggable={false}
					/>
				)}
				{activeLoaded && (
					<span
						className={cn(
							"pointer-events-none absolute bottom-1 left-1 flex size-5 items-center justify-center rounded bg-background/85",
							reference.playback.kind === "animated"
								? "text-emerald-300"
								: "text-muted-foreground"
						)}
					>
						{reference.playback.kind === "animated" ? (
							<Play className="size-3 fill-current">
								<title>Animated sticker</title>
							</Play>
						) : (
							<ImageIcon className="size-3">
								<title>Static sticker</title>
							</ImageIcon>
						)}
					</span>
				)}
				{isAdding && (
					<span className="absolute inset-0 flex items-center justify-center bg-background/35">
						<Loader2 className="size-6 animate-spin">
							<title>Adding to timeline</title>
						</Loader2>
					</span>
				)}
			</button>
			{hasError && (
				<div className="mt-1 flex items-center justify-between gap-1 text-[9px] text-destructive">
					<span id={loadErrorId} role="alert">
						Could not load experimental media
					</span>
					<button
						type="button"
						className="rounded px-1 py-0.5 font-medium underline underline-offset-2 hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-destructive"
						aria-label={`Retry loading ${displayName}`}
						onClick={retryLoad}
						onKeyDown={(event) => handleRetryKeyDown({ event })}
					>
						Retry
					</button>
				</div>
			)}
			{selectError && (
				<p className="text-[9px] text-destructive" role="alert">
					{selectError}
				</p>
			)}
		</div>
	);
}
