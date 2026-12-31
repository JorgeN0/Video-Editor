import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { exportPersonCutoutVideo } from "@/lib/segmentation/person-cutout-export";
import { useCloudTaskStore } from "@/stores/cloud-task-store";
import { LocalPersonCutoutPanel } from "../local-person-cutout-panel";

const segmentationState = vi.hoisted(() => ({
	personCutoutSettings: {},
	updatePersonCutoutSettings: vi.fn(),
	isProcessing: false,
	progress: 0,
	statusMessage: "",
	elapsedTime: 0,
	setProcessingState: vi.fn(),
	setSegmentedVideo: vi.fn(),
	segmentedVideoUrl: null as string | null,
}));

vi.mock("@/lib/segmentation/person-cutout-export", () => ({
	exportPersonCutoutVideo: vi.fn(),
}));

vi.mock("@/stores/ai/segmentation-store", () => ({
	useSegmentationStore: Object.assign(() => segmentationState, {
		getState: () => ({ ...segmentationState, trackingRequest: null }),
	}),
}));

vi.mock("../person-cutout-settings", () => ({
	PersonCutoutSettings: () => <div data-testid="person-cutout-settings" />,
}));

vi.mock("sonner", () => ({
	toast: {
		success: vi.fn(),
		error: vi.fn(),
	},
}));

const exportMock = vi.mocked(exportPersonCutoutVideo);

const fineExportResult: Awaited<ReturnType<typeof exportPersonCutoutVideo>> = {
	blendImplementation: "TEMattingBlendEffectV2-compatible",
	blob: new Blob(["cutout"], { type: "video/webm" }),
	codec: "vp9",
	didModelRouteFallback: false,
	duration: 2,
	frameCount: 60,
	frameRate: 30,
	hasAudio: false,
	height: 640,
	modelRoute: "portrait-gru",
	nativeMetalCanary: "passed",
	pipelineId: "qcut-gru-vision-fusion-v1",
	provider: "qcut-local-person-matting-v1",
	refinementProvider: "qcut-portrait-temporal-border-refinement-v1",
	requestedModelRoute: "auto",
	trackingSamples: [],
	width: 360,
};

function renderPanel({
	onMaskError = vi.fn(),
	onMaskReady,
	autoStartRequestId,
}: {
	onMaskError?: (message: string) => void;
	onMaskReady?: Parameters<typeof LocalPersonCutoutPanel>[0]["onMaskReady"];
	autoStartRequestId?: string;
} = {}) {
	const sourceFile = new File(["video"], "source.mp4", {
		type: "video/mp4",
	});
	const addMediaItem = vi.fn().mockResolvedValue("cutout-media-1");
	const panel = () => (
		<LocalPersonCutoutPanel
			projectId="project-1"
			sourceFile={sourceFile}
			sourceUrl="blob:source"
			autoStartRequestId={autoStartRequestId}
			addMediaItem={addMediaItem}
			onMaskError={onMaskError}
			onMaskReady={onMaskReady}
		/>
	);
	const rendered = render(panel());
	return {
		addMediaItem,
		onMaskError,
		rerenderPanel: () => rendered.rerender(panel()),
	};
}

