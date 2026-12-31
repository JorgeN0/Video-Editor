import { getMediaTimelineDuration } from "@/lib/video/video-timing";
import type { MediaElement, TimelineElement } from "@/types/timeline";

export type KeyframeGroup =
	| "position"
	| "scale"
	| "size"
	| "rotation"
	| "opacity"
	| "crop"
	| "corners"
	| "fontSize"
	| "volume"
	| "pan"
	| "fade"
	| "audio"
	| "color"
	| "chromaKey"
	| "mask";

export interface ElementKeyframe {
	/** Seconds from the clip's visible start. */
	time: number;
	properties: KeyframeGroup[];
}

type KeyframeMap = Partial<
	Record<string, ReadonlyArray<{ frame: number }> | undefined>
>;

interface KeyframeSource {
	map: KeyframeMap | undefined;
	groupOf: (property: string) => KeyframeGroup;
}

const TRANSFORM_GROUPS: Record<string, KeyframeGroup> = {
	x: "position",
	y: "position",
	scaleX: "scale",
	scaleY: "scale",
	width: "size",
	height: "size",
	rotation: "rotation",
	opacity: "opacity",
	fontSize: "fontSize",
};

const AUDIO_GROUPS: Record<string, KeyframeGroup> = {
	volumeDb: "volume",
	pan: "pan",
	fadeIn: "fade",
	fadeOut: "fade",
};

function transformGroup(property: string): KeyframeGroup {
	if (property.startsWith("crop")) return "crop";
	// Everything else is a perspective corner (topLeftX, ...).
	return TRANSFORM_GROUPS[property] ?? "corners";
}

function mediaSources(element: MediaElement): KeyframeSource[] {
	return [
		{
			map: element.audio?.keyframes,
			groupOf: (property) => AUDIO_GROUPS[property] ?? "audio",
		},
		{ map: element.chromaKey?.keyframes, groupOf: () => "chromaKey" },
	];
}

/** Speed keyframes are excluded: they have their own marks. */
function keyframeSources(element: TimelineElement): KeyframeSource[] {
	const sources: KeyframeSource[] = [];
	if (
		element.type === "media" ||
		element.type === "text" ||
		element.type === "sticker"
	) {
		sources.push({ map: element.keyframes, groupOf: transformGroup });
	}
	if (element.type === "media") sources.push(...mediaSources(element));
	if (element.type === "media" || element.type === "adjustment") {
		const legacyMask = element.type === "media" ? element.mask : undefined;
		const masks = element.masks?.length ? element.masks : [legacyMask];
		for (const mask of masks) {
			sources.push({ map: mask?.keyframes, groupOf: () => "mask" });
		}
		sources.push(
			{ map: element.color?.keyframes, groupOf: () => "color" },
			{ map: element.color?.curveShapeKeyframes, groupOf: () => "color" }
		);
	}
	return sources;
}

export function getElementVisibleDuration({
	element,
	fps,
}: {
	element: TimelineElement;
	fps: number;
}): number {
	if (element.type === "media") return getMediaTimelineDuration(element, fps);
	return Math.max(0, element.duration - element.trimStart - element.trimEnd);
}

/**
 * Keyframe frames are timeline frames from the clip's start (the resolvers use
 * `(currentTime - startTime) * fps`), so trim and speed do not remap them.
 */
export function listElementKeyframes({
	element,
	fps,
}: {
	element: TimelineElement;
	fps: number;
}): ElementKeyframe[] {
	const lastFrame = Math.round(
		getElementVisibleDuration({ element, fps }) * fps
	);
	const byFrame = new Map<number, Set<KeyframeGroup>>();
	for (const { map, groupOf } of keyframeSources(element)) {
		for (const [property, keyframes] of Object.entries(map ?? {})) {
			for (const keyframe of keyframes ?? []) {
				const frame = Math.round(keyframe.frame);
				if (!(frame >= 0 && frame <= lastFrame)) continue;
				const groups = byFrame.get(frame) ?? new Set<KeyframeGroup>();
				byFrame.set(frame, groups.add(groupOf(property)));
			}
		}
	}
	return [...byFrame]
		.sort(([left], [right]) => left - right)
		.map(([frame, groups]) => ({
			time: frame / fps,
			properties: [...groups],
		}));
}

export function listElementKeyframeTimes({
	element,
	fps,
}: {
	element: TimelineElement;
	fps: number;
}): number[] {
	return listElementKeyframes({ element, fps }).map(({ time }) => time);
}
