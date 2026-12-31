import { useState } from "react";
import {
	CircleAlert,
	CircleCheck,
	Grid2X2,
	Loader2,
	Plus,
	RefreshCw,
	ScanSearch,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import type { JianyingMotionTrackingStatus } from "@/types/electron/api-jianying-motion-tracking";
import type { MediaMask, MediaMaskTrackingDirection } from "@/types/timeline";
import {
	addMaskTrackingCorrectionKeyframes,
	updateMaskTrackingStatus,
} from "@/lib/video/media-mask-tracking";
import {
	cancelActiveMaskTracking,
	resumeActiveMaskTracking,
} from "@/lib/segmentation/mask-tracking-runtime";
import { updateMediaMaskInStack } from "@/lib/video/media-mask-stack";
import { PropertyGroup } from "../property-item";
import { MediaMaskTrackingControls } from "./media-mask-tracking-controls";

function correctionCount({ mask }: { mask: MediaMask }): number {
	return mask.tracking?.correctedFrames?.length ?? 0;
}

type TrackingSolver = "jianying-bingo" | "qcut-mask";

type StartTracking = ({
	mask,
	direction,
}: {
	mask: MediaMask;
	direction: MediaMaskTrackingDirection;
}) => void;

export function MediaTrackingProperties({
	elementId,
	masks,
	currentFrame,
	onChange,
	onTrack,
	onTrackMotion,
	onOpenMasks,
	motionTrackingStatus,
	motionTrackingStatusLoading = false,
	onRefreshMotionTrackingStatus,
}: {
	elementId: string;
	masks: MediaMask[];
	currentFrame: number;
	onChange: (masks: MediaMask[], history?: boolean) => void;
	onTrack: StartTracking;
	onTrackMotion?: StartTracking;
	onOpenMasks: () => void;
	motionTrackingStatus?: JianyingMotionTrackingStatus | null;
	motionTrackingStatusLoading?: boolean;
	onRefreshMotionTrackingStatus?: () => void;
}) {
	const [solver, setSolver] = useState<TrackingSolver>(
		onTrackMotion ? "jianying-bingo" : "qcut-mask"
	);
	const motionRuntimeAvailable = Boolean(
		motionTrackingStatus?.available && onTrackMotion
	);
	const patchMask = ({
		mask,
		updates,
		history = true,
	}: {
		mask: MediaMask;
		updates: Partial<MediaMask>;
		history?: boolean;
	}) => {
		if (!mask.id) return;
		onChange(
			updateMediaMaskInStack({
				masks,
				maskId: mask.id,
				updates,
			}),
			history
		);
	};
	const launchTracking = ({
		direction,
		mask,
		solverOverride = solver,
	}: {
		direction: MediaMaskTrackingDirection;
		mask: MediaMask;
		solverOverride?: TrackingSolver;
	}) => {
		const useMotionRuntime = solverOverride === "jianying-bingo";
		if (useMotionRuntime && !motionRuntimeAvailable) return;
		patchMask({
			mask,
			updates: {
				tracking: {
					...mask.tracking,
					direction,
					status: "processing",
					source: useMotionRuntime ? "jianying-bingo" : "mediapipe",
					progress: 0,
					anchorFrame: currentFrame,
					error: undefined,
				},
			},
		});
		(useMotionRuntime ? onTrackMotion : onTrack)?.({ mask, direction });
	};
	const runtimeStatus = motionTrackingStatusLoading
		? {
				Icon: Loader2,
				className: "animate-spin",
				label: "Checking local runtime",
			}
		: motionTrackingStatus?.offlineReady
			? {
					Icon: motionTrackingStatus.available ? CircleCheck : CircleAlert,
					className: motionTrackingStatus.available
						? "text-emerald-500"
						: "text-amber-500",
					label: motionTrackingStatus.message,
				}
			: {
					Icon: CircleAlert,
					className: "text-muted-foreground",
					label:
						motionTrackingStatus?.message ??
						"Only the desktop app can call local research runtimes outside the repository",
				};

	return (
		<PropertyGroup title="Tracking" defaultExpanded>
			<div
				className="space-y-3 border-b border-border/70 pb-3"
				data-testid="motion-tracking-panel"
			>
				<div
					className="grid grid-cols-2 gap-1.5"
					role="group"
					aria-label="Tracking mode"
				>
					<Button
						type="button"
						variant="secondary"
						size="sm"
						className="h-8 text-xs"
						aria-pressed="true"
					>
						<ScanSearch className="size-3.5" />
						Motion tracking
					</Button>
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="h-8 text-xs"
						disabled
						title="Planar tracking requires a separate four-point homography solver"
					>
						<Grid2X2 className="size-3.5" />
						Planar tracking
					</Button>
				</div>
				<Select
					value={solver}
					onValueChange={(value) => setSolver(value as TrackingSolver)}
				>
					<SelectTrigger
						className="h-8 text-xs"
						aria-label="Motion tracking solver"
						data-testid="motion-tracking-solver"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="jianying-bingo">
							Local research runtime · Bingo 11.3
						</SelectItem>
						<SelectItem value="qcut-mask">Offcut mask segmentation</SelectItem>
					</SelectContent>
				</Select>
				{solver === "jianying-bingo" ? (
					<div className="flex items-start justify-between gap-2">
						<div className="flex min-w-0 items-start gap-1.5 text-[10px] leading-4 text-muted-foreground">
							<runtimeStatus.Icon
								className={`mt-0.5 size-3 shrink-0 ${runtimeStatus.className}`}
							/>
							<span>{runtimeStatus.label}</span>
						</div>
						{onRefreshMotionTrackingStatus ? (
							<Button
								type="button"
								variant="text"
								size="sm"
								className="h-6 shrink-0 px-2 text-[10px]"
								onClick={onRefreshMotionTrackingStatus}
								disabled={motionTrackingStatusLoading}
							>
								<RefreshCw className="size-3" />
								Refresh
							</Button>
						) : null}
					</div>
				) : (
					<p className="text-[10px] leading-4 text-muted-foreground">
						Person masks use local segmentation; other masks only support the
						local research runtime.
					</p>
				)}
			</div>
			{masks.length === 0 ? (
				<div className="space-y-3 py-2 text-xs text-muted-foreground">
					<p>
						Create a person, object, or shape mask first, then choose a tracking
						direction.
					</p>
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="w-full"
						onClick={onOpenMasks}
						onKeyDown={(event) => {
							if (event.key === "Enter" || event.key === " ") {
								event.currentTarget.click();
							}
						}}
					>
						<Plus className="size-3.5" />
						Create mask
					</Button>
				</div>
			) : (
				<div className="divide-y divide-border/70">
					{masks.map((mask, index) => (
						<div key={mask.id ?? `${mask.type}-${index}`} className="py-3">
							<div className="mb-2 flex items-center justify-between gap-2">
								<span className="truncate text-xs font-medium">
									{mask.name || `Mask ${index + 1}`}
								</span>
								<span className="shrink-0 text-[10px] text-muted-foreground">
									Corrected frames: {correctionCount({ mask })}
								</span>
							</div>
							{solver === "qcut-mask" && mask.type !== "person" ? null : (
								<MediaMaskTrackingControls
									mask={mask}
									onTrack={
										solver === "jianying-bingo" && !motionRuntimeAvailable
											? undefined
											: (direction) => launchTracking({ mask, direction })
									}
									onPause={() => {
										void cancelActiveMaskTracking({
											elementId,
											maskId: mask.id,
										});
										patchMask({
											mask,
											updates: updateMaskTrackingStatus({
												mask,
												status: "paused",
											}),
										});
									}}
									onResume={async () => {
										const direction = mask.tracking?.direction ?? "both";
										patchMask({
											mask,
											updates: updateMaskTrackingStatus({
												mask,
												status: "processing",
												progress: mask.tracking?.progress ?? 0,
											}),
										});
										if (
											await resumeActiveMaskTracking({
												elementId,
												maskId: mask.id,
											})
										) {
											return;
										}
										launchTracking({
											mask,
											direction,
											solverOverride:
												mask.tracking?.source === "jianying-bingo"
													? "jianying-bingo"
													: "qcut-mask",
										});
									}}
									onFixFrame={() =>
										patchMask({
											mask,
											updates: addMaskTrackingCorrectionKeyframes({
												mask,
												frame: currentFrame,
											}),
										})
									}
								/>
							)}
						</div>
					))}
				</div>
			)}
		</PropertyGroup>
	);
}
