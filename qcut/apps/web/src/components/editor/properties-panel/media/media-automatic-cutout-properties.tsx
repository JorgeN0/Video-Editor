import { useEffect, useMemo } from "react";
import { LocalPersonCutoutPanel } from "@/components/editor/segmentation/local-person-cutout-panel";
import {
	attachGeneratedMask,
	failGeneratedMaskTracking,
	pauseGeneratedMaskTracking,
	updateGeneratedMaskTrackingProgress,
} from "@/lib/segmentation/generated-mask-attachment";
import { createObjectURL } from "@/lib/media/blob-manager";
import { useMediaStore } from "@/stores/media/media-store";
import { useProjectStore } from "@/stores/project-store";
import { useSegmentationStore } from "@/stores/ai/segmentation-store";
import type { MediaElement } from "@/types/timeline";
import { PropertyGroup } from "../property-item";

export function MediaAutomaticCutoutProperties({
	element,
}: {
	element: MediaElement;
}) {
	const projectId = useProjectStore((state) => state.activeProject?.id);
	const mediaItem = useMediaStore((state) =>
		state.mediaItems.find((item) => item.id === element.mediaId)
	);
	const addMediaItem = useMediaStore((state) => state.addMediaItem);
	const setSegmentationSource = useSegmentationStore(
		(state) => state.setSourceVideo
	);
	const sourceUrl = useMemo(() => {
		if (!mediaItem) return null;
		return (
			mediaItem.url ??
			createObjectURL(mediaItem.file, `properties-cutout-${element.id}`)
		);
	}, [element.id, mediaItem]);
	const sourceFile = mediaItem?.file;

	useEffect(() => {
		if (element.id && sourceFile && sourceUrl) {
			setSegmentationSource(sourceFile, sourceUrl);
		}
	}, [element.id, setSegmentationSource, sourceFile, sourceUrl]);

	const sourceReady = Boolean(projectId && mediaItem && sourceUrl);

	return (
		<PropertyGroup title="Cutout" defaultExpanded>
			{sourceReady && projectId && mediaItem && sourceUrl ? (
				<LocalPersonCutoutPanel
					projectId={projectId}
					sourceFile={mediaItem.file}
					sourcePath={
						mediaItem.localPath ?? mediaItem.importMetadata?.originalPath
					}
					sourceUrl={sourceUrl}
					addMediaItem={addMediaItem}
					onProgress={({ progress, source }) =>
						updateGeneratedMaskTrackingProgress({
							progress,
							source,
						})
					}
					onMaskReady={({ source, sourceMediaId, trackingSamples }) =>
						attachGeneratedMask({
							sourceMediaId,
							type: "person",
							source,
							name: "Portrait cutout",
							trackingSamples,
							targetElementId: element.id,
						})
					}
					onMaskError={(message) => failGeneratedMaskTracking({ message })}
				/>
			) : (
				<p className="py-4 text-center text-xs text-muted-foreground">
					The source file of the selected clip is unavailable.
				</p>
			)}
		</PropertyGroup>
	);
}
