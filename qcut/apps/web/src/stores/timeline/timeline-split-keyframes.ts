import { curveShapeAtFrame } from "@/lib/color/color-curve-keyframes";
import {
	interpolateNumber,
	type Keyframe,
} from "@/lib/remotion/keyframe-converter";
import type {
	ColorCurveShapeKeyframe,
	StickerElement,
	TimelineElement,
} from "@/types/timeline";

interface SliceableKeyframe {
	id: string;
	frame: number;
	easing?: string;
	value?: unknown;
	points?: unknown;
}

type KeyframeMap = Record<string, SliceableKeyframe[] | undefined>;
type Side = "left" | "right";

/** A cut eased segment is baked to this many linear keys, so its curve holds. */
const MAX_SAMPLES = 96;

function valueAt(keyframes: SliceableKeyframe[], frame: number) {
	return keyframes[0].points
		? {
				points: curveShapeAtFrame({
					base: [],
					keyframes: keyframes as unknown as ColorCurveShapeKeyframe[],
					frame,
				}),
			}
		: { value: interpolateNumber(keyframes as unknown as Keyframe[], frame) };
}

function sliceTrack({
	keyframes,
	cutFrame,
	side,
}: {
	keyframes: SliceableKeyframe[];
	cutFrame: number;
	side: Side;
}): SliceableKeyframe[] {
	const sorted = [...keyframes].sort((a, b) => a.frame - b.frame);
	if (sorted.length === 0) return sorted;
	// Nothing lies past the cut, so the left piece plays unchanged.
	if (side === "left" && sorted.at(-1)!.frame <= cutFrame) return keyframes;

	const nextIndex = sorted.findIndex((key) => key.frame >= cutFrame);
	const next = sorted[nextIndex] ?? sorted.at(-1)!;
	const previous = nextIndex > 0 ? sorted[nextIndex - 1] : undefined;
	const eased =
		previous !== undefined &&
		next.frame > cutFrame &&
		(next.easing ?? "linear") !== "linear";

	const sample = (frame: number): SliceableKeyframe => ({
		...next,
		id: `${next.id}-cut-${frame}`,
		frame,
		...(eased ? { easing: "linear" } : {}),
		...valueAt(sorted, frame),
	});
	const boundary =
		sorted.find((key) => key.frame === cutFrame) ?? sample(cutFrame);

	const samples: SliceableKeyframe[] = [];
	if (eased) {
		const from = side === "left" ? previous.frame : cutFrame;
		const to = side === "left" ? cutFrame : next.frame;
		const count = Math.min(to - from, MAX_SAMPLES);
		for (let index = 1; index < count; index += 1) {
			samples.push(sample(Math.round(from + ((to - from) * index) / count)));
		}
	}

	if (side === "left") {
		return [
			...sorted.filter((key) => key.frame < cutFrame),
			...samples,
			boundary,
		];
	}
	return [
		boundary,
		...samples,
		...sorted
			.filter((key) => key.frame > cutFrame)
			.map((key) =>
				eased && key === next ? { ...key, easing: "linear" } : key
			),
	].map((key) => ({ ...key, frame: key.frame - cutFrame }));
}

/** Slices `owner.keyframes` (and curve shapes) without touching other fields. */
function sliceOwner<T>(owner: T, cutFrame: number, side: Side): T {
	if (!owner) return owner;
	const sliced = { ...owner } as Record<string, unknown>;
	for (const field of ["keyframes", "curveShapeKeyframes"]) {
		const map = sliced[field] as KeyframeMap | undefined;
		if (!map) continue;
		sliced[field] = Object.fromEntries(
			Object.entries(map).map(([property, keyframes]) => [
				property,
				keyframes && sliceTrack({ keyframes, cutFrame, side }),
			])
		);
	}
	return sliced as T;
}

/**
 * Keyframe frames count from the clip's visible start (the resolvers ignore
 * trim and speed), so each half of a cut needs its own slice. Stickers have
 * their own slicer.
 *
 * The result also carries audio, color, chromaKey and mask updates when the
 * element has them; it is typed as `keyframes` only so callers can spread it
 * onto any element type.
 */
export function getSplitKeyframeUpdates({
	element,
	cutFrame,
	side,
}: {
	element: TimelineElement;
	cutFrame: number;
	side: Side;
}): Partial<Pick<StickerElement, "keyframes">> {
	if (element.type === "sticker") return {};
	const source = element as unknown as Record<string, unknown>;
	const updates: Record<string, unknown> = {};
	if (source.keyframes) {
		updates.keyframes = sliceOwner(source, cutFrame, side).keyframes;
	}
	for (const field of ["audio", "chromaKey", "color", "mask"]) {
		if (source[field]) {
			updates[field] = sliceOwner(source[field], cutFrame, side);
		}
	}
	if (Array.isArray(source.masks)) {
		updates.masks = source.masks.map((mask) =>
			sliceOwner(mask, cutFrame, side)
		);
	}
	return updates as Partial<Pick<StickerElement, "keyframes">>;
}
