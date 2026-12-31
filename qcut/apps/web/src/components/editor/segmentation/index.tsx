"use client";
import { useSegmentationStore } from "@/stores/ai/segmentation-store";
import { useAsyncMediaStoreActions } from "@/hooks/media/use-async-media-store";
import { useParams } from "@tanstack/react-router";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";
import { createObjectURL } from "@/lib/media/blob-manager";
import {
	attachGeneratedMask,
	failGeneratedMaskTracking,
	updateGeneratedMaskTrackingProgress,
} from "@/lib/segmentation/generated-mask-attachment";
import { LocalPersonCutoutPanel } from "./local-person-cutout-panel";

/**
 * SegmentationPanel
 *
 * Person cutout for a video, running on this computer.
 */
export function SegmentationPanel() {
	const params = useParams({ from: "/editor/$project_id" });
	const projectId = params.project_id;

	const { sourceVideoUrl, sourceVideoFile, setSourceVideo, trackingRequest } =
		useSegmentationStore();

	const {
		loading: mediaStoreLoading,
		error: mediaStoreError,
		addMediaItem,
	} = useAsyncMediaStoreActions();
	const handleVideoSelect = (file: File) => {
		const url = createObjectURL(file, "segmentation-video-select");
		setSourceVideo(file, url);
	};

	// Handle media store loading/error states
	if (mediaStoreError) {
		return (
			<div className="h-full flex flex-col gap-4 p-4">
				<div className="flex items-center justify-center flex-1">
					<div className="text-center">
						<div className="text-red-500 mb-2">
							Failed to load media library
						</div>
						<div className="text-sm text-muted-foreground">
							{mediaStoreError.message}
						</div>
					</div>
				</div>
			</div>
		);
	}

	if (mediaStoreLoading) {
		return (
			<div className="h-full flex flex-col gap-4 p-4">
				<div className="flex items-center justify-center flex-1">
					<div className="flex items-center space-x-2">
						<Loader2 className="h-4 w-4 animate-spin" />
						<span>Loading segmentation panel...</span>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className="h-full flex flex-col gap-4 p-4">
			{/* Source Upload Section */}
			<div className="flex-shrink-0">
				<Input
					type="file"
					accept="video/*"
					onChange={(event) => {
						const file = event.target.files?.[0];
						if (file) handleVideoSelect(file);
					}}
				/>
			</div>

			{/* Main Content Area */}
			{sourceVideoFile && sourceVideoUrl ? (
				<LocalPersonCutoutPanel
					projectId={projectId}
					sourceFile={sourceVideoFile}
					sourceUrl={sourceVideoUrl}
					autoStartRequestId={trackingRequest?.requestId}
					addMediaItem={addMediaItem}
					onProgress={({ progress, source }) =>
						updateGeneratedMaskTrackingProgress({
							progress,
							source,
						})
					}
					onMaskReady={({
						source,
						sourceMediaId,
						trackingSamples,
						targetElementId,
						trackingRequestId,
					}) =>
						attachGeneratedMask({
							sourceMediaId,
							type: "person",
							source,
							name: "MediaPipe person",
							trackingSamples,
							targetElementId,
							trackingRequestId,
						})
					}
					onMaskError={(message) => failGeneratedMaskTracking({ message })}
				/>
			) : (
				/* Empty state */
				<div className="flex-1 flex items-center justify-center text-center text-muted-foreground">
					<div>
						<div className="text-6xl mb-4">&#9986;</div>
						<h3 className="text-lg font-medium mb-2">Local Person Cutout</h3>
						<p className="text-sm">Choose a video to remove its background</p>
					</div>
				</div>
			)}
		</div>
	);
}
