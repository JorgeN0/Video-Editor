import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	clearActiveMaskTrackingRuntimes,
	registerActiveMaskTrackingRuntime,
} from "@/lib/segmentation/mask-tracking-runtime";
import { createMediaMask } from "@/lib/video/media-mask-stack";
import { MediaTrackingProperties } from "../media-tracking-properties";

describe("MediaTrackingProperties", () => {
	afterEach(() => {
		clearActiveMaskTrackingRuntimes();
		vi.restoreAllMocks();
	});

	it("opens mask creation when no trackable mask exists", () => {
		const onOpenMasks = vi.fn();
		render(
			<MediaTrackingProperties
				elementId="clip-1"
				masks={[]}
				currentFrame={0}
				onChange={vi.fn()}
				onTrack={vi.fn()}
				onOpenMasks={onOpenMasks}
			/>
		);

		fireEvent.click(screen.getByRole("button", { name: "Create mask" }));
		expect(onOpenMasks).toHaveBeenCalledOnce();
	});

	it("forwards bidirectional tracking for the selected mask", () => {
		const mask = {
			...createMediaMask({
				id: "person-mask",
				type: "person",
				index: 0,
				name: "Person",
			}),
			tracking: {
				direction: "forward" as const,
				status: "ready" as const,
				source: "mediapipe" as const,
				correctedFrames: [4],
				trackedFrames: 18,
				totalFrames: 20,
			},
		};
		const onTrack = vi.fn();
		const onChange = vi.fn();
		render(
			<MediaTrackingProperties
				elementId="clip-1"
				masks={[mask]}
				currentFrame={12}
				onChange={onChange}
				onTrack={onTrack}
				onOpenMasks={vi.fn()}
			/>
		);

		fireEvent.click(
			screen.getByRole("button", { name: "Track both directions" })
		);
		expect(onTrack).toHaveBeenCalledWith({ mask, direction: "both" });
		expect(onChange).toHaveBeenCalledWith(
			[
				expect.objectContaining({
					tracking: expect.objectContaining({
						correctedFrames: [4],
						trackedFrames: 18,
						totalFrames: 20,
						direction: "both",
						status: "processing",
					}),
				}),
			],
			true
		);
	});

	it("distinguishes tracked frames from compressed keyframes", () => {
		const mask = {
			...createMediaMask({
				id: "object-mask",
				type: "person",
				index: 0,
			}),
			keyframes: {
				centerX: [0, 17].map((frame) => ({
					id: `center-x-${frame}`,
					frame,
					value: frame / 100,
					easing: "linear" as const,
				})),
			},
			tracking: {
				direction: "both" as const,
				status: "ready" as const,
				source: "jianying-bingo" as const,
				trackedFrames: 18,
				totalFrames: 20,
			},
		};
		render(
			<MediaTrackingProperties
				elementId="clip-1"
				masks={[mask]}
				currentFrame={0}
				onChange={vi.fn()}
				onTrack={vi.fn()}
				onOpenMasks={vi.fn()}
			/>
		);

		expect(
			screen.getByText("Tracked frames: 18/20 · Keyframes: 2")
		).toBeInTheDocument();
	});

	it("routes a ready desktop motion task to the Bingo runtime", () => {
		const mask = createMediaMask({
			id: "object-mask",
			type: "object",
			index: 0,
			name: "物体",
		});
		const onTrack = vi.fn();
		const onTrackMotion = vi.fn();
		const onChange = vi.fn();
		render(
			<MediaTrackingProperties
				elementId="clip-1"
				masks={[mask]}
				currentFrame={12}
				onChange={onChange}
				onTrack={onTrack}
				onTrackMotion={onTrackMotion}
				onOpenMasks={vi.fn()}
				motionTrackingStatus={{
					available: true,
					appVersion: "11.3.0",
					localOnly: true,
					message: "The private JianYing 11.3.0 Bingo oracle is ready",
					offlineReady: true,
					platformSupported: true,
					route: "jianying-bingo-object-tracking-11.3.0",
				}}
			/>
		);

		fireEvent.click(
			screen.getByRole("button", { name: "Track both directions" })
		);

		expect(onTrackMotion).toHaveBeenCalledWith({ mask, direction: "both" });
		expect(onTrack).not.toHaveBeenCalled();
		expect(onChange).toHaveBeenCalledWith(
			[
				expect.objectContaining({
					tracking: expect.objectContaining({
						source: "jianying-bingo",
						status: "processing",
						anchorFrame: 12,
					}),
				}),
			],
			true
		);
	});

	it("disables private motion tracking when the runtime is not ready", () => {
		const mask = createMediaMask({
			id: "object-mask",
			type: "object",
			index: 0,
		});
		render(
			<MediaTrackingProperties
				elementId="clip-1"
				masks={[mask]}
				currentFrame={0}
				onChange={vi.fn()}
				onTrack={vi.fn()}
				onTrackMotion={vi.fn()}
				onOpenMasks={vi.fn()}
				motionTrackingStatus={{
					available: false,
					localOnly: true,
					message: "请先完全退出剪映",
					offlineReady: true,
					platformSupported: true,
					route: "jianying-bingo-object-tracking-11.3.0",
				}}
			/>
		);

		expect(screen.getByText("请先完全退出剪映")).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Track both directions" })
		).toBeDisabled();
	});

	it("pauses tracking and writes a correction keyframe from the tracking tab", () => {
		const mask = {
			...createMediaMask({
				id: "person-mask",
				type: "person",
				index: 0,
				name: "Person",
			}),
			centerX: 0.25,
			tracking: {
				direction: "both" as const,
				status: "processing" as const,
				source: "mediapipe" as const,
				progress: 50,
			},
		};
		const onChange = vi.fn();
		const { rerender } = render(
			<MediaTrackingProperties
				elementId="clip-1"
				masks={[mask]}
				currentFrame={18}
				onChange={onChange}
				onTrack={vi.fn()}
				onOpenMasks={vi.fn()}
			/>
		);

		fireEvent.click(screen.getByRole("button", { name: "Pause tracking" }));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.arrayContaining([
				expect.objectContaining({
					tracking: expect.objectContaining({ status: "paused" }),
				}),
			]),
			true
		);

		rerender(
			<MediaTrackingProperties
				elementId="clip-1"
				masks={[
					{
						...mask,
						tracking: {
							...mask.tracking,
							status: "paused",
						},
					},
				]}
				currentFrame={18}
				onChange={onChange}
				onTrack={vi.fn()}
				onOpenMasks={vi.fn()}
			/>
		);
		fireEvent.click(
			screen.getByRole("button", { name: "Correct current frame" })
		);
		expect(onChange).toHaveBeenLastCalledWith(
			expect.arrayContaining([
				expect.objectContaining({
					keyframes: expect.objectContaining({
						centerX: [expect.objectContaining({ frame: 18, value: 0.25 })],
					}),
				}),
			]),
			true
		);
	});

	it("cancels the active runtime when pausing from the tracking tab", () => {
		const mask = {
			...createMediaMask({
				id: "object-mask",
				type: "person",
				index: 0,
				name: "物体",
			}),
			tracking: {
				direction: "forward" as const,
				status: "processing" as const,
				source: "mediapipe" as const,
				progress: 24,
			},
		};
		const cancel = vi.fn();
		registerActiveMaskTrackingRuntime({
			runtime: {
				elementId: "clip-1",
				maskId: "object-mask",
				source: "mediapipe",
				direction: "forward",
				cancel,
			},
		});

		render(
			<MediaTrackingProperties
				elementId="clip-1"
				masks={[mask]}
				currentFrame={18}
				onChange={vi.fn()}
				onTrack={vi.fn()}
				onOpenMasks={vi.fn()}
			/>
		);

		fireEvent.click(screen.getByRole("button", { name: "Pause tracking" }));
		expect(cancel).toHaveBeenCalledOnce();
	});

	it("falls back to relaunching when an active resume action fails", async () => {
		const mask = {
			...createMediaMask({
				id: "object-mask",
				type: "person",
				index: 0,
				name: "物体",
			}),
			tracking: {
				direction: "forward" as const,
				status: "paused" as const,
				source: "mediapipe" as const,
				progress: 24,
			},
		};
		const onChange = vi.fn();
		const onTrack = vi.fn();
		vi.spyOn(console, "error").mockImplementation(() => {});
		registerActiveMaskTrackingRuntime({
			runtime: {
				elementId: "clip-1",
				maskId: "object-mask",
				source: "mediapipe",
				direction: "forward",
				cancel: vi.fn(),
				resume: () => Promise.reject(new Error("resume failed")),
			},
		});

		render(
			<MediaTrackingProperties
				elementId="clip-1"
				masks={[mask]}
				currentFrame={18}
				onChange={onChange}
				onTrack={onTrack}
				onOpenMasks={vi.fn()}
			/>
		);

		fireEvent.click(screen.getByRole("button", { name: "Resume tracking" }));

		expect(onChange).toHaveBeenCalledWith(
			[
				expect.objectContaining({
					tracking: expect.objectContaining({ status: "processing" }),
				}),
			],
			true
		);
		await waitFor(() =>
			expect(onTrack).toHaveBeenCalledWith({
				mask,
				direction: "forward",
			})
		);
	});
});