describe("LocalPersonCutoutPanel", () => {
	beforeEach(() => {
		exportMock.mockReset();
		segmentationState.updatePersonCutoutSettings.mockReset();
		segmentationState.setProcessingState.mockReset();
		segmentationState.setSegmentedVideo.mockReset();
		segmentationState.segmentedVideoUrl = null;
		useCloudTaskStore.getState().resetTasks();
	});

	it("cancels an active render without reporting a mask failure", async () => {
		exportMock.mockImplementation(({ signal }) => {
			if (!signal) throw new Error("Expected an abort signal");
			return new Promise((_resolve, reject) => {
				signal.addEventListener(
					"abort",
					() => reject(new DOMException("Canceled", "AbortError")),
					{ once: true }
				);
			});
		});
		const { onMaskError } = renderPanel();

		fireEvent.click(
			screen.getByRole("button", { name: "Start portrait cutout" })
		);
		fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));

		expect(await screen.findByText("Canceled")).toBeVisible();
		expect(screen.getByRole("button", { name: "Retry" })).toBeVisible();
		expect(onMaskError).not.toHaveBeenCalled();
		expect(useCloudTaskStore.getState().tasks[0].status).toBe("canceled");
	});

	it("shows the terminal error and starts a fresh retry", async () => {
		exportMock.mockRejectedValue(
			new Error("This PC cannot generate transparent video right now")
		);
		const { onMaskError } = renderPanel();

		fireEvent.click(
			screen.getByRole("button", { name: "Start portrait cutout" })
		);

		expect(
			await screen.findByText(
				"This PC cannot generate transparent video right now"
			)
		).toBeVisible();
		expect(onMaskError).toHaveBeenCalledWith(
			"This PC cannot generate transparent video right now"
		);

		fireEvent.click(screen.getByRole("button", { name: "Retry" }));
		await waitFor(() => expect(exportMock).toHaveBeenCalledTimes(2));
	});

	it("uses the selected fine quality without showing a preview player", async () => {
		exportMock.mockRejectedValue(new Error("测试结束"));
		renderPanel();

		expect(document.querySelector("video")).toBeNull();
		expect(
			screen.getByText(
				"Basic is faster. Fine gives better results but takes longer"
			)
		).toBeVisible();
		fireEvent.click(screen.getByTestId("person-cutout-quality-fine"));
		expect(segmentationState.updatePersonCutoutSettings).toHaveBeenCalledWith({
			threshold: 0.5,
			temporalSmoothing: 0,
			edgeShift: 0,
			feather: 0,
		});
		fireEvent.click(
			screen.getByRole("button", { name: "Start portrait cutout" })
		);

		await waitFor(() =>
			expect(exportMock).toHaveBeenCalledWith(
				expect.objectContaining({ quality: "fine" })
			)
		);
	});

	it("persists fine-mode execution metadata and attaches the Offcut matte", async () => {
		exportMock.mockResolvedValue(fineExportResult);
		const onMaskReady = vi.fn(() => true);
		const { addMediaItem, rerenderPanel } = renderPanel({ onMaskReady });

		fireEvent.click(screen.getByTestId("person-cutout-quality-fine"));
		fireEvent.click(screen.getByRole("button", { name: "Start and apply" }));

		await waitFor(() => expect(addMediaItem).toHaveBeenCalledOnce());
		expect(addMediaItem).toHaveBeenCalledWith(
			"project-1",
			expect.objectContaining({
				metadata: expect.objectContaining({
					blendImplementation: "TEMattingBlendEffectV2-compatible",
					didModelRouteFallback: false,
					modelRoute: "portrait-gru",
					nativeMetalCanary: "passed",
					pipelineId: "qcut-gru-vision-fusion-v1",
					provider: "qcut-local-person-matting-v1",
					quality: "fine",
					refinementProvider: "qcut-portrait-temporal-border-refinement-v1",
					requestedModelRoute: "auto",
					source: "qcut-local-person-cutout",
				}),
			})
		);
		expect(onMaskReady).toHaveBeenCalledWith(
			expect.objectContaining({
				source: "qcut-person-matting",
				sourceMediaId: "cutout-media-1",
			})
		);
		expect(segmentationState.setProcessingState).toHaveBeenLastCalledWith(
			expect.objectContaining({
				isProcessing: false,
				statusMessage: "Portrait mask applied to the selected clip",
			})
		);

		segmentationState.segmentedVideoUrl = "blob:cutout";
		rerenderPanel();
		expect(screen.getByTestId("person-cutout-result")).toHaveTextContent(
			"Portrait cutout result generated and applied"
		);
	});

	it("states that an unattached result was only added to the media library", async () => {
		exportMock.mockResolvedValue(fineExportResult);
		const { rerenderPanel } = renderPanel({ onMaskReady: () => false });

		fireEvent.click(screen.getByTestId("person-cutout-quality-fine"));
		fireEvent.click(screen.getByRole("button", { name: "Start and apply" }));
		await waitFor(() =>
			expect(segmentationState.setProcessingState).toHaveBeenLastCalledWith(
				expect.objectContaining({
					isProcessing: false,
					statusMessage:
						"Transparent portrait video added to the media library",
				})
			)
		);

		segmentationState.segmentedVideoUrl = "blob:cutout";
		rerenderPanel();
		expect(screen.getByTestId("person-cutout-result")).toHaveTextContent(
			"Portrait cutout result generated and added to the media library"
		);
	});

	it("automatically starts each tracking request only once", async () => {
		exportMock.mockRejectedValue(new Error("stop after auto start"));
		const sourceFile = new File(["video"], "source.mp4", {
			type: "video/mp4",
		});
		const { rerender } = render(
			<LocalPersonCutoutPanel
				projectId="project-1"
				sourceFile={sourceFile}
				sourceUrl="blob:source"
				autoStartRequestId="tracking-1"
				addMediaItem={vi.fn()}
			/>
		);

		await waitFor(() => expect(exportMock).toHaveBeenCalledOnce());
		rerender(
			<LocalPersonCutoutPanel
				projectId="project-1"
				sourceFile={sourceFile}
				sourceUrl="blob:source"
				autoStartRequestId="tracking-1"
				addMediaItem={vi.fn()}
			/>
		);
		expect(exportMock).toHaveBeenCalledOnce();
		rerender(
			<LocalPersonCutoutPanel
				projectId="project-1"
				sourceFile={sourceFile}
				sourceUrl="blob:source"
				autoStartRequestId="tracking-2"
				addMediaItem={vi.fn()}
			/>
		);
		await waitFor(() => expect(exportMock).toHaveBeenCalledTimes(2));
	});
});
