import { describe, expect, it } from "vitest";
import type { TimelineHistorySnapshot } from "@/stores/timeline/timeline-history";
import type { TimelineElement, TimelineTrack } from "@/types/timeline";
import {
	buildHistoryEntries,
	describeTimelineChange,
} from "../describe-history";

const clip = (id: string, patch: object = {}): TimelineElement =>
	({
		id,
		type: "media",
		mediaId: "m",
		name: id,
		startTime: 0,
		duration: 10,
		trimStart: 0,
		trimEnd: 0,
		...patch,
	}) as TimelineElement;

const text = (patch: object = {}) =>
	clip("t", { type: "text", content: "a", fontSize: 20, x: 0, ...patch });

const track = (
	elements: TimelineElement[] = [],
	patch: Partial<TimelineTrack> = {}
): TimelineTrack => ({
	id: "v1",
	name: "Main",
	type: "media",
	elements,
	...patch,
});

const describeChange = (before: TimelineTrack[], after: TimelineTrack[]) =>
	describeTimelineChange({ before, after });

const base = [track([clip("a")])];
const changed = (patch: object) => [track([clip("a", patch)])];
const left = clip("a", { name: "a (left)", trimEnd: 6 });
const right = clip("b", { name: "a (right)", startTime: 4, trimStart: 4 });

describe("describeTimelineChange", () => {
	it("reports none, ignoring undefined fields", () => {
		expect(describeChange(base, changed({ hidden: undefined }))).toEqual({
			key: "none",
			count: 0,
		});
	});

	it("reports added and removed tracks", () => {
		const two = [...base, track([], { id: "v2", name: "Two" })];
		expect(describeChange(base, two)).toEqual({
			key: "addTrack",
			count: 1,
			name: "Two",
		});
		expect(describeChange(two, base).key).toBe("removeTrack");
	});

	it("reports added and removed clips, naming only a single one", () => {
		const two = [track([clip("a"), clip("b", { startTime: 10 })])];
		expect(describeChange(base, two)).toEqual({
			key: "addClip",
			count: 1,
			name: "b",
		});
		expect(describeChange(two, [track()])).toEqual({
			key: "removeClip",
			count: 2,
		});
	});

	it("reports a split, whichever piece keeps the id", () => {
		expect(describeChange(base, [track([left, right])])).toEqual({
			key: "split",
			count: 1,
			name: "a",
		});
		const swapped = [
			track([
				{ ...left, id: "b" },
				{ ...right, id: "a" },
			]),
		];
		expect(describeChange(base, swapped).key).toBe("split");
	});

	it("does not call a trim plus an unrelated clip a split", () => {
		const after = [track([left, clip("b", { startTime: 20 })])];
		expect(describeChange(base, after).key).toBe("addClip");
	});

	it("reports move by time or by track", () => {
		expect(describeChange(base, changed({ startTime: 3 })).key).toBe("move");
		const two = [track([clip("a")]), track([], { id: "v2" })];
		const moved = [track(), track([clip("a")], { id: "v2" })];
		expect(describeChange(two, moved).key).toBe("move");
	});

	it("reports trim even when the start time also changes", () => {
		const after = changed({ startTime: 2, trimStart: 2 });
		expect(describeChange(base, after).key).toBe("trim");
	});

	it("reports audio changes on clips and tracks", () => {
		for (const patch of [{ volume: 0.5 }, { audio: { pan: 1 } }]) {
			expect(describeChange(base, changed(patch)).key).toBe("audio");
		}
		const mixed = [track([clip("a")], { audio: { gainDb: 3 } as never })];
		expect(describeChange(base, mixed).key).toBe("audio");
	});

	it("separates text styling from other adjustments", () => {
		const before = [track([text()])];
		expect(describeChange(before, [track([text({ content: "b" })])]).key).toBe(
			"text"
		);
		expect(describeChange(before, [track([text({ x: 5 })])]).key).toBe(
			"adjust"
		);
		expect(describeChange(base, changed({ opacity: 0.5 })).key).toBe("adjust");
	});

	it("reports transition and track changes", () => {
		const withTransition = [
			track([clip("a")], { transitions: [{ id: "x" } as never] }),
		];
		expect(describeChange(base, withTransition).key).toBe("transition");
		expect(
			describeChange(base, [track([clip("a")], { locked: true })]).key
		).toBe("track");
		const two = [track(), track([], { id: "v2" })];
		expect(describeChange(two, [two[1], two[0]]).key).toBe("track");
	});

	it("applies the priority order", () => {
		const extra = track([], { id: "v2" });
		const splitAndAdd = [
			track([left, right, clip("c", { startTime: 30 })]),
			extra,
		];
		expect(describeChange(base, splitAndAdd).key).toBe("split");
		const addAndTrack = [track([clip("a"), clip("c")]), extra];
		expect(describeChange(base, addAndTrack).key).toBe("addClip");
		expect(describeChange(base, [...changed({ trimEnd: 1 }), extra]).key).toBe(
			"addTrack"
		);
		const trimAndMove = [
			track([clip("a", { trimEnd: 1 }), clip("c", { startTime: 20 })]),
		];
		const pair = [track([clip("a"), clip("c", { startTime: 12 })])];
		expect(describeChange(pair, trimAndMove).key).toBe("trim");
		expect(describeChange(base, changed({ startTime: 1, volume: 0 })).key).toBe(
			"move"
		);
		expect(describeChange(base, changed({ volume: 0, opacity: 0 })).key).toBe(
			"audio"
		);
		expect(
			describeChange(base, [track([clip("a", { opacity: 0 })], { height: 9 })])
				.key
		).toBe("adjust");
	});
});

const snapshot = (tracks: TimelineTrack[]): TimelineHistorySnapshot => ({
	tracks,
	selectedElements: [],
	selectedTransition: null,
	playheadTime: 0,
});

describe("buildHistoryEntries", () => {
	const s0 = [track()];
	const s1 = base;
	const s2 = changed({ startTime: 3 });
	const s3 = changed({ startTime: 3, volume: 0 });

	it("labels each state with the edit that produced it", () => {
		const entries = buildHistoryEntries({
			history: [snapshot(s0)],
			current: s1,
			// The last redo item is the next one to apply.
			redoStack: [snapshot(s3), snapshot(s2)],
		});
		expect(
			entries.map(({ state, steps, change }) => [state, steps, change.key])
		).toEqual([
			["undone", 2, "audio"],
			["undone", 1, "move"],
			["current", 0, "addClip"],
			["done", -1, "open"],
		]);
	});

	it("keeps only the window around the current state", () => {
		const entries = buildHistoryEntries({
			history: [snapshot(s0), snapshot(s1)],
			current: s2,
			redoStack: [snapshot(s3)],
			limit: 2,
		});
		expect(entries.map((entry) => entry.steps)).toEqual([0, -1]);
	});
});
