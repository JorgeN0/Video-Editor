"use client";

import { useState, useRef, useCallback } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
	handleError,
	ErrorCategory,
	ErrorSeverity,
} from "@/lib/debug/error-handler";
import { Upload, Plus, FileUp } from "lucide-react";
import { useDragDrop } from "@/hooks/use-drag-drop";
import { useTranslation } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
	importedCaptionElements,
	importedCaptionResult,
	parseSubtitleFile,
} from "@/lib/captions/caption-import";
import type { TranscriptionResult } from "@/types/captions";
import type { SubtitleStyle } from "@/types/timeline";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import { useProjectStore } from "@/stores/project-store";
import { useCaptionsStore } from "@/stores/captions-store";
import {
	partitionCaptionBatch,
	pickCaptionLane,
} from "@/lib/captions/caption-lane";
import { CaptionTemplateGallery } from "@/components/captions/caption-template-gallery";
import type { CreateCaptionElement } from "@/types/timeline";
import { CaptionWorkbench } from "./caption-workbench";

/**
 * Captions panel: import .srt/.vtt subtitle files, add them to the timeline,
 * and refine them in the caption workbench.
 */
export function CaptionsView() {
	const { t } = useTranslation();
	const [result, setResult] = useState<TranscriptionResult | null>(null);

	const subtitleInputRef = useRef<HTMLInputElement>(null);

	// Timeline and captions store hooks
	const { addTrackByStackingPolicy, addElementToTrack, removeTrack, tracks } =
		useTimelineStore();
	const { createCaptionElements } = useCaptionsStore();

	const addCaptionsToTimeline = useCallback(
		({
			result,
			style,
			elements,
			clearExisting = false,
		}: {
			result: TranscriptionResult;
			style?: SubtitleStyle;
			elements?: CreateCaptionElement[];
			clearExisting?: boolean;
		}) => {
			try {
				const captionElements =
					elements ??
					createCaptionElements(result).map((element) =>
						style ? { ...element, style } : element
					);

				if (captionElements.length === 0) {
					toast.warning(t("captions.panel.noneGenerated"));
					return;
				}

				if (clearExisting) {
					for (const track of tracks) {
						if (track.type === "captions") removeTrack(track.id);
					}
				}

				// Overlapping cues cannot share a lane (same-track no-overlap
				// rule), so each non-overlapping group reuses a lane with room
				// for all of it or opens a fresh one. Read the store live: the
				// clear above, or the previous group, changed the lanes this
				// closure still lists.
				const fps = useProjectStore.getState().activeProject?.fps ?? 30;
				let addedCount = 0;
				for (const group of partitionCaptionBatch({
					elements: captionElements,
				})) {
					const trackId =
						pickCaptionLane({
							tracks: useTimelineStore.getState().tracks,
							elements: group,
							fps,
						}) ?? addTrackByStackingPolicy("captions");
					for (const captionElement of group) {
						if (addElementToTrack(trackId, captionElement)) addedCount += 1;
					}
				}

				if (addedCount === 0) return;
				toast.success(
					t("captions.panel.addedToTimeline", { count: addedCount })
				);
			} catch (error) {
				handleError(error, {
					operation: "Add Captions to Timeline",
					category: ErrorCategory.MEDIA_PROCESSING,
					severity: ErrorSeverity.HIGH,
					metadata: {
						captionCount: result.segments.length,
						duration: result.segments.at(-1)?.end ?? 0,
					},
				});
			}
		},
		[
			createCaptionElements,
			addTrackByStackingPolicy,
			addElementToTrack,
			removeTrack,
			tracks,
			t,
		]
	);

	const handleSubtitleImport = useCallback(
		async (files: FileList) => {
			const file = files[0];
			if (!file) return;
			const segments = parseSubtitleFile({ content: await file.text() });
			if (segments.length === 0) {
				toast.error(t("captions.panel.importEmpty"));
				return;
			}
			const result = importedCaptionResult({ segments });
			addCaptionsToTimeline({
				result,
				elements: importedCaptionElements({ segments }),
			});
			setResult(result);
		},
		[addCaptionsToTimeline, t]
	);

	const { isDragOver, dragProps } = useDragDrop({
		onDrop: (files) => void handleSubtitleImport(files),
	});

	return (
		<div
			className="h-full flex flex-col p-4 space-y-4"
			data-testid="captions-panel"
		>
			{/* Subtitle Import Area */}
			<div
				className={cn(
					"relative border-2 border-dashed rounded-lg p-6 transition-colors",
					isDragOver
						? "border-primary bg-primary/5"
						: "border-muted-foreground/25 hover:border-muted-foreground/50"
				)}
				{...dragProps}
			>
				<div className="text-center space-y-4">
					<div className="mx-auto size-12 rounded-full bg-muted flex items-center justify-center">
						<Upload className="size-6 text-muted-foreground" />
					</div>
					<Button
						variant="outline"
						onClick={() => subtitleInputRef.current?.click()}
						data-testid="subtitle-import-button"
					>
						<FileUp className="size-4 mr-2" />
						{t("captions.panel.importSubtitle")}
					</Button>
				</div>
			</div>

			{/* Imported Cues */}
			{result && (
				<div className="space-y-3">
					<div className="flex items-center justify-between">
						<Label>
							{t("captions.panel.foundSegments", {
								count: result.segments.length,
							})}
						</Label>
						<Button
							size="sm"
							variant="outline"
							onClick={() => addCaptionsToTimeline({ result })}
						>
							<Plus className="size-4 mr-2" />
							{t("captions.panel.addToTimeline")}
						</Button>
					</div>

					<ScrollArea className="h-40 w-full border rounded-md p-3">
						<div className="space-y-2">
							{result.segments.map((segment) => (
								<div key={segment.id} className="text-sm">
									<div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
										<span>
											{segment.start.toFixed(1)}s - {segment.end.toFixed(1)}s
										</span>
									</div>
									<p>{segment.text}</p>
								</div>
							))}
						</div>
					</ScrollArea>

					<div className="text-xs text-muted-foreground">
						{t("captions.panel.resultMeta", {
							language: result.language,
							count: result.segments.length,
						})}
					</div>
				</div>
			)}

			<CaptionWorkbench
				result={result}
				onAddToTimeline={addCaptionsToTimeline}
			/>

			{/* JianYing-style 字幕模板 gallery backed by the qctext packs */}
			<CaptionTemplateGallery />

			{/* Hidden File Input */}
			<input
				ref={subtitleInputRef}
				type="file"
				className="hidden"
				accept=".srt,.vtt"
				onChange={(e) => {
					if (e.target.files) void handleSubtitleImport(e.target.files);
					e.target.value = "";
				}}
			/>
		</div>
	);
}
