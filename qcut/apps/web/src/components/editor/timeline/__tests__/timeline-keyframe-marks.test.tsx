import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TimelineKeyframeMarks } from "../timeline-keyframe-marks";
import { useLocaleStore } from "@/stores/locale-store";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import type { MediaElement } from "@/types/timeline";

const element: MediaElement = {
	id: "clip",
	name: "Clip",
	type: "media",
	mediaId: "media",
	startTime: 5,
	duration: 10,
	trimStart: 0,
	trimEnd: 0,
	keyframes: { x: [{ id: "k", frame: 60, value: 1, easing: "linear" }] },
};

describe("TimelineKeyframeMarks", () => {
	beforeEach(() => {
		useLocaleStore.getState().setLocale({ locale: "en" });
	});

	it("seeks to the keyframe without reaching the clip", () => {
		const seek = vi.fn();
		usePlaybackStore.setState({ seek });
		const onClip = vi.fn();
		render(
			<div onClick={onClip} onKeyDown={onClip} onMouseDown={onClip}>
				<TimelineKeyframeMarks
					element={element}
					fps={30}
					widthPx={100}
					isSelected={false}
				/>
			</div>
		);
		const mark = screen.getByRole("button", { name: "Keyframes: Position" });

		fireEvent.mouseDown(mark);
		fireEvent.click(mark);

		expect(seek).toHaveBeenCalledWith(7);
		expect(onClip).not.toHaveBeenCalled();
	});

	it("hides on a clip narrower than 24px", () => {
		render(
			<TimelineKeyframeMarks
				element={element}
				fps={30}
				widthPx={23}
				isSelected
			/>
		);

		expect(screen.queryByRole("button")).toBeNull();
	});
});
