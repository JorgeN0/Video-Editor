import { usePresetName } from "@/lib/i18n/preset-name";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import type { PortraitFaceDetection } from "@/lib/portrait/jianying-portrait-face-detection";
import {
	portraitScopeForDetectedFace,
	type PortraitEditScope,
} from "@/lib/portrait/portrait-face-scope";
import type { MediaPortraitAdjustments } from "@/types/timeline";

/**
 * Face picker. It only lists observations returned by the native runtime;
 * fabricated ordinal ids cannot establish a safe person binding.
 */
export function PortraitFaceTargetControl({
	adjustments,
	detection,
	detectionError,
	detecting,
	scope,
	disabled,
	locale,
	onScopeChange,
	onDetect,
}: {
	adjustments: MediaPortraitAdjustments;
	detection: PortraitFaceDetection | null;
	detectionError: string | null;
	detecting: boolean;
	scope: PortraitEditScope;
	disabled: boolean;
	locale: string;
	onScopeChange: (scope: PortraitEditScope) => void;
	onDetect: () => void;
}) {
	const isZh = locale === "zh";
	const showName = usePresetName();
	const value =
		scope.mode === "all" ? "all" : `person-${scope.personBindingId}`;
	const configuredBindingIds = new Set(
		(adjustments.faces ?? []).flatMap((face) =>
			face.personBindingId ? [face.personBindingId] : []
		)
	);
	const detected = detection?.faces ?? [];
	const appliedLimit = detection?.appliedFaceLimit ?? 5;
	return (
		<div className="space-y-1">
			<div className="flex items-center gap-1">
				<Select
					value={value}
					onValueChange={(next) => {
						if (next === "all") {
							onScopeChange({ mode: "all" });
							return;
						}
						const face = detected.find(
							(candidate) =>
								candidate.personBindingId === next.slice("person-".length)
						);
						if (!face || !detection) return;
						onScopeChange(
							portraitScopeForDetectedFace({
								face,
								frameNumber: detection.frameNumber,
							})
						);
					}}
					disabled={disabled}
				>
					<SelectTrigger
						className="h-8 w-full text-xs"
						aria-label={isZh ? "Face selection" : "Face target"}
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="all">
							{isZh ? "All faces" : "All faces"}
						</SelectItem>
						{detected.map((face, index) => (
							<SelectItem
								key={face.personBindingId}
								value={`person-${face.personBindingId}`}
							>
								{`${isZh ? "Face" : "Face"} ${index + 1}`}
								{index >= appliedLimit
									? isZh
										? "(no effect)"
										: " (inert)"
									: ""}
								{configuredBindingIds.has(face.personBindingId) ? " ●" : ""}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<button
					type="button"
					className="h-8 shrink-0 rounded border px-2 text-xs disabled:opacity-50"
					onClick={onDetect}
					disabled={disabled || detecting}
					title={
						isZh ? "Detect faces in the frame" : "Detect faces in the frame"
					}
				>
					{detecting ? (isZh ? "Detecting" : "…") : isZh ? "Detect" : "Detect"}
				</button>
			</div>
			{detectionError ? (
				<p className="text-[10px] text-muted-foreground">
					{showName(detectionError)}
				</p>
			) : null}
			{detected.length > appliedLimit ? (
				<p className="text-[10px] text-muted-foreground">
					{isZh
						? `Maximum faces the local runtime can affect at once: ${appliedLimit}`
						: `The runtime applies effects to at most ${appliedLimit} faces`}
				</p>
			) : null}
		</div>
	);
}
