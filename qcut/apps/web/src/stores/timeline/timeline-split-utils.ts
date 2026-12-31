import {
	buildLegacyAudioFields,
	normalizeMediaAudioSettings,
} from "@/lib/audio/audio-properties";
import {
	type MediaTimingUpdates,
	splitMediaTiming,
} from "@/lib/video/video-speed-edit";
import { getStickerSplitKeyframeUpdates } from "@/lib/stickers/sticker-keyframe-slice";
import type { StickerElement, TimelineElement } from "@/types/timeline";
import { getSplitKeyframeUpdates } from "./timeline-split-keyframes";

export interface TimelineSplitTrimValues {
	leftTrimStart: number;
	leftTrimEnd: number;
	rightTrimStart: number;
	rightTrimEnd: number;
}

export interface TimelineSplitUpdates {
	left: Pick<TimelineElement, "trimStart" | "trimEnd"> &
		MediaTimingUpdates &
		Partial<Pick<StickerElement, "keyframes">>;
	right: Pick<TimelineElement, "trimStart" | "trimEnd"> &
		MediaTimingUpdates &
		Partial<Pick<StickerElement, "keyframes">>;
}

export function getTimelineSplitUpdates({
	element,
	splitTime,
	fps,
}: {
	element: TimelineElement;
	splitTime: number;
	fps: number;
}): TimelineSplitUpdates {
	const timelineOffset = splitTime - element.startTime;
	const sourceDuration = Math.max(
		0,
		element.duration - element.trimStart - element.trimEnd
	);
	const stickerKeyframeUpdates = getStickerSplitKeyframeUpdates({
		element,
		splitTime,
		fps,
	});
	const cutFrame = Math.round(timelineOffset * fps);
	const leftKeyframes = {
		...getSplitKeyframeUpdates({ element, cutFrame, side: "left" }),
		...stickerKeyframeUpdates.left,
	};
	const rightKeyframes = {
		...getSplitKeyframeUpdates({ element, cutFrame, side: "right" }),
		...stickerKeyframeUpdates.right,
	};
	if (element.type === "media") {
		const mediaSplit = splitMediaTiming({
			element,
			localTimelineTime: timelineOffset,
			fps,
		}) as TimelineSplitUpdates;
		return {
			left: { ...mediaSplit.left, ...leftKeyframes },
			right: { ...mediaSplit.right, ...rightKeyframes },
		};
	}

	return {
		left: {
			trimStart: element.trimStart,
			trimEnd: element.trimEnd + sourceDuration - timelineOffset,
			...leftKeyframes,
		},
		right: {
			trimStart: element.trimStart + timelineOffset,
			trimEnd: element.trimEnd,
			...rightKeyframes,
		},
	};
}

export function getTimelineSplitTrimValues({
	element,
	splitTime,
	fps,
}: {
	element: TimelineElement;
	splitTime: number;
	fps: number;
}): TimelineSplitTrimValues {
	const updates = getTimelineSplitUpdates({ element, splitTime, fps });
	return {
		leftTrimStart: updates.left.trimStart,
		leftTrimEnd: updates.left.trimEnd,
		rightTrimStart: updates.right.trimStart,
		rightTrimEnd: updates.right.trimEnd,
	};
}

/**
 * The sound does not dip at a cut: of the two pieces, only the first keeps the
 * fade-in and only the second keeps the fade-out. Keyframed fades are split
 * with the other keyframes.
 */
export function withoutAudioFade({
	element,
	fade,
}: {
	element: TimelineElement;
	fade: "fadeIn" | "fadeOut";
}): TimelineElement {
	if (element.type !== "media") return element;
	const settings = normalizeMediaAudioSettings({ element });
	if (settings[fade] === 0 || settings.keyframes?.[fade]?.length) {
		return element;
	}
	const audio = { ...settings, [fade]: 0 };
	return { ...element, audio, ...buildLegacyAudioFields({ settings: audio }) };
}
