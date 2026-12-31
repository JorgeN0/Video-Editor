import type { RefObject } from "react";
import { TIMELINE_CONSTANTS } from "@/constants/timeline-constants";
import { useTimelineViewport } from "@/hooks/timeline/use-timeline-viewport";

/** Seconds between labels once the timeline is zoomed far out. */
const LONG_INTERVALS = [10, 30, 60, 120, 300, 600, 1800, 3600];
const MIN_LABEL_SPACING_PX = 60;
const MIN_TICK_LABEL_SPACING_PX = 36;

function getTimeInterval({
	zoom,
	duration,
}: {
	zoom: number;
	duration: number;
}) {
	const pixelsPerSecond = TIMELINE_CONSTANTS.PIXELS_PER_SECOND * zoom;
	if (duration <= 5) {
		if (pixelsPerSecond >= 100) return 0.1;
		if (pixelsPerSecond >= 50) return 0.25;
		return 0.5;
	}
	if (pixelsPerSecond >= 200) return 0.1;
	if (pixelsPerSecond >= 100) return 0.5;
	if (pixelsPerSecond >= 50) return 1;
	if (pixelsPerSecond >= 25) return 2;
	if (pixelsPerSecond >= 12) return 5;
	const spaced = LONG_INTERVALS.find(
		(interval) => interval * pixelsPerSecond >= MIN_LABEL_SPACING_PX
	);
	return spaced ?? LONG_INTERVALS[LONG_INTERVALS.length - 1];
}

/** How many ticks apart the labels are, so they never run into each other. */
function getLabelEvery({
	interval,
	pixelsPerSecond,
}: {
	interval: number;
	pixelsPerSecond: number;
}) {
	const steps = [0.5, 1, 5, ...LONG_INTERVALS]
		.map((seconds) => Math.round((seconds / interval) * 1000) / 1000)
		.filter((step) => step > 1 && Number.isInteger(step));
	return (
		[1, ...steps].find(
			(step) => step * interval * pixelsPerSecond >= MIN_TICK_LABEL_SPACING_PX
		) ?? 1
	);
}

function formatTime({
	seconds,
	interval,
}: {
	seconds: number;
	interval: number;
}) {
	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	const secs = seconds % 60;
	if (hours > 0) {
		return `${hours}:${minutes.toString().padStart(2, "0")}:${Math.floor(secs).toString().padStart(2, "0")}`;
	}
	if (minutes > 0)
		return `${minutes}:${Math.floor(secs).toString().padStart(2, "0")}`;
	if (interval >= 1) return `${Math.floor(secs)}s`;
	return `${secs.toFixed(interval === 0.25 || interval < 0.1 ? 2 : 1)}s`;
}

export function getVisibleTimeMarkers({
	duration,
	zoomLevel,
	scrollLeft,
	width,
}: {
	duration: number;
	zoomLevel: number;
	scrollLeft: number;
	width: number;
}) {
	if (
		![duration, zoomLevel, scrollLeft, width].every(Number.isFinite) ||
		duration < 0 ||
		zoomLevel <= 0 ||
		width <= 0
	)
		return [];
	const pixelsPerSecond = TIMELINE_CONSTANTS.PIXELS_PER_SECOND * zoomLevel;
	const interval = getTimeInterval({ zoom: zoomLevel, duration });
	const stride = interval * pixelsPerSecond;
	const labelEvery = getLabelEvery({ interval, pixelsPerSecond });
	const overscan = 100;
	const first = Math.max(0, Math.floor((scrollLeft - overscan) / stride));
	const last = Math.min(
		Math.floor(duration / interval + 1e-6),
		Math.ceil((scrollLeft + width + overscan) / stride)
	);
	return Array.from({ length: Math.max(0, last - first + 1) }, (_, offset) => {
		const index = first + offset;
		const time = index * interval;
		return {
			index,
			time,
			left: time * pixelsPerSecond,
			label: formatTime({ seconds: time, interval }),
			showLabel: index % labelEvery === 0,
			main: interval >= 1 || Math.abs(time - Math.round(time)) < 1e-7,
		};
	});
}

export function TimelineTimeMarkers({
	duration,
	zoomLevel,
	scrollContainerRef,
}: {
	duration: number;
	zoomLevel: number;
	scrollContainerRef: RefObject<HTMLDivElement | null>;
}) {
	const viewport = useTimelineViewport({ scrollContainerRef });
	const markers = getVisibleTimeMarkers({ duration, zoomLevel, ...viewport });
	return (
		<>
			{markers.map((marker) => (
				<div
					key={marker.index}
					data-timeline-marker={marker.time}
					className={`absolute top-0 h-4 ${marker.main ? "border-l border-muted-foreground/40" : "border-l border-muted-foreground/20"}`}
					style={{ left: `${marker.left}px` }}
				>
					{marker.showLabel ? (
						<span
							className={`absolute top-1 left-1 text-[0.6rem] ${marker.main ? "text-muted-foreground font-medium" : "text-muted-foreground/70"}`}
						>
							{marker.label}
						</span>
					) : null}
				</div>
			))}
		</>
	);
}
