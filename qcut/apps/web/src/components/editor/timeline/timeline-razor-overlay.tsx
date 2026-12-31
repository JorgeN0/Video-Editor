import { useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { getTimelineElementDuration } from "@/lib/timeline";
import { splitAllTracksAt } from "@/lib/timeline/edit-commands";
import { isInsideClip, resolveRazorTime } from "@/lib/timeline/edit-points";
import { useTranslation } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { getPlayheadTime } from "@/stores/editor/playback-store";
import { useProjectStore } from "@/stores/project-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import type { TimelineElement, TimelineTrack } from "@/types/timeline";

const DEFAULT_FPS = 30;

interface TimelineRazorOverlayProps {
	element: TimelineElement;
	track: TimelineTrack;
	zoomLevel: number;
}

const stopGesture = (event: ReactMouseEvent) => {
	event.stopPropagation();
};

/**
 * Covers a clip while the razor tool is active: shows where the cut will fall
 * and makes it on click. Shift+click cuts every unlocked track at that point.
 */
export function TimelineRazorOverlay({
	element,
	track,
	zoomLevel,
}: TimelineRazorOverlayProps) {
	const { t } = useTranslation();
	const [cutTime, setCutTime] = useState<number | null>(null);
	const duration = getTimelineElementDuration({ element });
	const isLocked = track.locked === true;

	const resolveTime = (event: ReactMouseEvent<HTMLElement>) => {
		const currentTime = getPlayheadTime();
		// A click made with the keyboard has no pointer position: cut at the
		// playhead, like the split button does.
		if (event.type === "click" && event.detail === 0) {
			const fps = useProjectStore.getState().activeProject?.fps ?? DEFAULT_FPS;
			return isInsideClip({ element, time: currentTime, fps })
				? currentTime
				: null;
		}
		const { left, width } = event.currentTarget.getBoundingClientRect();
		if (width <= 0) return null;
		const { activeProject } = useProjectStore.getState();
		const { tracks, snappingEnabled } = useTimelineStore.getState();
		return resolveRazorTime({
			element,
			pointerTime:
				element.startTime + ((event.clientX - left) / width) * duration,
			tracks,
			zoomLevel,
			fps: activeProject?.fps ?? DEFAULT_FPS,
			snappingEnabled,
			playheadTime: currentTime,
			bookmarks: activeProject?.bookmarks,
		});
	};

	const handleClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
		event.stopPropagation();
		const time = resolveTime(event);
		setCutTime(null);
		if (time === null) return;
		if (event.shiftKey) {
			splitAllTracksAt({ time });
			return;
		}
		// The razor cuts this clip alone, even when its whole group is selected.
		useTimelineStore
			.getState()
			.splitElement(track.id, element.id, time, true, []);
	};

	return (
		<button
			type="button"
			className={cn(
				"absolute inset-0 z-40 bg-transparent",
				isLocked ? "cursor-not-allowed" : "cursor-crosshair"
			)}
			onPointerDown={stopGesture}
			onMouseDown={stopGesture}
			onMouseMove={(event) => setCutTime(isLocked ? null : resolveTime(event))}
			onMouseLeave={() => setCutTime(null)}
			onClick={handleClick}
			aria-label={t("timeline.razor.cutClip")}
			data-testid="timeline-razor-overlay"
		>
			{cutTime !== null && duration > 0 ? (
				<span
					className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-red-500"
					style={{
						left: `${((cutTime - element.startTime) / duration) * 100}%`,
					}}
					data-testid="timeline-razor-line"
				/>
			) : null}
		</button>
	);
}
