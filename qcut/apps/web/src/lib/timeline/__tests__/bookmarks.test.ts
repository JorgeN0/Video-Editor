import { describe, expect, it } from "vitest";
import {
	findBookmarkDetail,
	withBookmarkDetail,
	withoutBookmarkDetail,
} from "../bookmarks";

describe("marker names and colours", () => {
	it("keeps the name when only the colour changes", () => {
		const named = withBookmarkDetail({ time: 2, changes: { name: "Intro" } });
		const coloured = withBookmarkDetail({
			details: named,
			time: 2,
			changes: { color: "red" },
		});
		expect(coloured).toEqual([{ time: 2, name: "Intro", color: "red" }]);
	});

	it("matches a marker despite floating-point rounding and keeps time order", () => {
		const details = withBookmarkDetail({
			details: [{ time: 0.1 + 0.2, name: "Late" }],
			time: 0.1,
			changes: { name: "Early" },
		});
		expect(details.map(({ name }) => name)).toEqual(["Early", "Late"]);
		expect(findBookmarkDetail({ details, time: 0.3 })?.name).toBe("Late");
	});

	it("removes only the marker at that time", () => {
		const details = [
			{ time: 1, name: "A" },
			{ time: 2, name: "B" },
		];
		expect(withoutBookmarkDetail({ details, time: 1 })).toEqual([details[1]]);
		expect(withoutBookmarkDetail({ time: 1 })).toEqual([]);
	});
});
