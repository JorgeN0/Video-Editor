"use client";

import {
	type KeyboardEvent,
	type PointerEvent,
	type SyntheticEvent,
	useEffect,
	useRef,
	useState,
} from "react";
import { setAudioKeyframePropertyValue } from "@/lib/audio/audio-keyframe-properties";
import {
	buildLegacyAudioFields,
	normalizeMediaAudioSettings,
} from "@/lib/audio/audio-properties";
import { useTranslation } from "@/lib/i18n";
import {
	buildClipAudioShape,
	clampFadeLength,
	clampFades,
	positionToVolumeDb,
	volumeDbToPosition,
} from "@/lib/timeline/clip-audio-shape";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import type { MediaAudioSettings, MediaElement } from "@/types/timeline";

type Control = "volumeDb" | "fadeIn" | "fadeOut";

interface Drag {
	control: Control;
	pointerId: number;
	startX: number;
	startY: number;
	height: number;
	start: MediaAudioSettings;
	changed: boolean;
	/** Undo and redo as they were, for a cancelled drag. */
	undoState?: Pick<
		ReturnType<typeof useTimelineStore.getState>,
		"history" | "redoStack"
	>;
}

interface DragLabel {
	control: Control;
	value: number;
	x: number;
	y: number;
}

const MIN_CONTROLS_WIDTH_PX = 40;
/** Keeps fade handles clear of the trim handles, which reach 16px into a clip. */
const FADE_HANDLE_INSET_PX = 22;

function stopClipGesture(event: SyntheticEvent) {
	event.stopPropagation();
}

function roundTenth(value: number): number {
	return Math.round(value * 10) / 10;
}

function arrowDirection({
	control,
	key,
}: {
	control: Control;
	key: string;
}): number {
	const [up, down] =
		control === "volumeDb"
			? ["ArrowUp", "ArrowDown"]
			: control === "fadeIn"
				? ["ArrowRight", "ArrowLeft"]
				: ["ArrowLeft", "ArrowRight"];
	if (key === up) return 1;
	return key === down ? -1 : 0;
}

function limitValue({
	control,
	value,
	settings,
	durationSeconds,
}: {
	control: Control;
	value: number;
	settings: MediaAudioSettings;
	durationSeconds: number;
}): number {
	if (control === "volumeDb") return roundTenth(value);
	return clampFadeLength({
		value: roundTenth(value),
		otherFade: control === "fadeIn" ? settings.fadeOut : settings.fadeIn,
		durationSeconds,
	});
}

function dragValue({
	drag,
	event,
	widthPx,
	durationSeconds,
}: {
	drag: Drag;
	event: PointerEvent;
	widthPx: number;
	durationSeconds: number;
}): number {
	const { control, start } = drag;
	if (control === "volumeDb") {
		const moved = (event.clientY - drag.startY) / drag.height;
		return positionToVolumeDb({
			position: volumeDbToPosition({ db: start.volumeDb }) + moved,
		});
	}
	const seconds = ((event.clientX - drag.startX) / widthPx) * durationSeconds;
	return start[control] + (control === "fadeIn" ? seconds : -seconds);
}

