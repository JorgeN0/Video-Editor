import type { EffectInstance } from "@qcut/editor-core";
import { describe, expect, it } from "vitest";
import type { ActiveElement } from "@/components/editor/preview-panel/types";
import { DEFAULT_MEDIA_COLOR_SETTINGS } from "@/lib/color/color-properties";
import { buildAdjustmentCssFilter } from "@/lib/effects/adjustment-layer";
import type {
	AdjustmentElement,
	MediaElement,
	TimelineTrack,
} from "@/types/timeline";
import { hasLookAtTime, stripEffectLooks, stripLooks } from "../look-free";

const base = { startTime: 0, duration: 4, trimStart: 0, trimEnd: 0 };

const lut = {
	...DEFAULT_MEDIA_COLOR_SETTINGS.lut,
	enabled: true,
};

const media: MediaElement = {
	...base,
	id: "clip",
	name: "Clip",
	type: "media",
	mediaId: "source",
	x: 12,
	scaleX: 2,
	color: { ...DEFAULT_MEDIA_COLOR_SETTINGS, lut },
};

const adjustment: AdjustmentElement = {
	...base,
	id: "adjust",
	name: "Adjust",
	type: "adjustment",
	color: { ...DEFAULT_MEDIA_COLOR_SETTINGS, lut },
	opacity: 0.5,
};

const active = (element: ActiveElement["element"]): ActiveElement => ({
	element,
	track: { id: "track", name: "Track", type: "media", elements: [element] },
	mediaItem: null,
});

const look = ({ element }: { element: ActiveElement["element"] }) =>
	hasLookAtTime({
		tracks: [active(element).track as TimelineTrack],
		effectsByElementId: new Map(),
		currentTime: 1,
		fps: 30,
	});

describe("stripLooks", () => {
	it("removes the looks and keeps framing, without touching the source", () => {
		const [clip, layer] = stripLooks({
			activeElements: [active(media), active(adjustment)],
		});

		expect(clip.element).toMatchObject({ x: 12, scaleX: 2 });
		expect(look({ element: clip.element })).toBe(false);
		expect(layer.element).toMatchObject({ id: "adjust", opacity: 1 });
		expect(
			buildAdjustmentCssFilter({
				element: layer.element as AdjustmentElement,
				currentTime: 1,
			})
		).toBe("");
		expect(media.color?.lut.enabled).toBe(true);
		expect(look({ element: media })).toBe(true);
		expect(look({ element: adjustment })).toBe(true);
	});

	it("drops grade-only masks and keeps the picture's own masks", () => {
		const [clip] = stripLooks({
			activeElements: [
				active({
					...media,
					masks: [{ id: "grade" }, { id: "shape" }] as MediaElement["masks"],
					color: {
						...DEFAULT_MEDIA_COLOR_SETTINGS,
						mask: { enabled: true, maskIds: ["grade"], invert: false },
					},
				}),
			],
		});

		expect((clip.element as MediaElement).masks).toEqual([{ id: "shape" }]);
	});

	it("keeps effect sound but no effect picture", () => {
		const audioCompanions = [{ effectId: "a" }] as never;
		const stripped = stripEffectLooks({
			renderingByElementId: new Map([
				[
					"clip",
					{ filterStyle: "blur(2px)", hasEffects: true, audioCompanions },
				],
			]),
		});

		expect(stripped.get("clip")).toEqual({
			filterStyle: "",
			hasEffects: false,
			audioCompanions,
		});
	});

	it("only counts looks under the playhead", () => {
		expect(look({ element: { ...media, startTime: 2 } })).toBe(false);
		expect(
			hasLookAtTime({
				tracks: [active({ ...media, color: undefined }).track],
				effectsByElementId: new Map([
					["clip", [{ enabled: true } as EffectInstance]],
				]),
				currentTime: 1,
				fps: 30,
			})
		).toBe(true);
	});
});
