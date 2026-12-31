import { useEffect, useState } from "react";
import { usePlaybackStore } from "@/stores/editor/playback-store";

/**
 * The playhead time for display. While playing, the store keeps the time at
 * which playback began, so the clock's own events have to be followed.
 */
export function usePlaybackTime({
	pausedTime,
	everyMs = 0,
}: {
	/** Shown while paused, when it may differ from the playhead (hovering). */
	pausedTime: number;
	/** Shortest time between updates; 0 follows every frame. */
	everyMs?: number;
}): number {
	const isPlaying = usePlaybackStore((state) => state.isPlaying);
	const [playingTime, setPlayingTime] = useState<number | null>(null);

	useEffect(() => {
		if (!isPlaying) return;
		let lastUpdate = Number.NEGATIVE_INFINITY;
		const follow = (event: Event) => {
			const now = performance.now();
			if (now - lastUpdate < everyMs) return;
			lastUpdate = now;
			setPlayingTime((event as CustomEvent<{ time: number }>).detail.time);
		};
		window.addEventListener("playback-update", follow);
		return () => {
			window.removeEventListener("playback-update", follow);
			setPlayingTime(null);
		};
	}, [isPlaying, everyMs]);

	return isPlaying ? (playingTime ?? pausedTime) : pausedTime;
}
