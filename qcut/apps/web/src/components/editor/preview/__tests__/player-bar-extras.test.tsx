import { act, fireEvent, render, screen } from "@testing-library/react";

import { beforeEach, describe, expect, it, vi } from "vitest";
import { invokeAction } from "@/constants/actions";
import { useCompareStore } from "@/stores/editor/compare-store";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useShuttleStore } from "@/stores/editor/shuttle-store";
// Loaded first, as in the app: effects-store and timeline-store are circular.
import "@/stores/timeline/timeline-store";
import {
	PlayerCompareButton,
	PlayerLoopButton,
	PlayerSpeedMenu,
} from "../player-bar-extras";

vi.mock("@/constants/actions", () => ({ invokeAction: vi.fn() }));
vi.mock("@/lib/preview/look-free", () => ({ hasLookAtTime: () => true }));

const showOriginal = () => useCompareStore.getState().showOriginal;

describe("player bar extras", () => {
	beforeEach(() => {
		usePlaybackStore.setState({ speed: 1, loopEnabled: false });
		useShuttleStore.setState({ rate: 0 });
		useCompareStore.setState({ showOriginal: false });
	});

	it("toggles loop through the action and shows the state", () => {
		render(<PlayerLoopButton disabled={false} />);
		const button = screen.getByTestId("player-loop-button");

		fireEvent.click(button);
		expect(invokeAction).toHaveBeenCalledWith("toggle-loop");

		act(() => usePlaybackStore.setState({ loopEnabled: true }));
		expect(button).toHaveAttribute("aria-pressed", "true");
	});

	it("sets the preview speed", async () => {
		const press = { button: 0, ctrlKey: false };
		render(<PlayerSpeedMenu disabled={false} />);
		const trigger = screen.getByTestId("player-speed-menu");

		fireEvent.pointerDown(trigger, press);
		fireEvent.click(await screen.findByRole("menuitem", { name: "1.5x" }));

		expect(usePlaybackStore.getState().speed).toBe(1.5);
		expect(trigger).toHaveTextContent("1.5x");
	});

	it("shows the shuttle rate while shuttling", () => {
		useShuttleStore.setState({ rate: -2 });
		render(<PlayerSpeedMenu disabled={false} />);

		expect(screen.getByTestId("player-speed-menu")).toHaveTextContent("◀ 2x");
	});

	it("compares only while the pointer or key is held", () => {
		render(<PlayerCompareButton />);
		const button = screen.getByTestId("player-compare-button");

		fireEvent.pointerDown(button, { button: 0 });
		expect(showOriginal()).toBe(true);
		fireEvent.pointerUp(button);
		expect(showOriginal()).toBe(false);

		fireEvent.keyDown(button, { key: " " });
		expect(showOriginal()).toBe(true);
		fireEvent.keyUp(button, { key: " " });
		expect(showOriginal()).toBe(false);

		fireEvent.keyDown(button, { key: "Enter" });
		fireEvent.blur(button);
		expect(showOriginal()).toBe(false);

		fireEvent.pointerDown(button, { button: 0 });
		act(() => {
			window.dispatchEvent(new Event("blur"));
		});
		expect(showOriginal()).toBe(false);
	});
});
