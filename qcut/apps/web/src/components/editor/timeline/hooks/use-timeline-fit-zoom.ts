import { useEffect } from "react";
import type { RefObject } from "react";
import {
	TIMELINE_ZOOM_EVENT,
	type TimelineZoomDirection,
} from "@/lib/editor-shortcut-events";
import { resolveFitZoom } from "@/lib/timeline/edit-points";
import { useTimelineStore } from "@/stores/timeline/timeline-store";

/** Shows the whole project when "fit timeline" is requested. */
export function useTimelineFitZoom({
	setZoomLevel,
	tracksScrollRef,
}: {
	setZoomLevel: (zoomLevel: number) => void;
	tracksScrollRef: RefObject<HTMLDivElement | null>;
}) {
	useEffect(() => {
		const handleFit = (event: Event) => {
			const { detail } = event as CustomEvent<TimelineZoomDirection>;
			const scroller = tracksScrollRef.current;
			if (detail !== "fit" || !scroller) return;
			const zoom = resolveFitZoom({
				contentDuration: useTimelineStore.getState().getTotalDuration(),
				viewportWidth: scroller.clientWidth,
			});
			if (zoom === null) return;
			setZoomLevel(zoom);
			scroller.scrollLeft = 0;
		};
		window.addEventListener(TIMELINE_ZOOM_EVENT, handleFit);
		return () => window.removeEventListener(TIMELINE_ZOOM_EVENT, handleFit);
	}, [setZoomLevel, tracksScrollRef]);
}
