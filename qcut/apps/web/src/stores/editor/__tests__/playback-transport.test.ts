import {
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import {
	getPlayheadTime,
	PLAYBACK_SPEED_LIMITS,
	usePlaybackStore,
} from "@/stores/editor/playback-store";
import { useShuttleStore } from "@/stores/editor/shuttle-store";
import { useProjectStore } from "@/stores/project-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";

const CONTENT_SECONDS = 2;
const playback = () => usePlaybackStore.getState();
const shuttle = () => useShuttleStore.getState();

beforeAll(async () => {
	await vi.dynamicImportSettled();
});

beforeEach(() => {
	vi.useFakeTimers();
	useProjectStore.setState({
		activeProject: { id: "project", fps: 30 } as ReturnType<
			typeof useProjectStore.getState
		>["activeProject"],
	});
	useTimelineStore.getState().restoreTracks([
		{
			id: "track",
			name: "Track",
			type: "media",
			elements: [
				{
					id: "clip",
					type: "media",
					name: "Clip",
					mediaId: "media",
					startTime: 0,
					duration: CONTENT_SECONDS,
					trimStart: 0,
					trimEnd: 0,
				},
			],
		},
	]);
	usePlaybackStore.setState({
		currentTime: 0,
		duration: 60,
		isPlaying: false,
		loopEnabled: false,
		speed: 1,
	});
});

afterEach(() => {
	shuttle().stop();
	useTimelineStore.getState().clearTimeline();
	vi.useRealTimers();
});

describe("playback at the end of the project", () => {
	it("stops on the last frame, then starts over", async () => {
		playback().play();
		await vi.advanceTimersByTimeAsync(2500);
		expect(playback().isPlaying).toBe(false);
		expect(playback().currentTime).toBeCloseTo(CONTENT_SECONDS - 1 / 30);

		playback().play();
		expect(playback().currentTime).toBe(0);
		expect(playback().isPlaying).toBe(true);
	});

	it("keeps playing from the start while looping", async () => {
		playback().toggleLoop();
		playback().play();
		await vi.advanceTimersByTimeAsync(2500);
		expect(playback().isPlaying).toBe(true);
		playback().pause();
		expect(playback().currentTime).toBeGreaterThan(0.3);
		expect(playback().currentTime).toBeLessThan(0.7);
	});

	it("plays from the middle where it is", () => {
		playback().seek(1);
		playback().play();
		expect(playback().currentTime).toBe(1);
	});
});

describe("J-K-L shuttle", () => {
	it("speeds up with each L and restores the chosen speed on stop", () => {
		playback().setSpeed(0.5);
		shuttle().forward();
		expect(playback()).toMatchObject({ isPlaying: true, speed: 0.5 });
		shuttle().forward();
		expect(playback().speed).toBe(1);
		shuttle().forward();
		shuttle().forward();
		shuttle().forward();
		expect(playback().speed).toBe(PLAYBACK_SPEED_LIMITS.max);

		shuttle().stop();
		expect(playback()).toMatchObject({ isPlaying: false, speed: 0.5 });
		expect(shuttle().rate).toBe(0);
	});

	it("runs backwards, faster with each J, and stops at the start", async () => {
		playback().seek(1.9);
		shuttle().backward();
		expect(shuttle().rate).toBe(-1);
		await vi.advanceTimersByTimeAsync(800);
		expect(playback().currentTime).toBeCloseTo(1.1, 1);
		shuttle().backward();
		expect(shuttle().rate).toBe(-2);
		await vi.advanceTimersByTimeAsync(800);
		expect(playback().currentTime).toBe(0);
		expect(shuttle().rate).toBe(0);
	});

	it("turns around from playing forward, and back", async () => {
		shuttle().forward();
		await vi.advanceTimersByTimeAsync(1000);
		shuttle().backward();
		expect(playback().isPlaying).toBe(false);
		expect(shuttle().rate).toBe(-1);
		shuttle().forward();
		expect(playback().isPlaying).toBe(true);
		const { currentTime } = playback();
		await vi.advanceTimersByTimeAsync(500);
		playback().pause();
		expect(playback().currentTime).toBeGreaterThan(currentTime);
		expect(shuttle().rate).toBe(0);
	});
});

describe("getPlayheadTime", () => {
	it("follows playback, while the store keeps the time it started at", async () => {
		playback().seek(0.5);
		playback().play();
		await vi.advanceTimersByTimeAsync(1000);
		expect(playback().currentTime).toBe(0.5);
		expect(getPlayheadTime()).toBeCloseTo(1.5, 1);
		playback().pause();
		expect(getPlayheadTime()).toBe(playback().currentTime);
	});
});
