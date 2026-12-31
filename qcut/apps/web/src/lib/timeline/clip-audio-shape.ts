/** Geometry of the volume line and fade ramps drawn on a timeline audio clip. */
import {
	AUDIO_KEYFRAME_DEFINITIONS,
	MAX_AUDIO_VOLUME_DB,
	MIN_AUDIO_VOLUME_DB,
} from "@/lib/audio/audio-properties";

/** Where 0 dB sits, as a fraction of the lane height measured from the top. */
export const UNITY_GAIN_POSITION = 1 / 3;

function clamp({
	value,
	min,
	max,
}: {
	value: number;
	min: number;
	max: number;
}): number {
	return Math.min(max, Math.max(min, value));
}

/** 0 is the top of the lane, 1 the bottom. Linear on each side of 0 dB. */
export function volumeDbToPosition({ db }: { db: number }): number {
	const value = clamp({
		value: db,
		min: MIN_AUDIO_VOLUME_DB,
		max: MAX_AUDIO_VOLUME_DB,
	});
	if (value >= 0) {
		return UNITY_GAIN_POSITION * (1 - value / MAX_AUDIO_VOLUME_DB);
	}
	return (
		UNITY_GAIN_POSITION +
		(1 - UNITY_GAIN_POSITION) * (value / MIN_AUDIO_VOLUME_DB)
	);
}

export function positionToVolumeDb({ position }: { position: number }): number {
	const value = clamp({ value: position, min: 0, max: 1 });
	if (value <= UNITY_GAIN_POSITION) {
		return MAX_AUDIO_VOLUME_DB * (1 - value / UNITY_GAIN_POSITION);
	}
	return (
		MIN_AUDIO_VOLUME_DB *
		((value - UNITY_GAIN_POSITION) / (1 - UNITY_GAIN_POSITION))
	);
}

/** One fade may only use what the other fade leaves of the clip. */
export function clampFadeLength({
	value,
	otherFade,
	durationSeconds,
}: {
	value: number;
	otherFade: number;
	durationSeconds: number;
}): number {
	const room = durationSeconds - Math.max(0, otherFade);
	const max = Math.max(
		0,
		Math.min(AUDIO_KEYFRAME_DEFINITIONS.fadeIn.max, room)
	);
	return clamp({ value, min: 0, max });
}

export function clampFades({
	fadeIn,
	fadeOut,
	durationSeconds,
}: {
	fadeIn: number;
	fadeOut: number;
	durationSeconds: number;
}): { fadeIn: number; fadeOut: number } {
	const safeIn = clampFadeLength({
		value: fadeIn,
		otherFade: 0,
		durationSeconds,
	});
	return {
		fadeIn: safeIn,
		fadeOut: clampFadeLength({
			value: fadeOut,
			otherFade: safeIn,
			durationSeconds,
		}),
	};
}

export function buildClipAudioShape({
	volumeDb,
	fadeIn,
	fadeOut,
	durationSeconds,
	width,
	height,
}: {
	volumeDb: number;
	fadeIn: number;
	fadeOut: number;
	durationSeconds: number;
	width: number;
	height: number;
}) {
	const fades = clampFades({ fadeIn, fadeOut, durationSeconds });
	const toX = (seconds: number) =>
		durationSeconds > 0 ? (seconds / durationSeconds) * width : 0;
	const fadeInX = toX(fades.fadeIn);
	const fadeOutX = width - toX(fades.fadeOut);
	const y = volumeDbToPosition({ db: volumeDb }) * height;
	const startY = fades.fadeIn > 0 ? height : y;
	const endY = fades.fadeOut > 0 ? height : y;
	const shade = [
		fades.fadeIn > 0
			? `M 0 0 L ${fadeInX} 0 L ${fadeInX} ${y} L 0 ${height} Z`
			: "",
		fades.fadeOut > 0
			? `M ${fadeOutX} 0 L ${width} 0 L ${width} ${height} L ${fadeOutX} ${y} Z`
			: "",
	];
	return {
		fadeInX,
		fadeOutX,
		y,
		linePath: `M 0 ${startY} L ${fadeInX} ${y} L ${fadeOutX} ${y} L ${width} ${endY}`,
		shadePath: shade.filter(Boolean).join(" "),
	};
}
