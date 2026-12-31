import { Brush, Eraser, MousePointer2, Trash2, Undo2 } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
	DEFAULT_MEDIA_CUSTOM_CUTOUT,
	normalizeMediaCustomCutout,
} from "@/lib/video/media-custom-cutout";
import { resolveMediaMasks } from "@/lib/video/video-properties";
import { useCustomCutoutEditorStore } from "@/stores/editor/custom-cutout-editor-store";
import { useMaskEditorStore } from "@/stores/editor/mask-editor-store";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useProjectStore } from "@/stores/project-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import type { MediaCustomCutout, MediaElement } from "@/types/timeline";
import {
	ColorIconButton,
	ColorModuleSection,
	ColorNumberControl,
} from "../color/color-property-controls";

type MediaUpdates = Parameters<
	ReturnType<typeof useTimelineStore.getState>["updateMediaElement"]
>[2];

export function MediaCustomCutoutProperties({
	element,
	trackId,
}: {
	element: MediaElement;
	trackId: string;
}) {
	const updateMediaElement = useTimelineStore(
		(state) => state.updateMediaElement
	);
	const pushHistory = useTimelineStore((state) => state.pushHistory);
	const fps = useProjectStore((state) => state.activeProject?.fps ?? 30);
	const currentTime = usePlaybackStore((state) => state.currentTime);
	const editorElementId = useCustomCutoutEditorStore(
		(state) => state.elementId
	);
	const editing = useCustomCutoutEditorStore((state) => state.editing);
	const tool = useCustomCutoutEditorStore((state) => state.tool);
	const brushSize = useCustomCutoutEditorStore((state) => state.brushSize);
	const startEditing = useCustomCutoutEditorStore(
		(state) => state.startEditing
	);
	const stopEditing = useCustomCutoutEditorStore((state) => state.stopEditing);
	const setTool = useCustomCutoutEditorStore((state) => state.setTool);
	const setBrushSize = useCustomCutoutEditorStore(
		(state) => state.setBrushSize
	);
	const interactionActive = useRef(false);
	const settings = normalizeMediaCustomCutout(element.customCutout);
	const currentFrame = Math.max(
		0,
		Math.round((currentTime - element.startTime) * fps)
	);
	const editingThisClip = editing && editorElementId === element.id;
	const correctionFrames = [
		...new Set(settings.strokes.map((stroke) => stroke.frame)),
	].sort((left, right) => left - right);

	const persist = ({
		next,
		masks,
		history = !interactionActive.current,
	}: {
		next: MediaCustomCutout;
		masks?: MediaUpdates["masks"];
		history?: boolean;
	}) => {
		updateMediaElement(
			trackId,
			element.id,
			masks ? { customCutout: next, masks } : { customCutout: next },
			history
		);
	};
	const beginInteraction = () => {
		if (interactionActive.current) return;
		interactionActive.current = true;
		pushHistory();
	};
	const endInteraction = () => {
		interactionActive.current = false;
	};
	const setResultMaskEnabled = ({ enabled }: { enabled: boolean }) =>
		resolveMediaMasks(element).map((mask) =>
			mask.id === settings.resultMaskId ? { ...mask, enabled } : mask
		);
	const setEnabled = ({ enabled }: { enabled: boolean }) => {
		persist({
			next: { ...settings, enabled },
			masks: setResultMaskEnabled({
				enabled: enabled && !settings.applyStrokes,
			}),
		});
		if (!enabled) stopEditing();
	};
	const removeResult = () => {
		const masks = resolveMediaMasks(element).filter(
			(mask) => mask.id !== settings.resultMaskId
		);
		persist({
			next: {
				...settings,
				applyStrokes: true,
				status: "idle",
				error: undefined,
				sourceMediaId: undefined,
				resultMaskId: undefined,
				generatedFrom: undefined,
			},
			masks,
		});
	};
	const reset = () => {
		const masks = resolveMediaMasks(element).filter(
			(mask) => mask.id !== settings.resultMaskId
		);
		persist({
			next: { ...DEFAULT_MEDIA_CUSTOM_CUTOUT, strokes: [] },
			masks,
		});
		stopEditing();
	};
	const updateStrokes = ({
		strokes,
	}: {
		strokes: MediaCustomCutout["strokes"];
	}) => {
		persist({
			next: {
				...settings,
				applyStrokes: true,
				strokes,
				status: "idle",
				error: undefined,
			},
			masks: setResultMaskEnabled({ enabled: false }),
		});
	};
	return (
		<ColorModuleSection
			title="Custom cutout"
			enabled={settings.enabled}
			onEnabledChange={(enabled) => setEnabled({ enabled })}
			onReset={reset}
			testId="media-custom-cutout-properties"
		>
			<div className="flex items-center justify-between gap-2">
				<ToggleGroup
					type="single"
					value={tool}
					onValueChange={(value) => {
						if (value) setTool(value as typeof tool);
					}}
					variant="outline"
					size="sm"
					className="justify-start"
				>
					<ToggleGroupItem value="foreground" aria-label="Keep area brush">
						<Brush className="size-3.5" />
					</ToggleGroupItem>
					<ToggleGroupItem value="background" aria-label="Remove area brush">
						<Brush className="size-3.5 text-destructive" />
					</ToggleGroupItem>
					<ToggleGroupItem value="erase" aria-label="Erase strokes">
						<Eraser className="size-3.5" />
					</ToggleGroupItem>
				</ToggleGroup>
				<div className="flex items-center">
					<ColorIconButton
						label="Undo last stroke on current frame"
						onClick={() => {
							const lastIndex = settings.strokes
								.map((stroke) => stroke.frame)
								.lastIndexOf(currentFrame);
							if (lastIndex < 0) return;
							updateStrokes({
								strokes: settings.strokes.filter(
									(_, index) => index !== lastIndex
								),
							});
						}}
						disabled={
							!settings.strokes.some((stroke) => stroke.frame === currentFrame)
						}
					>
						<Undo2 className="size-3.5" />
					</ColorIconButton>
					<ColorIconButton
						label="Clear strokes on current frame"
						onClick={() =>
							updateStrokes({
								strokes: settings.strokes.filter(
									(stroke) => stroke.frame !== currentFrame
								),
							})
						}
						disabled={
							!settings.strokes.some((stroke) => stroke.frame === currentFrame)
						}
					>
						<Trash2 className="size-3.5" />
					</ColorIconButton>
				</div>
			</div>

			<ColorNumberControl
				label="Brush size"
				value={brushSize * 100}
				min={1}
				max={25}
				step={1}
				suffix="%"
				onChange={(value) => setBrushSize(value / 100)}
				onInteractionStart={beginInteraction}
				onInteractionEnd={endInteraction}
			/>

			<div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
				<span>Frame {currentFrame}</span>
				<span>Corrected frames: {correctionFrames.length}</span>
			</div>

			<Button
				type="button"
				variant={editingThisClip ? "secondary" : "outline"}
				className="w-full"
				onClick={() => {
					if (editingThisClip) {
						stopEditing();
						return;
					}
					useMaskEditorStore.getState().clearSelection();
					startEditing(element.id);
				}}
			>
				{editingThisClip ? (
					<MousePointer2 className="size-4" />
				) : (
					<Brush className="size-4" />
				)}
				{editingThisClip ? "Finish drawing" : "Edit on canvas"}
			</Button>

			{settings.resultMaskId ? (
				<Button
					type="button"
					variant="outline"
					className="w-full"
					onClick={removeResult}
				>
					<Trash2 className="size-4" /> Remove generated result
				</Button>
			) : null}
		</ColorModuleSection>
	);
}
