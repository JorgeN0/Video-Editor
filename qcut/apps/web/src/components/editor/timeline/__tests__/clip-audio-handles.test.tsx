import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useLocaleStore } from "@/stores/locale-store";
import type { MediaElement } from "@/types/timeline";
import { ClipAudioHandles } from "../clip-audio-handles";

const store = vi.hoisted(() => ({
	updateMediaElement: vi.fn(),
	pushHistory: vi.fn(),
}));

vi.mock("@/stores/timeline/timeline-store", () => ({
	useTimelineStore: Object.assign(
		(selector: (state: typeof store) => unknown) => selector(store),
		{ getState: () => ({ history: [], redoStack: [] }), setState: vi.fn() }
	),
}));

const clip: MediaElement = {
	id: "clip",
	type: "media",
	mediaId: "media",
	name: "Clip",
	startTime: 0,
	duration: 8,
	trimStart: 0,
	trimEnd: 0,
};

function mount({
	element = clip,
	isLocked = false,
	widthPx = 400,
}: {
	element?: MediaElement;
	isLocked?: boolean;
	widthPx?: number;
} = {}) {
	const { container } = render(
		<ClipAudioHandles
			element={element}
			trackId="track"
			widthPx={widthPx}
			durationSeconds={8}
			isLocked={isLocked}
			interactive
		/>
	);
	const root = container.firstElementChild as HTMLElement;
	root.getBoundingClientRect = () => new DOMRect(0, 0, widthPx, 90);
}

function lastUpdate() {
	return store.updateMediaElement.mock.calls.at(-1);
}

const volume = () => screen.getByRole("button", { name: "Clip volume" });

describe("ClipAudioHandles", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		useLocaleStore.setState({ locale: "en" });
	});

	it("drags volume with one history entry", () => {
		mount();
		fireEvent.pointerDown(volume(), { button: 0, pointerId: 1, clientY: 30 });
		fireEvent.pointerMove(volume(), { pointerId: 1, clientY: 33 });
		fireEvent.pointerMove(volume(), { pointerId: 1, clientY: 36 });
		expect(screen.getByTestId("clip-audio-drag-label").textContent).toBe(
			"-6.0 dB"
		);
		fireEvent.pointerUp(volume(), { pointerId: 1 });
		expect(store.pushHistory).toHaveBeenCalledTimes(1);
		expect(lastUpdate()?.[2].audio.volumeDb).toBe(-6);
		expect(lastUpdate()?.[2].volume).toBeCloseTo(0.501, 2);
		expect(lastUpdate()?.[3]).toBe(false);
	});

	it("does not push history for a click", () => {
		mount();
		fireEvent.pointerDown(volume(), { button: 0, pointerId: 1, clientY: 30 });
		fireEvent.pointerUp(volume(), { pointerId: 1 });
		expect(store.pushHistory).not.toHaveBeenCalled();
		expect(store.updateMediaElement).not.toHaveBeenCalled();
	});

	it("drags a fade up to the room left by the other one", () => {
		mount({ element: { ...clip, audioFadeOut: 2 } });
		const handle = screen.getByRole("button", { name: "Fade in length" });
		fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 0 });
		fireEvent.pointerMove(handle, { pointerId: 1, clientX: 40 });
		expect(lastUpdate()?.[2].audio.fadeIn).toBe(0.8);
		fireEvent.pointerMove(handle, { pointerId: 1, clientX: 900 });
		expect(lastUpdate()?.[2].audio.fadeIn).toBe(6);
		expect(store.pushHistory).toHaveBeenCalledTimes(1);
	});

	it("moves a fade from where it is drawn after the clip was trimmed", () => {
		// 5 s + 5 s of fades on 8 s are drawn as 5 s in and 3 s out.
		mount({ element: { ...clip, audioFadeIn: 10, audioFadeOut: 5 } });
		const handle = screen.getByRole("button", { name: "Fade in length" });
		fireEvent.keyDown(handle, { key: "ArrowLeft" });
		expect(lastUpdate()?.[2].audio.fadeIn).toBe(7.9);
		fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 400 });
		fireEvent.pointerMove(handle, { pointerId: 1, clientX: 350 });
		expect(lastUpdate()?.[2].audio.fadeIn).toBe(7);
	});

	it("restores the start value on Escape", () => {
		mount();
		fireEvent.pointerDown(volume(), { button: 0, pointerId: 1, clientY: 30 });
		fireEvent.pointerMove(volume(), { pointerId: 1, clientY: 60 });
		fireEvent.keyDown(window, { key: "Escape" });
		expect(lastUpdate()?.[2].audio.volumeDb).toBe(0);
		store.updateMediaElement.mockClear();
		fireEvent.pointerMove(volume(), { pointerId: 1, clientY: 70 });
		expect(store.updateMediaElement).not.toHaveBeenCalled();
	});

	it("steps with arrow keys and resets on double-click", () => {
		mount({ element: { ...clip, volume: 0.5 } });
		fireEvent.keyDown(volume(), { key: "ArrowUp", shiftKey: true });
		expect(lastUpdate()?.[2].audio.volumeDb).toBe(-3.5);
		expect(lastUpdate()?.[3]).toBe(true);
		fireEvent.doubleClick(volume());
		expect(lastUpdate()?.[2].audio.volumeDb).toBe(0);
		fireEvent.keyDown(screen.getByRole("button", { name: "Fade out length" }), {
			key: "ArrowLeft",
		});
		expect(lastUpdate()?.[2].audio.fadeOut).toBe(0.1);
	});

	it("draws only the line when locked or too narrow", () => {
		mount({ isLocked: true });
		mount({ widthPx: 30 });
		expect(screen.getAllByTestId("clip-audio-line")).toHaveLength(2);
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("leaves keyframed volume alone", () => {
		mount({
			element: {
				...clip,
				audio: {
					keyframes: {
						volumeDb: [{ id: "a", frame: 0, value: -3, easing: "linear" }],
					},
				} as unknown as MediaElement["audio"],
			},
		});
		expect(volume().title).toBe("Controlled by keyframes");
		fireEvent.pointerDown(volume(), { button: 0, pointerId: 1, clientY: 30 });
		fireEvent.pointerMove(volume(), { pointerId: 1, clientY: 60 });
		fireEvent.keyDown(volume(), { key: "ArrowUp" });
		fireEvent.doubleClick(volume());
		expect(store.updateMediaElement).not.toHaveBeenCalled();
		expect(store.pushHistory).not.toHaveBeenCalled();
	});
});
