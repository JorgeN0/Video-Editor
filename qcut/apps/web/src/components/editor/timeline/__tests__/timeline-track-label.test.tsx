import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TimelineTrack } from "@/types/timeline";
import { TimelineTrackLabel } from "../timeline-track-label";
import { useLocaleStore } from "@/stores/locale-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";

function renderAudioTrack({
	locked = false,
	solo = false,
}: {
	locked?: boolean;
	solo?: boolean;
} = {}) {
	const onToggleSolo = vi.fn();
	const track: TimelineTrack = {
		id: "audio-track",
		name: "Dialogue",
		type: "audio",
		elements: [],
		locked,
		audio: { solo } as TimelineTrack["audio"],
	};
	render(
		<TimelineTrackLabel
			track={track}
			dragHandleProps={null}
			isDragging={false}
			onToggleHidden={vi.fn()}
			onToggleLocked={vi.fn()}
			onToggleMuted={vi.fn()}
			onToggleSolo={onToggleSolo}
			onResizeStart={vi.fn()}
			onResizeHeight={vi.fn()}
		/>
	);
	return { onToggleSolo };
}

describe("TimelineTrackLabel", () => {
	beforeEach(() => {
		useLocaleStore.getState().setLocale({ locale: "en" });
	});

	afterEach(() => {
		useLocaleStore.getState().setLocale({ locale: "zh" });
	});

	it("exposes the existing audio solo state", () => {
		renderAudioTrack({ solo: true });

		expect(
			screen.getByRole("button", { name: "Disable solo for Dialogue" })
		).toHaveAttribute("aria-pressed", "true");
	});

	it("toggles solo from the track header", () => {
		const { onToggleSolo } = renderAudioTrack();

		fireEvent.click(screen.getByRole("button", { name: "Solo Dialogue" }));

		expect(onToggleSolo).toHaveBeenCalledOnce();
	});

	it.each([
		{ accessibleName: "Lock Dialogue", iconTitle: "Lock track", locked: false },
		{
			accessibleName: "Unlock Dialogue",
			iconTitle: "Unlock track",
			locked: true,
		},
	])("titles the lock-state icon for $accessibleName", (testCase) => {
		renderAudioTrack({ locked: testCase.locked });

		const button = screen.getByRole("button", {
			name: testCase.accessibleName,
		});
		expect(button.querySelector("svg title")).toHaveTextContent(
			testCase.iconTitle
		);
	});

	it("exposes an accessible keyboard track-height control", () => {
		const onResizeStart = vi.fn();
		const onResizeHeight = vi.fn();
		const track: TimelineTrack = {
			id: "captions",
			name: "Captions",
			type: "captions",
			elements: [],
			height: 48,
		};
		render(
			<TimelineTrackLabel
				track={track}
				dragHandleProps={null}
				isDragging={false}
				onToggleHidden={vi.fn()}
				onToggleLocked={vi.fn()}
				onToggleMuted={vi.fn()}
				onToggleSolo={vi.fn()}
				onResizeStart={onResizeStart}
				onResizeHeight={onResizeHeight}
			/>
		);

		fireEvent.keyDown(
			screen.getByRole("separator", { name: "Resize Captions track" }),
			{ key: "ArrowDown" }
		);

		expect(onResizeStart).toHaveBeenCalledOnce();
		expect(onResizeHeight).toHaveBeenCalledWith(56);
	});

	it("shows a cover badge only on the main track", () => {
		const commonProps = {
			dragHandleProps: null,
			isDragging: false,
			onToggleHidden: vi.fn(),
			onToggleLocked: vi.fn(),
			onToggleMuted: vi.fn(),
			onToggleSolo: vi.fn(),
			onResizeStart: vi.fn(),
			onResizeHeight: vi.fn(),
		};
		const mainTrack: TimelineTrack = {
			id: "main-track",
			name: "Main Track",
			type: "media",
			elements: [],
			isMain: true,
		};
		const secondaryTrack: TimelineTrack = {
			...mainTrack,
			id: "secondary-track",
			name: "B-roll",
			isMain: false,
		};
		const { rerender } = render(
			<TimelineTrackLabel track={mainTrack} {...commonProps} />
		);

		expect(screen.getByTestId("main-track-cover-badge")).toHaveTextContent(
			"Cover"
		);
		expect(screen.getByTestId("main-track-cover-badge").tagName).toBe("BUTTON");

		rerender(<TimelineTrackLabel track={secondaryTrack} {...commonProps} />);

		expect(screen.queryByTestId("main-track-cover-badge")).toBeNull();
	});

	it("keeps the cover card as an icon-only tile on a short main track", () => {
		const commonProps = {
			dragHandleProps: null,
			isDragging: false,
			onToggleHidden: vi.fn(),
			onToggleLocked: vi.fn(),
			onToggleMuted: vi.fn(),
			onToggleSolo: vi.fn(),
			onResizeStart: vi.fn(),
			onResizeHeight: vi.fn(),
		};
		const shortMainTrack: TimelineTrack = {
			id: "main-track",
			name: "Main Track",
			type: "media",
			elements: [],
			isMain: true,
			height: 32,
		};
		render(<TimelineTrackLabel track={shortMainTrack} {...commonProps} />);

		const card = screen.getByTestId("main-track-cover-badge");
		expect(card).not.toHaveTextContent("Cover");
		expect(card).toHaveAccessibleName("Project cover");
		// The tile stands in the gutter between the header and the clips, not
		// among the track controls, so it reads as its own element.
		expect(screen.getByTestId("timeline-track-gutter")).toContainElement(card);
		expect(screen.getByTestId("timeline-track-header")).not.toContainElement(
			card
		);
	});

	describe("renaming", () => {
		const renameTrack = vi.fn();

		function startRename() {
			useTimelineStore.setState({ renameTrack });
			renameTrack.mockClear();
			renderAudioTrack();
			fireEvent.doubleClick(screen.getByText("Dialogue"));
			return screen.getByRole("textbox", { name: "Rename Dialogue" });
		}

		it("saves once on Enter and caps the length", () => {
			const input = startRename();
			expect(input).toHaveAttribute("maxlength", "40");

			fireEvent.change(input, { target: { value: "  Voice  " } });
			fireEvent.keyDown(input, { key: "Enter" });

			expect(renameTrack).toHaveBeenCalledExactlyOnceWith(
				"audio-track",
				"Voice"
			);
			expect(screen.queryByRole("textbox")).toBeNull();
		});

		it("saves on blur", () => {
			const input = startRename();

			fireEvent.change(input, { target: { value: "Voice" } });
			fireEvent.blur(input);

			expect(renameTrack).toHaveBeenCalledOnce();
		});

		it.each([
			{ value: "Voice", key: "Escape" },
			{ value: "   ", key: "Enter" },
			{ value: "Dialogue", key: "Enter" },
		])("saves nothing for '$value' then $key", ({ value, key }) => {
			const input = startRename();

			fireEvent.change(input, { target: { value } });
			fireEvent.keyDown(input, { key });

			expect(renameTrack).not.toHaveBeenCalled();
			expect(screen.getByText("Dialogue")).toBeInTheDocument();
		});

		it("keeps typing away from editor shortcuts", () => {
			const input = startRename();
			const onDocumentKey = vi.fn();
			document.addEventListener("keydown", onDocumentKey);

			fireEvent.keyDown(input, { key: "s" });

			document.removeEventListener("keydown", onDocumentKey);
			expect(onDocumentKey).not.toHaveBeenCalled();
		});
	});
});
