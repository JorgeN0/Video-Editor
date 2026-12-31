/**
 * "Hold to compare": copies of what the preview draws with colour adjustments,
 * filters, LUTs and visual effects taken out. Nothing here is written back.
 *
 * Adjustment layers and effect segments are neutralised rather than removed:
 * removing their wrappers would remount the videos under them.
 */

import type { EffectInstance } from "@qcut/editor-core";
import type { ActiveElement } from "@/components/editor/preview-panel/types";
import {
	EMPTY_ELEMENT_EFFECTS_RENDERING,
	type ElementEffectsRendering,
} from "@/components/editor/preview-panel/use-effects-rendering";
import { hasEnabledFilterStack } from "@/lib/color/color-filter-stack";
import {
	hasMediaColorEdits,
	resolveMediaColorAtTime,
} from "@/lib/color/color-properties";
import { buildAdjustmentCssFilter } from "@/lib/effects/adjustment-layer";
import { expandCompoundMediaTracks } from "@/lib/timeline/compound-media";
import { getMediaTimelineDuration } from "@/lib/video/video-timing";
import type {
	MediaElement,
	TimelineElement,
	TimelineTrack,
} from "@/types/timeline";

function stripMediaLooks({ element }: { element: MediaElement }): MediaElement {
	// Masks that only limit the grade would otherwise start cutting the picture.
	const gradeMaskIds = new Set(
		element.color?.mask?.enabled ? element.color.mask.maskIds : []
	);
	const isOutputMask = ({ id }: { id?: string }) =>
		!id || !gradeMaskIds.has(id);
	return {
		...element,
		color: undefined,
		adjustments: undefined,
		filterStack: undefined,
		masks: element.masks?.filter(isOutputMask),
		mask: element.mask && isOutputMask(element.mask) ? element.mask : undefined,
	};
}

function stripElementLooks({
	element,
}: {
	element: TimelineElement;
}): TimelineElement {
	if (element.type === "media") return stripMediaLooks({ element });
	if (element.type === "adjustment") {
		return {
			...element,
			color: undefined,
			adjustments: undefined,
			effects: undefined,
			effectChains: undefined,
			masks: [],
			opacity: 1,
		};
	}
	if (element.type === "effect") {
		return {
			...element,
			effect: {
				...element.effect,
				parameters: {},
				renderProgram: undefined,
				audioCompanion: undefined,
			},
		};
	}
	return element;
}

export function stripLooks({
	activeElements,
}: {
	activeElements: ActiveElement[];
}): ActiveElement[] {
	return activeElements.map((active) => ({
		...active,
		element: stripElementLooks({ element: active.element }),
	}));
}

/** Keeps the effects' sound, which is not part of the picture. */
export function stripEffectLooks({
	renderingByElementId,
}: {
	renderingByElementId: ReadonlyMap<string, ElementEffectsRendering>;
}): ReadonlyMap<string, ElementEffectsRendering> {
	return new Map(
		[...renderingByElementId].map(([elementId, { audioCompanions }]) => [
			elementId,
			{ ...EMPTY_ELEMENT_EFFECTS_RENDERING, audioCompanions },
		])
	);
}

function hasElementLook({
	element,
	currentTime,
	fps,
}: {
	element: TimelineElement;
	currentTime: number;
	fps: number;
}): boolean {
	if (element.type === "effect") return element.effect.enabled;
	if (element.type !== "media" && element.type !== "adjustment") return false;
	const color = resolveMediaColorAtTime({ element, currentTime, fps });
	if (hasMediaColorEdits({ settings: color })) return true;
	if (element.type === "media") {
		return hasEnabledFilterStack({ filterStack: element.filterStack });
	}
	return buildAdjustmentCssFilter({ element, currentTime, fps }) !== "";
}

function isUnderPlayhead({
	element,
	currentTime,
}: {
	element: TimelineElement;
	currentTime: number;
}): boolean {
	const duration =
		element.type === "media"
			? getMediaTimelineDuration(element)
			: element.duration - element.trimStart - element.trimEnd;
	return (
		!element.hidden &&
		currentTime >= element.startTime &&
		currentTime < element.startTime + duration
	);
}

export function hasLookAtTime({
	tracks,
	effectsByElementId,
	currentTime,
	fps,
}: {
	tracks: TimelineTrack[];
	effectsByElementId: ReadonlyMap<string, readonly EffectInstance[]>;
	currentTime: number;
	fps: number;
}): boolean {
	return expandCompoundMediaTracks({ tracks }).some(
		(track) =>
			!track.hidden &&
			track.elements.some(
				(element) =>
					isUnderPlayhead({ element, currentTime }) &&
					(hasElementLook({ element, currentTime, fps }) ||
						Boolean(
							effectsByElementId
								.get(element.id)
								?.some((effect) => effect.enabled)
						))
			)
	);
}
