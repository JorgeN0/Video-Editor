/**
 * J-K-L shuttle, the transport every professional editor shares: L plays and
 * speeds up with each press, J plays backwards and speeds up with each press,
 * K stops.
 *
 * Forward uses normal playback at a higher speed. Browsers cannot play video
 * backwards, so reverse steps the playhead back in real time, without sound.
 */

import { create } from "zustand";
import { usePlaybackStore } from "./playback-store";

export const SHUTTLE_SPEEDS = [1, 2, 4] as const;
/** Fast enough to read as motion, slow enough for the decoder to keep up. */
const REVERSE_STEP_MS = 80;

interface ShuttleState {
	/** Signed speed while shuttling; 0 when the shuttle is not in charge. */
	rate: number;
	forward: () => void;
	backward: () => void;
	stop: () => void;
}

const nextShuttleSpeed = ({ current }: { current: number }): number =>
	SHUTTLE_SPEEDS.find((speed) => speed > current) ??
	SHUTTLE_SPEEDS[SHUTTLE_SPEEDS.length - 1];

let reverseTimer: ReturnType<typeof setInterval> | null = null;
/** The speed picked in the player menu, put back when the shuttle ends. */
let speedBeforeShuttle: number | null = null;

const clearReverseTimer = () => {
	if (reverseTimer === null) return;
	clearInterval(reverseTimer);
	reverseTimer = null;
};

export const useShuttleStore = create<ShuttleState>((set, get) => ({
	rate: 0,

	forward: () => {
		const playback = usePlaybackStore.getState();
		if (!playback.isPlaying) {
			clearReverseTimer();
			playback.play();
			set({ rate: usePlaybackStore.getState().speed });
			return;
		}
		if (speedBeforeShuttle === null) speedBeforeShuttle = playback.speed;
		const speed = nextShuttleSpeed({ current: playback.speed });
		playback.setSpeed(speed);
		set({ rate: speed });
	},

	backward: () => {
		if (usePlaybackStore.getState().isPlaying) {
			usePlaybackStore.getState().pause();
		}
		const { rate } = get();
		const speed = nextShuttleSpeed({ current: rate < 0 ? -rate : 0 });
		set({ rate: -speed });
		if (reverseTimer !== null) return;

		let lastStep = performance.now();
		reverseTimer = setInterval(() => {
			const now = performance.now();
			const elapsed = (now - lastStep) / 1000;
			lastStep = now;
			const { currentTime, seek } = usePlaybackStore.getState();
			const time = Math.max(0, currentTime + elapsed * get().rate);
			seek(time);
			if (time <= 0) get().stop();
		}, REVERSE_STEP_MS);
	},

	stop: () => {
		clearReverseTimer();
		if (usePlaybackStore.getState().isPlaying) {
			usePlaybackStore.getState().pause();
		}
		set({ rate: 0 });
	},
}));

// Playback can start or stop from anywhere (Space, the play button, reaching
// the end), so the shuttle follows those events instead of assuming it is the
// only one in control.
if (typeof window !== "undefined") {
	window.addEventListener("playback-play", () => {
		clearReverseTimer();
		// A reverse rate left over would mislabel forward playback.
		if (useShuttleStore.getState().rate < 0) {
			useShuttleStore.setState({ rate: 0 });
		}
	});
	window.addEventListener("playback-pause", () => {
		if (speedBeforeShuttle !== null) {
			usePlaybackStore.getState().setSpeed(speedBeforeShuttle);
			speedBeforeShuttle = null;
		}
		if (reverseTimer === null && useShuttleStore.getState().rate !== 0) {
			useShuttleStore.setState({ rate: 0 });
		}
	});
}
