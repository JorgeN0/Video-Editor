import { describe, expect, it } from "vitest";
import type { TimelineElement, TimelineTrack } from "@/types/timeline";
import { resolveRightSplitGroupId } from "../timeline-group-operations";

const clip = (id: string, groupId: string) =>
	({
		id,
		type: "media",
		name: id,
		mediaId: id,
		startTime: 0,
		duration: 1000,
		trimStart: 0,
		trimEnd: 0,
		groupId,
	}) as TimelineElement;

describe("group ids after many cuts", () => {
	it("stay short however often a linked pair is cut", () => {
		let groupId = "pair";
		for (let cut = 1; cut <= 200; cut += 1) {
			const video = clip("video", groupId);
			const audio = clip("audio", groupId);
			const tracks = [
				{ id: "v", name: "v", type: "media", elements: [video] },
				{ id: "a", name: "a", type: "audio", elements: [audio] },
			] as unknown as TimelineTrack[];
			const next = resolveRightSplitGroupId({
				tracks,
				element: video,
				splitTime: cut,
				splitWithIds: ["video", "audio"],
			});
			expect(next).toBeTruthy();
			expect(next).not.toBe(groupId);
			groupId = next as string;
		}
		expect(groupId.length).toBeLessThan(60);
	});
});
