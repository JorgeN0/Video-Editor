import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MediaMaskStrokeProperties } from "../media-mask-stroke-properties";

describe("MediaMaskStrokeProperties", () => {
	it("applies only presets backed by preview and export implementations", () => {
		const onChange = vi.fn();
		render(
			<MediaMaskStrokeProperties
				onChange={onChange}
				onInteractionStart={vi.fn()}
				onInteractionEnd={vi.fn()}
			/>
		);

		for (const label of [
			"None",
			"Single layer",
			"Glow",
			"Offset",
			"Triple layer",
			"Hand-drawn",
			"Dashed",
		]) {
			expect(
				screen.getByRole("button", { name: `${label} outline` })
			).toBeVisible();
		}
		fireEvent.click(screen.getByRole("button", { name: "Glow outline" }));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({ style: "glow", width: 4, glow: 12 }),
			true
		);
	});

	it("updates visible style parameters", () => {
		const onChange = vi.fn();
		render(
			<MediaMaskStrokeProperties
				stroke={{
					style: "offset",
					color: "#ffffff",
					width: 5,
					opacity: 1,
					glow: 0,
					offsetX: 8,
					offsetY: 8,
				}}
				onChange={onChange}
				onInteractionStart={vi.fn()}
				onInteractionEnd={vi.fn()}
			/>
		);

		fireEvent.change(screen.getByLabelText("Horizontal offset value"), {
			target: { value: "14" },
		});
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({ style: "offset", offsetX: 14 }),
			false
		);
	});
});
