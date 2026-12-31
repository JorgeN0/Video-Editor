import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n";
import {
	MEDIA_BATCH_PROPERTIES,
	readMediaBatchValue,
	type MediaBatchMode,
	type MediaBatchProperty,
	type MediaBatchSelection,
} from "@/lib/video/media-batch-properties";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useProjectStore } from "@/stores/project-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import { VideoBatchNumberField } from "./video-batch-number-field";

const COPY = {
	zh: {
		title: "video clips",
		mode: "Edit mode",
		set: "Set all to",
		adjust: "Adjust each",
		mixed: "Mixed values",
		commit:
			"Press Enter or leave the field to apply. Each change can be undone in one step.",
		adjustHelp:
			"Position and rotation add the entered value. Scale 20 enlarges each by 20%. Opacity 20 adds 20 percentage points. Negative numbers decrease.",
		scaleHelp:
			"Scale ranges from 1–400% and opacity from 0–100%. Each clip keeps its uniform scale setting. When uniform scale is on, both axes change together.",
		keyframes:
			"Animated properties change only the keyframe at the current playhead position. Clips not under the playhead use their first or last frame. Other keyframes are kept.",
		locked:
			"The selection includes locked tracks. Unlock them before batch editing.",
		pause: "Pause to edit",
	},
	en: {
		title: "video clips",
		mode: "Edit mode",
		set: "Set all to",
		adjust: "Adjust each by",
		mixed: "Mixed",
		commit:
			"Press Enter or leave a field to apply. Each edit is one undo step.",
		adjustHelp:
			"Position and rotation add the entered value. Scale 20 enlarges each clip by 20%; opacity 20 adds 20 percentage points. Negative values decrease.",
		scaleHelp:
			"Scale is limited to 1–400%, opacity to 0–100%. Each clip keeps its aspect-ratio setting; linked scales update both axes.",
		keyframes:
			"Animated properties update the keyframe at the playhead, clamped to each clip's first or last frame. Other keyframes stay unchanged.",
		locked: "The selection includes a locked track. Unlock it before editing.",
		pause: "Pause to edit",
	},
};

export function VideoMultiSelectionProperties({
	selections,
}: {
	selections: MediaBatchSelection[];
}) {
	const { t, locale } = useTranslation();
	const copy = COPY[locale];
	const [mode, setMode] = useState<MediaBatchMode>("set");
	const currentTime = usePlaybackStore((state) => state.currentTime);
	const isPlaying = usePlaybackStore((state) => state.isPlaying);
	const pause = usePlaybackStore((state) => state.pause);
	const fps = useProjectStore((state) => state.activeProject?.fps ?? 30);
	const tracks = useTimelineStore((state) => state.tracks);
	const updateBatch = useTimelineStore(
		(state) => state.updateMediaPropertiesBatch
	);
	const locked = selections.some(
		({ trackId }) => tracks.find((track) => track.id === trackId)?.locked
	);
	const selectionKey = JSON.stringify(
		selections.map(({ trackId, element }) => [trackId, element.id])
	);
	const labels: Record<MediaBatchProperty, string> = {
		x: t("mediaProperties.positionX"),
		y: t("mediaProperties.positionY"),
		scaleX: t("mediaProperties.horizontalScale"),
		scaleY: t("mediaProperties.verticalScale"),
		rotation: t("mediaProperties.rotation"),
		opacity: t("mediaProperties.opacity"),
	};
	const hasAnimation = selections.some(({ element }) =>
		MEDIA_BATCH_PROPERTIES.some((property) =>
			Boolean(element.keyframes?.[property]?.length)
		)
	);

	return (
		<div
			className="min-w-0 space-y-4"
			data-testid="video-multi-selection-properties"
		>
			<p className="text-sm font-medium">
				{selections.length} {copy.title}
			</p>
			{isPlaying ? (
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={pause}
					onKeyDown={(event) => event.stopPropagation()}
				>
					{copy.pause}
				</Button>
			) : null}
			<label className="flex items-center justify-between gap-3 text-xs">
				{copy.mode}
				<select
					aria-label={copy.mode}
					className="h-8 rounded-md border border-input bg-background px-2 text-xs"
					value={mode}
					onChange={(event) =>
						setMode(event.target.value === "adjust" ? "adjust" : "set")
					}
				>
					<option value="set">{copy.set}</option>
					<option value="adjust">{copy.adjust}</option>
				</select>
			</label>
			{locked ? (
				<p role="status" className="text-xs text-amber-500">
					{copy.locked}
				</p>
			) : null}
			<div className="space-y-3">
				{MEDIA_BATCH_PROPERTIES.map((property) => {
					const values = selections.map(({ element }) =>
						readMediaBatchValue({ element, property, currentTime, fps })
					);
					const mixed = values.some(
						(value) => Math.abs(value - values[0]) > 0.0001
					);
					const suffix =
						property.startsWith("scale") || property === "opacity"
							? "%"
							: property === "rotation"
								? "°"
								: "px";
					return (
						<VideoBatchNumberField
							key={`${selectionKey}:${property}:${mode}:${currentTime}:${JSON.stringify(values)}:${locked}:${isPlaying}`}
							label={labels[property]}
							value={mode === "set" ? (values[0] ?? 0) : 0}
							mixed={mode === "set" && mixed}
							mixedLabel={copy.mixed}
							suffix={suffix}
							disabled={Boolean(locked || isPlaying)}
							onCommit={(value) =>
								updateBatch({
									elements: selections.map(({ trackId, element }) => ({
										trackId,
										elementId: element.id,
									})),
									property,
									mode,
									value,
									currentTime,
								})
							}
						/>
					);
				})}
			</div>
			<div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
				<p>{copy.commit}</p>
				{mode === "adjust" ? <p>{copy.adjustHelp}</p> : null}
				<p>{copy.scaleHelp}</p>
				{hasAnimation ? <p>{copy.keyframes}</p> : null}
			</div>
		</div>
	);
}
