import { describe, expect, it } from "vitest";
import { getVisibleTimeMarkers } from "../timeline-time-markers";

/** Wide enough for the longest label at each zoom, "59.9s" or "1:59:30". */
const ROOM_FOR_A_LABEL_PX = 36;

describe("timeline ruler labels", () => {
	it.each([
		[4, 60],
		[4, 2],
		[1, 2],
		[1, 60],
		[0.5, 4],
		[0.2, 600],
		[0.01, 7200],
	])("leaves room between labels at zoom %s over %s seconds", (zoomLevel, duration) => {
		const labelled = getVisibleTimeMarkers({
			duration,
			zoomLevel,
			scrollLeft: 0,
			width: 2000,
		}).filter((marker) => marker.showLabel);
		expect(labelled[0].time).toBe(0);
		for (let index = 1; index < labelled.length; index++) {
			expect(
				labelled[index].left - labelled[index - 1].left
			).toBeGreaterThanOrEqual(ROOM_FOR_A_LABEL_PX);
		}
	});

	it("labels every tick once there is room", () => {
		const markers = getVisibleTimeMarkers({
			duration: 60,
			zoomLevel: 10,
			scrollLeft: 0,
			width: 1000,
		});
		expect(markers.every((marker) => marker.showLabel)).toBe(true);
	});
});
