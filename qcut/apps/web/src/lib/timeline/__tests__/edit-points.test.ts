import { describe, expect, it } from "vitest";
import { TIMELINE_CONSTANTS } from "@/constants/timeline-constants";
import { MIN_TIMELINE_ZOOM } from "@/hooks/timeline/use-timeline-zoom";
import type { MediaElement, TimelineTrack } from "@/types/timeline";
import {
	findAdjacentEditPoint,
	findAdjacentTime,
	findClipsAtTime,
	isInsideClip,
	MAX_FIT_ZOOM,
	resolveFitZoom,
	resolveRazorTime,
} from "../edit-points";

const FPS = 30;

function clip(overrides: Partial<MediaElement> = {}): MediaElement {
	return {
		id: "clip",
		type: "media",
		name: "Clip",
		mediaId: "media",
		startTime: 0,
		duration: 10,
		trimStart: 0,
		trimEnd: 0,
		...overrides,
	};
}

function track(overrides: Partial<TimelineTrack> = {}): TimelineTrack {
	return {
		id: "track",
		name: "Track",
		type: "media",
		elements: [clip()],
		...overrides,
	};
}

describe("isInsideClip", () => {
	it("excludes both edges, where a cut would leave nothing", () => {
		const element = clip({ startTime: 2 });
		expect(isInsideClip({ element, time: 2 })).toBe(false);
		expect(isInsideClip({ element, time: 7 })).toBe(true);
		expect(isInsideClip({ element, time: 12 })).toBe(false);
	});

	it("uses the played length of a sped-up clip", () => {
		const element = clip({ playbackRate: 2 });
		expect(isInsideClip({ element, time: 4 })).toBe(true);
		expect(isInsideClip({ element, time: 6 })).toBe(false);
	});
});

describe("resolveRazorTime", () => {
	const element = clip();
	const base = {
		element,
		tracks: [track({ elements: [element] })],
		zoomLevel: 1,
		fps: FPS,
		snappingEnabled: true,
		playheadTime: 5,
	};

	it("snaps to the playhead when it is close", () => {
		expect(resolveRazorTime({ ...base, pointerTime: 5.05 })).toBe(5);
	});

	it("snaps to the nearest frame when snapping is off", () => {
		const time = resolveRazorTime({
			...base,
			snappingEnabled: false,
			pointerTime: 5.05,
		});
		expect(time).toBeCloseTo(Math.round(5.05 * FPS) / FPS);
	});

	it("still cuts close to the clip's own edge", () => {
		const time = resolveRazorTime({ ...base, pointerTime: 0.06 });
		expect(time).toBeCloseTo(2 / FPS);
	});

	it("returns null when the cut would fall on an edge", () => {
		expect(resolveRazorTime({ ...base, pointerTime: 0 })).toBeNull();
		expect(resolveRazorTime({ ...base, pointerTime: 10 })).toBeNull();
	});
});

describe("findClipsAtTime", () => {
	it("skips locked tracks and clips that are not under the time", () => {
		const tracks = [
			track({ id: "a", elements: [clip({ id: "a1" })] }),
			track({ id: "b", locked: true, elements: [clip({ id: "b1" })] }),
			track({ id: "c", elements: [clip({ id: "c1", startTime: 8 })] }),
		];
		expect(findClipsAtTime({ tracks, time: 5 })).toEqual([
			{ trackId: "a", elementId: "a1" },
		]);
	});
});

describe("findAdjacentEditPoint", () => {
	const tracks = [
		track({
			elements: [
				clip({ id: "one", startTime: 1, duration: 3 }),
				clip({ id: "two", startTime: 6, duration: 2 }),
			],
		}),
	];
	const find = (time: number, direction: "next" | "previous") =>
		findAdjacentEditPoint({ tracks, time, direction, fps: FPS });

	it("steps through clip starts and ends", () => {
		expect(find(0, "next")).toBe(1);
		expect(find(1, "next")).toBe(4);
		expect(find(4, "next")).toBe(6);
		expect(find(8, "previous")).toBe(6);
	});

	it("does not stick to a cut it is already standing on", () => {
		expect(find(3.9999, "next")).toBe(6);
		expect(find(4.0001, "previous")).toBe(1);
	});

	it("goes to the beginning before the first cut and stops at the ends", () => {
		expect(find(1, "previous")).toBe(0);
		expect(find(0, "previous")).toBeNull();
		expect(find(8, "next")).toBeNull();
	});
});

describe("findAdjacentTime", () => {
	it("finds the closest marker on either side, in any order", () => {
		const times = [9, 2, 5];
		const find = (time: number, direction: "next" | "previous") =>
			findAdjacentTime({ times, time, direction, fps: FPS });
		expect(find(2, "next")).toBe(5);
		expect(find(9, "previous")).toBe(5);
		expect(find(9, "next")).toBeNull();
		expect(find(2, "previous")).toBeNull();
	});
});

describe("resolveFitZoom", () => {
	it("fits the whole project inside the window", () => {
		const zoom = resolveFitZoom({ contentDuration: 60, viewportWidth: 1000 });
		const width = 60 * TIMELINE_CONSTANTS.PIXELS_PER_SECOND * (zoom ?? 0);
		expect(width).toBeLessThan(1000);
		expect(width).toBeGreaterThan(900);
	});

	it("stays inside the zoom limits", () => {
		expect(resolveFitZoom({ contentDuration: 0.5, viewportWidth: 2000 })).toBe(
			MAX_FIT_ZOOM
		);
		expect(
			resolveFitZoom({ contentDuration: 1_000_000, viewportWidth: 500 })
		).toBe(MIN_TIMELINE_ZOOM);
	});

	it("does nothing without content or room", () => {
		expect(
			resolveFitZoom({ contentDuration: 0, viewportWidth: 1000 })
		).toBeNull();
		expect(resolveFitZoom({ contentDuration: 5, viewportWidth: 0 })).toBeNull();
	});
});
