import {
	ChevronDown,
	ChevronUp,
	Copy,
	Eye,
	EyeOff,
	Plus,
	Trash2,
} from "lucide-react";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { cn, generateUUID } from "@/lib/utils";
import {
	duplicateMediaMask,
	moveMediaMask,
	removeMediaMask,
	updateMediaMaskInStack,
} from "@/lib/video/media-mask-stack";
import type { MediaMask, MediaMaskBlendMode } from "@/types/timeline";
import { MaskIconButton } from "./media-mask-controls";
import { MASK_SHAPES } from "./media-mask-shapes";
import { PropertyItemLabel } from "../property-item";

export function MediaMaskLayerList({
	masks,
	selectedMaskId,
	onChange,
	onSelect,
	onAdd,
}: {
	masks: MediaMask[];
	selectedMaskId: string | null;
	onChange: (masks: MediaMask[], history?: boolean) => void;
	onSelect: (maskId: string) => void;
	onAdd: () => void;
}) {
	const selectedIndex = masks.findIndex((mask) => mask.id === selectedMaskId);
	const selectedMask = masks[selectedIndex];
	const selectedMaskIdValue = selectedMask?.id ?? "";

	const removeSelectedMask = () => {
		if (!selectedMask) return;
		const next = removeMediaMask(masks, selectedMaskIdValue);
		onChange(next);
		const fallback = next[Math.min(selectedIndex, next.length - 1)];
		if (fallback?.id) onSelect(fallback.id);
	};

	return (
		<div className="space-y-3" data-testid="media-mask-layer-list">
			<div className="flex min-w-0 items-center gap-2">
				<div className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
					{masks.map((mask, index) => {
						const selected = mask.id === selectedMaskId;
						const maskId = mask.id ?? `mask-${index + 1}`;
						const shapeLabel =
							MASK_SHAPES.find((shape) => shape.type === mask.type)?.label ??
							"Mask";
						const name = mask.name ?? `Mask ${index + 1}`;
						return (
							<button
								type="button"
								key={maskId}
								className={cn(
									"flex h-8 min-w-[92px] shrink-0 items-center justify-center gap-1 rounded-sm border bg-muted/35 px-2 text-xs outline-hidden hover:bg-accent focus-visible:ring-1 focus-visible:ring-ring",
									selected
										? "border-cyan-400/80 bg-cyan-400/10 text-foreground"
										: "border-border/70"
								)}
								onClick={() => onSelect(maskId)}
								onKeyDown={(event) => {
									if (event.key !== "Enter" && event.key !== " ") return;
									event.preventDefault();
									onSelect(maskId);
								}}
								aria-label={`Select ${name.replace(/^蒙版 /, "Mask ")} ${shapeLabel}`}
								aria-pressed={selected}
							>
								<span className="truncate">
									{name.replace(/^蒙版 /, "Mask ")}
								</span>
								<span className="shrink-0 text-[11px] text-muted-foreground">
									{shapeLabel}
								</span>
							</button>
						);
					})}
				</div>
				<button
					type="button"
					className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted/35 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
					onClick={onAdd}
					onKeyDown={(event) => {
						if (event.key !== "Enter" && event.key !== " ") return;
						event.preventDefault();
						onAdd();
					}}
					aria-label="New mask"
					title="New mask"
				>
					<Plus className="size-4" />
				</button>
			</div>

			{selectedMask ? (
				<div className="border-t border-border/70 pt-3">
					<div className="flex items-center justify-between gap-2">
						<PropertyItemLabel>Mask parameters</PropertyItemLabel>
						<div className="flex items-center gap-0.5">
							<Select
								value={
									selectedIndex === 0
										? "add"
										: (selectedMask.blendMode ?? "add")
								}
								onValueChange={(blendMode) =>
									onChange(
										updateMediaMaskInStack({
											masks,
											maskId: selectedMaskIdValue,
											updates: {
												blendMode: blendMode as MediaMaskBlendMode,
											},
										})
									)
								}
								disabled={selectedIndex === 0}
							>
								<SelectTrigger
									className="h-7 w-[72px] px-2 text-[10px]"
									aria-label="Mask blend mode"
								>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="add">Add</SelectItem>
									<SelectItem value="subtract">Subtract</SelectItem>
									<SelectItem value="intersect">Intersect</SelectItem>
								</SelectContent>
							</Select>
							<MaskIconButton
								label={
									selectedMask.enabled === false ? "Show mask" : "Hide mask"
								}
								onClick={() =>
									onChange(
										updateMediaMaskInStack({
											masks,
											maskId: selectedMaskIdValue,
											updates: {
												enabled: selectedMask.enabled === false,
											},
										})
									)
								}
							>
								{selectedMask.enabled === false ? (
									<EyeOff className="size-3.5" />
								) : (
									<Eye className="size-3.5" />
								)}
							</MaskIconButton>
							<MaskIconButton
								label="Move mask up"
								disabled={selectedIndex === 0}
								onClick={() =>
									onChange(
										moveMediaMask({
											masks,
											maskId: selectedMaskIdValue,
											toIndex: selectedIndex - 1,
										})
									)
								}
							>
								<ChevronUp className="size-3.5" />
							</MaskIconButton>
							<MaskIconButton
								label="Move mask down"
								disabled={selectedIndex === masks.length - 1}
								onClick={() =>
									onChange(
										moveMediaMask({
											masks,
											maskId: selectedMaskIdValue,
											toIndex: selectedIndex + 1,
										})
									)
								}
							>
								<ChevronDown className="size-3.5" />
							</MaskIconButton>
							<MaskIconButton
								label="Duplicate mask"
								onClick={() => {
									const newId = `mask-${generateUUID()}`;
									onChange(
										duplicateMediaMask({
											masks,
											maskId: selectedMaskIdValue,
											newId,
										})
									);
									onSelect(newId);
								}}
							>
								<Copy className="size-3.5" />
							</MaskIconButton>
							<MaskIconButton label="Delete mask" onClick={removeSelectedMask}>
								<Trash2 className="size-3.5" />
							</MaskIconButton>
						</div>
					</div>
				</div>
			) : null}
		</div>
	);
}
