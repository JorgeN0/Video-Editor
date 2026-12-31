import { usePresetName } from "@/lib/i18n/preset-name";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import type { BeautyLabIndependentStatus } from "@/types/electron";
import type { MediaPortraitAdjustments } from "@/types/timeline";

export function PortraitBodyVideoProfileControl({
	adjustments,
	status,
	error,
	locale,
	onChange,
}: {
	adjustments: MediaPortraitAdjustments;
	status: BeautyLabIndependentStatus | null;
	error: string | null;
	locale: string;
	onChange: (adjustments: MediaPortraitAdjustments) => void;
}) {
	const isZh = locale === "zh";
	const showName = usePresetName();
	const selected = adjustments.bodyVideoProfile === "swing-coreml-v1";
	if (!selected && status?.runtimeSetup) return null;
	const profile = status?.bodyVideoProfiles?.["swing-coreml-v1"];
	const cpuReady =
		!error && status?.available === true && status.bodyVideo === true;
	const available = cpuReady && profile?.available === true;
	const optionalCoreML = cpuReady && !selected;
	const unavailableMessage =
		error ??
		(status
			? status.available
				? status.bodyVideo !== true
					? isZh
						? "The current engine does not support video body shaping sequences"
						: "This engine does not support body video sequences"
					: (profile?.message ??
						(isZh
							? "CoreML video body shaping is not configured for the current engine"
							: "CoreML body video is not configured for this engine"))
				: status.message
			: isZh
				? "Checking CoreML…"
				: "Checking CoreML…");

	return (
		<div
			className="space-y-2"
			data-testid="portrait-body-video-profile-control"
		>
			<div className="flex items-center justify-between gap-2">
				<span className="text-xs">
					{isZh ? "Body shaping video" : "Body video"}
				</span>
				<Select
					value={selected ? "swing-coreml-v1" : "cpu"}
					onValueChange={(value) => {
						if (value === "swing-coreml-v1" && !available) return;
						const { bodyVideoProfile: _profile, ...rest } = adjustments;
						onChange(
							value === "swing-coreml-v1"
								? { ...rest, bodyVideoProfile: "swing-coreml-v1" }
								: rest
						);
					}}
				>
					<SelectTrigger
						className="h-8 w-44 text-xs"
						aria-label={
							isZh
								? "Video body shaping compute method"
								: "Body video processing"
						}
						data-testid="portrait-body-video-profile-select"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="cpu">
							{isZh ? "CPU stable" : "CPU stable"}
						</SelectItem>
						<SelectItem value="swing-coreml-v1" disabled={!available}>
							{isZh ? "Native-scheduled CoreML" : "Native scheduling CoreML"}
						</SelectItem>
					</SelectContent>
				</Select>
			</div>
			{available ? (
				selected ? (
					<p
						className="text-[11px] text-muted-foreground"
						data-testid="portrait-body-video-profile-status"
					>
						{isZh
							? "CPU is used during first-time initialization, and CoreML is enabled once ready. Preview and export reuse the same processing history."
							: "CPU handles initialization. CoreML takes over when ready. Preview and export reuse the same processing history."}
					</p>
				) : null
			) : (
				<p
					className={
						optionalCoreML
							? "text-[11px] text-muted-foreground"
							: "text-[11px] text-amber-600 dark:text-amber-400"
					}
					data-testid="portrait-body-video-profile-status"
					role={selected ? "alert" : "status"}
				>
					{optionalCoreML
						? isZh
							? "Using CPU. CoreML acceleration is optional."
							: "Using CPU. CoreML acceleration is optional."
						: showName(unavailableMessage)}
					{selected
						? isZh
							? ". Your saved CoreML choice is unchanged. Body shaping preview and export are unavailable. Set up the environment or select CPU manually."
							: ". Your saved CoreML selection is retained. Body preview and export are unavailable. Configure the runtime or select CPU."
						: null}
				</p>
			)}
		</div>
	);
}
