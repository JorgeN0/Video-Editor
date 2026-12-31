import { describe, expect, it } from "vitest";
import {
	buildClipAudioShape,
	clampFadeLength,
	clampFades,
	positionToVolumeDb,
	UNITY_GAIN_POSITION,
	volumeDbToPosition,
} from "../clip-audio-shape";

describe("volume position", () => {
	it("puts the panel range on the lane with 0 dB a third down", () => {
		expect(volumeDbToPosition({ db: 12 })).toBe(0);
		expect(volumeDbToPosition({ db: 0 })).toBe(UNITY_GAIN_POSITION);
		expect(volumeDbToPosition({ db: -60 })).toBe(1);
	});

	it("round trips dB through a position", () => {
		for (const db of [-60, -24, -6, 0, 3.5, 12]) {
			const position = volumeDbToPosition({ db });
			expect(positionToVolumeDb({ position })).toBeCloseTo(db);
		}
	});

	it("clamps values outside the lane", () => {
		expect(volumeDbToPosition({ db: 40 })).toBe(0);
		expect(positionToVolumeDb({ position: 2 })).toBe(-60);
		expect(positionToVolumeDb({ position: -1 })).toBe(12);
	});
});

describe("fade clamping", () => {
	it("never goes negative or past the room left by the other fade", () => {
		const base = { otherFade: 3, durationSeconds: 8 };
		expect(clampFadeLength({ ...base, value: -2 })).toBe(0);
		expect(clampFadeLength({ ...base, value: 7 })).toBe(5);
		expect(clampFades({ fadeIn: 6, fadeOut: 6, durationSeconds: 8 })).toEqual({
			fadeIn: 6,
			fadeOut: 2,
		});
	});
});

describe("buildClipAudioShape", () => {
	const base = { volumeDb: 0, durationSeconds: 10, width: 100, height: 90 };

	it("draws a flat line without fades", () => {
		const shape = buildClipAudioShape({ ...base, fadeIn: 0, fadeOut: 0 });
		expect(shape.linePath).toBe("M 0 30 L 0 30 L 100 30 L 100 30");
		expect(shape.shadePath).toBe("");
	});

	it("ramps from and to silence with shading above the ramps", () => {
		const shape = buildClipAudioShape({ ...base, fadeIn: 2, fadeOut: 1 });
		expect(shape.linePath).toBe("M 0 90 L 20 30 L 90 30 L 100 90");
		expect(shape.shadePath).toBe(
			"M 0 0 L 20 0 L 20 30 L 0 90 Z M 90 0 L 100 0 L 100 90 L 90 30 Z"
		);
	});
});
