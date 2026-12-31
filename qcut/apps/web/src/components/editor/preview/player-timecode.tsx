import type { ComponentProps } from "react";
import { EditableTimecode } from "@/components/ui/editable-timecode";
import { usePlaybackTime } from "@/hooks/preview/use-playback-time";

/** The player's clock. Only this redraws per frame, not the player around it. */
export function PlayerTimecode({
	time,
	...props
}: ComponentProps<typeof EditableTimecode>) {
	return (
		<EditableTimecode {...props} time={usePlaybackTime({ pausedTime: time })} />
	);
}
