import { beforeEach, describe, expect, it } from "vitest";
import { useTimelineStore } from "../timeline-store";
import { normalizeLoadedTracks } from "../timeline-store-normalization";
import type { TimelineTrack } from "@/types/timeline";

const track: TimelineTrack = {
	id: "audio-track",
	name: "Audio Track",
	type: "audio",
	elements: [],
};

describe("renameTrack", () => {
	beforeEach(() => {
		useTimelineStore.setState({ _tracks: [track], history: [], redoStack: [] });
	});

	it("is one undo step and survives a save and reload", () => {
		useTimelineStore.getState().renameTrack(track.id, "Voice");

		expect(useTimelineStore.getState().history).toHaveLength(1);
		const reloaded = normalizeLoadedTracks({
			tracks: JSON.parse(JSON.stringify(useTimelineStore.getState()._tracks)),
		});
		expect(reloaded.find(({ id }) => id === track.id)?.name).toBe("Voice");
	});

	it("records nothing when the name is unchanged or empty", () => {
		useTimelineStore.getState().renameTrack(track.id, "Audio Track");
		useTimelineStore.getState().renameTrack(track.id, "  ");

		expect(useTimelineStore.getState().history).toHaveLength(0);
	});
});
