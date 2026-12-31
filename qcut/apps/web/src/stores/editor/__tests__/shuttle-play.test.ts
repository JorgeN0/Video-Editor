import { beforeAll, describe, expect, it, vi } from "vitest";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useShuttleStore } from "@/stores/editor/shuttle-store";

beforeAll(async () => {
	await vi.dynamicImportSettled();
});

describe("shuttle and the play button", () => {
	it("drops the reverse rate when normal playback starts", () => {
		usePlaybackStore.setState({ currentTime: 5, duration: 60 });
		useShuttleStore.getState().backward();
		usePlaybackStore.getState().play();

		expect(useShuttleStore.getState().rate).toBe(0);
		usePlaybackStore.getState().pause();
	});
});
