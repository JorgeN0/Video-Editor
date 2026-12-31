import type { SyntheticEvent } from "react";
import { cn } from "@/lib/utils";
import { useTranslation, type TranslationKey } from "@/lib/i18n";
import {
	getElementVisibleDuration,
	listElementKeyframes,
	type ElementKeyframe,
	type KeyframeGroup,
} from "@/lib/timeline/element-keyframe-times";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import type { TimelineElement } from "@/types/timeline";

const MIN_WIDTH_FOR_MARKS = 24;
const MAX_UNTHINNED_MARKS = 200;
const THINNED_SPACING_PX = 4;
/** Half a diamond, so marks at either end are not cut off. */
const EDGE_INSET_PX = 4;

const GROUP_KEYS: Record<KeyframeGroup, TranslationKey> = {
	position: "tracks.keyframe.position",
	scale: "tracks.keyframe.scale",
	size: "tracks.keyframe.size",
	rotation: "tracks.keyframe.rotation",
	opacity: "tracks.keyframe.opacity",
	crop: "tracks.keyframe.crop",
	corners: "tracks.keyframe.corners",
	fontSize: "tracks.keyframe.fontSize",
	volume: "tracks.keyframe.volume",
	pan: "tracks.keyframe.pan",
	fade: "tracks.keyframe.fade",
	audio: "tracks.keyframe.audio",
	color: "tracks.keyframe.color",
	chromaKey: "tracks.keyframe.chromaKey",
	mask: "tracks.keyframe.mask",
};

type PlacedKeyframe = ElementKeyframe & { left: number };

function placeKeyframes({
	keyframes,
	duration,
	widthPx,
}: {
	keyframes: ElementKeyframe[];
	duration: number;
	widthPx: number;
}): PlacedKeyframe[] {
	const placed = keyframes.map((keyframe) => ({
		...keyframe,
		left: duration > 0 ? (keyframe.time / duration) * widthPx : 0,
	}));
	if (placed.length <= MAX_UNTHINNED_MARKS) return placed;
	let previous = Number.NEGATIVE_INFINITY;
	return placed.filter(({ left }) => {
		if (left - previous < THINNED_SPACING_PX) return false;
		previous = left;
		return true;
	});
}

/** Keeps the clip underneath from being selected or dragged. */
function stopPropagation(event: SyntheticEvent) {
	event.stopPropagation();
}

export function TimelineKeyframeMarks({
	element,
	fps,
	widthPx,
	isSelected,
}: {
	element: TimelineElement;
	fps: number;
	widthPx: number;
	isSelected: boolean;
}) {
	const { t } = useTranslation();
	if (widthPx < MIN_WIDTH_FOR_MARKS) return null;
	const marks = placeKeyframes({
		keyframes: listElementKeyframes({ element, fps }),
		duration: getElementVisibleDuration({ element, fps }),
		widthPx,
	});
	if (marks.length === 0) return null;

	return (
		<div
			className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-2"
			data-testid="timeline-keyframe-marks"
		>
			{marks.map(({ time, left, properties }) => {
				const label = t("tracks.keyframes", {
					properties: properties
						.map((group) => t(GROUP_KEYS[group]))
						.join(", "),
				});
				return (
					<button
						key={time}
						type="button"
						// A 5px square turned 45 degrees is a 7px diamond.
						className={cn(
							"pointer-events-auto absolute bottom-px size-[5px] -translate-x-1/2 rotate-45 cursor-pointer border border-black/80 p-0",
							isSelected ? "bg-white" : "bg-white/60"
						)}
						style={{
							left: `${Math.min(widthPx - EDGE_INSET_PX, Math.max(EDGE_INSET_PX, left))}px`,
						}}
						title={label}
						aria-label={label}
						onPointerDown={stopPropagation}
						onMouseDown={stopPropagation}
						onClick={(event) => {
							event.stopPropagation();
							usePlaybackStore.getState().seek(element.startTime + time);
						}}
					/>
				);
			})}
		</div>
	);
}
