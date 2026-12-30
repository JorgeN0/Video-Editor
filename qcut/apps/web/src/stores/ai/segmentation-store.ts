/**
 * Segmentation Store
 *
 * State for the on-device person cutout.
 *
 * @module SegmentationStore
 */

import { create } from "zustand";
import { devtools, subscribeWithSelector } from "zustand/middleware";
import type { PersonCutoutMaskOptions } from "@/lib/segmentation/person-cutout-mask";
import { BASIC_PERSON_CUTOUT_SETTINGS } from "@/lib/segmentation/person-cutout-presets";
import type { MediaMaskTrackingDirection } from "@/types/timeline";

export interface SegmentationState {
	// Source media
	sourceVideoUrl: string | null;
	sourceVideoFile: File | null;

	// Processing state
	isProcessing: boolean;
	progress: number;
	statusMessage: string;
	elapsedTime: number;

	// Video-specific state
	personCutoutSettings: PersonCutoutMaskOptions;
	segmentedVideoUrl: string | null;
	trackingRequest: {
		requestId: string;
		elementId: string;
		maskId: string;
		direction: MediaMaskTrackingDirection;
		anchorFrame: number;
	} | null;
}

export interface SegmentationActions {
	// Source media
	setSourceVideo: (file: File, url: string) => void;

	// Results
	setSegmentedVideo: (url: string | null) => void;

	// Processing state
	setProcessingState: (state: {
		isProcessing: boolean;
		progress?: number;
		statusMessage?: string;
		elapsedTime?: number;
	}) => void;

	// Video controls
	updatePersonCutoutSettings: (
		settings: Partial<SegmentationState["personCutoutSettings"]>
	) => void;
	setTrackingRequest: (
		request: NonNullable<SegmentationState["trackingRequest"]>
	) => void;
	clearTrackingRequest: () => void;

	// Reset
	resetStore: () => void;
}

type SegmentationStore = SegmentationState & SegmentationActions;

const initialState: SegmentationState = {
	sourceVideoUrl: null,
	sourceVideoFile: null,

	isProcessing: false,
	progress: 0,
	statusMessage: "",
	elapsedTime: 0,

	personCutoutSettings: { ...BASIC_PERSON_CUTOUT_SETTINGS },
	segmentedVideoUrl: null,
	trackingRequest: null,
};

export const useSegmentationStore = create<SegmentationStore>()(
	devtools(
		subscribeWithSelector((set) => ({
			...initialState,

			// Source media
			setSourceVideo: (file, url) =>
				set(
					{
						sourceVideoFile: file,
						sourceVideoUrl: url,
						segmentedVideoUrl: null,
					},
					false,
					"segmentation/setSourceVideo"
				),

			// Results
			setSegmentedVideo: (url) =>
				set(
					{ segmentedVideoUrl: url },
					false,
					"segmentation/setSegmentedVideo"
				),

			// Processing state
			setProcessingState: ({
				isProcessing,
				progress,
				statusMessage,
				elapsedTime,
			}) =>
				set(
					{
						isProcessing,
						...(progress !== undefined && { progress }),
						...(statusMessage !== undefined && { statusMessage }),
						...(elapsedTime !== undefined && { elapsedTime }),
					},
					false,
					"segmentation/setProcessingState"
				),

			// Video controls
			updatePersonCutoutSettings: (settings) =>
				set(
					(state) => ({
						personCutoutSettings: {
							...state.personCutoutSettings,
							...settings,
						},
					}),
					false,
					"segmentation/updatePersonCutoutSettings"
				),

			setTrackingRequest: (trackingRequest) =>
				set({ trackingRequest }, false, "segmentation/setTrackingRequest"),

			clearTrackingRequest: () =>
				set(
					{ trackingRequest: null },
					false,
					"segmentation/clearTrackingRequest"
				),

			// Reset
			resetStore: () => set(initialState, false, "segmentation/reset"),
		})),
		{ name: "segmentation-store" }
	)
);