export function ClipAudioHandles({
	element,
	trackId,
	widthPx,
	durationSeconds,
	isLocked,
	interactive,
}: {
	element: MediaElement;
	trackId: string;
	widthPx: number;
	durationSeconds: number;
	isLocked: boolean;
	interactive: boolean;
}) {
	const { t } = useTranslation();
	const updateMediaElement = useTimelineStore(
		(state) => state.updateMediaElement
	);
	const pushHistory = useTimelineStore((state) => state.pushHistory);
	const rootRef = useRef<HTMLDivElement>(null);
	const dragRef = useRef<Drag | null>(null);
	const [label, setLabel] = useState<DragLabel | null>(null);
	const settings = normalizeMediaAudioSettings({ element });
	const shape = buildClipAudioShape({
		volumeDb: settings.volumeDb,
		fadeIn: settings.fadeIn,
		fadeOut: settings.fadeOut,
		durationSeconds,
		width: widthPx,
		height: 100,
	});
	// Trimming can leave stored fades longer than the clip; a fade is edited
	// from the length that is drawn.
	const drawnSettings = (control: Control): MediaAudioSettings =>
		control === "volumeDb"
			? settings
			: {
					...settings,
					...clampFades({
						fadeIn: settings.fadeIn,
						fadeOut: settings.fadeOut,
						durationSeconds,
					}),
				};
	const showControls =
		interactive &&
		!isLocked &&
		settings.enabled &&
		widthPx >= MIN_CONTROLS_WIDTH_PX;

	const isKeyframed = (control: Control) =>
		(settings.keyframes?.[control]?.length ?? 0) > 0;

	const write = ({
		base,
		control,
		value,
		history,
	}: {
		base: MediaAudioSettings;
		control: Control;
		value: number;
		history: boolean;
	}) => {
		const next = setAudioKeyframePropertyValue({
			settings: base,
			property: control,
			value,
		});
		updateMediaElement(
			trackId,
			element.id,
			{ audio: next, ...buildLegacyAudioFields({ settings: next }) },
			history
		);
	};

	const endDrag = () => {
		dragRef.current = null;
		setLabel(null);
	};

	const cancelDrag = () => {
		const drag = dragRef.current;
		if (!drag) return;
		if (drag.changed) {
			write({
				base: drag.start,
				control: drag.control,
				value: drag.start[drag.control],
				history: false,
			});
			if (drag.undoState) useTimelineStore.setState(drag.undoState);
		}
		endDrag();
	};

	const cancelRef = useRef(cancelDrag);
	cancelRef.current = cancelDrag;
	useEffect(() => {
		// Capture phase so Escape ends the drag before editor shortcuts see it.
		const handleEscape = (event: globalThis.KeyboardEvent) => {
			if (event.key !== "Escape" || !dragRef.current) return;
			event.preventDefault();
			event.stopPropagation();
			cancelRef.current();
		};
		window.addEventListener("keydown", handleEscape, true);
		return () => window.removeEventListener("keydown", handleEscape, true);
	}, []);

	const handlePointerDown = ({
		event,
		control,
	}: {
		event: PointerEvent<HTMLButtonElement>;
		control: Control;
	}) => {
		event.stopPropagation();
		if (event.button !== 0 || isKeyframed(control)) return;
		event.preventDefault();
		event.currentTarget.focus();
		event.currentTarget.setPointerCapture?.(event.pointerId);
		dragRef.current = {
			control,
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			height: rootRef.current?.getBoundingClientRect().height || 1,
			start: drawnSettings(control),
			changed: false,
		};
	};

	const handlePointerMove = (event: PointerEvent) => {
		const drag = dragRef.current;
		const rect = rootRef.current?.getBoundingClientRect();
		if (!drag || !rect || drag.pointerId !== event.pointerId) return;
		const { control, start } = drag;
		const value = limitValue({
			control,
			value: dragValue({ drag, event, widthPx, durationSeconds }),
			settings: start,
			durationSeconds,
		});
		setLabel({
			control,
			value,
			x: Math.max(0, Math.min(widthPx - 48, event.clientX - rect.left + 8)),
			y: Math.max(0, Math.min(rect.height - 14, event.clientY - rect.top - 16)),
		});
		if (!drag.changed) {
			if (value === start[control]) return;
			drag.changed = true;
			const { history, redoStack } = useTimelineStore.getState();
			drag.undoState = { history, redoStack };
			pushHistory();
		}
		write({ base: start, control, value, history: false });
	};

	const handleKeyDown = ({
		event,
		control,
	}: {
		event: KeyboardEvent;
		control: Control;
	}) => {
		const direction = arrowDirection({ control, key: event.key });
		if (!direction) return;
		event.preventDefault();
		event.stopPropagation();
		if (isKeyframed(control)) return;
		const step =
			(control === "volumeDb" ? 0.5 : 0.1) * (event.shiftKey ? 5 : 1);
		const base = drawnSettings(control);
		const value = limitValue({
			control,
			value: base[control] + direction * step,
			settings: base,
			durationSeconds,
		});
		if (value === base[control]) return;
		write({ base, control, value, history: true });
	};

	const controlProps = (control: Control) => ({
		type: "button" as const,
		"aria-label": t(
			control === "volumeDb" ? "clipAudio.volume" : `clipAudio.${control}`
		),
		"aria-disabled": isKeyframed(control) || undefined,
		title: isKeyframed(control) ? t("clipAudio.keyframed") : undefined,
		onPointerDown: (event: PointerEvent<HTMLButtonElement>) =>
			handlePointerDown({ event, control }),
		onPointerMove: handlePointerMove,
		onPointerUp: endDrag,
		onPointerCancel: cancelDrag,
		onLostPointerCapture: endDrag,
		onMouseDown: stopClipGesture,
		onClick: stopClipGesture,
		onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) =>
			handleKeyDown({ event, control }),
	});

	const inset = Math.min(FADE_HANDLE_INSET_PX, widthPx / 2 - 7);
	const handleLeft = (x: number) =>
		Math.max(inset, Math.min(widthPx - inset, x));

	return (
		<div
			ref={rootRef}
			className="pointer-events-none absolute inset-0 z-40"
			data-testid="clip-audio-handles"
		>
			<svg
				className="absolute inset-0 h-full w-full"
				viewBox={`0 0 ${widthPx} 100`}
				preserveAspectRatio="none"
				aria-hidden="true"
			>
				<path d={shape.shadePath} fill="rgba(0, 0, 0, 0.35)" />
				<path
					d={shape.linePath}
					fill="none"
					stroke="rgba(255, 255, 255, 0.8)"
					strokeWidth={1}
					vectorEffect="non-scaling-stroke"
					data-testid="clip-audio-line"
				/>
			</svg>
			{showControls ? (
				<>
					<button
						{...controlProps("volumeDb")}
						className={`pointer-events-auto absolute h-2 -translate-y-1/2 bg-transparent ${
							isKeyframed("volumeDb") ? "cursor-default" : "cursor-ns-resize"
						}`}
						style={{
							left: `${shape.fadeInX}px`,
							width: `${shape.fadeOutX - shape.fadeInX}px`,
							top: `${shape.y}%`,
						}}
						onDoubleClick={(event) => {
							event.stopPropagation();
							if (isKeyframed("volumeDb") || settings.volumeDb === 0) return;
							write({
								base: settings,
								control: "volumeDb",
								value: 0,
								history: true,
							});
						}}
					/>
					{(["fadeIn", "fadeOut"] as const).map((control) => (
						<button
							key={control}
							{...controlProps(control)}
							className={`pointer-events-auto absolute top-0.5 size-3 -translate-x-1/2 rounded-full border border-black/60 bg-white ${
								isKeyframed(control)
									? "cursor-default opacity-40"
									: "cursor-ew-resize"
							}`}
							style={{
								left: `${handleLeft(
									control === "fadeIn" ? shape.fadeInX : shape.fadeOutX
								)}px`,
							}}
						/>
					))}
				</>
			) : null}
			{label ? (
				<span
					className="absolute whitespace-nowrap rounded-sm bg-black/80 px-1 text-[9px] tabular-nums text-white"
					style={{ left: `${label.x}px`, top: `${label.y}px` }}
					data-testid="clip-audio-drag-label"
				>
					{t(
						label.control === "volumeDb"
							? "clipAudio.decibels"
							: "clipAudio.seconds",
						{ value: label.value.toFixed(1) }
					)}
				</span>
			) : null}
		</div>
	);
}
