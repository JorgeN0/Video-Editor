import { usePresetName } from "@/lib/i18n/preset-name";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	INDEPENDENT_MANUAL_BODY_LABELS,
	type IndependentPortraitIssue,
	independentPortraitRequest,
} from "@/lib/portrait/independent-portrait-adjustments";
import type {
	BeautyLabIndependentStatus,
	JianyingPortraitAdjustmentStatus,
} from "@/types/electron";
import type { MediaPortraitAdjustments } from "@/types/timeline";

const SCOPE_LABELS = {
	faces: { zh: "单人或分人物设置", en: "per-person settings" },
	"manual-retouch": { zh: "手动精修", en: "manual retouch" },
	"skin-tone": { zh: "肤色资源", en: "skin tone resources" },
} as const;

function issueText({
	issue,
	nativeStatus,
	isZh,
}: {
	issue: IndependentPortraitIssue;
	nativeStatus: JianyingPortraitAdjustmentStatus | null;
	isZh: boolean;
}) {
	if (issue.code === "scope") {
		const names = issue.selections.map((selection) =>
			isZh ? SCOPE_LABELS[selection].zh : SCOPE_LABELS[selection].en
		);
		return isZh
			? `Offcut only applies the same processing to all faces. Please clear: ${names.join(", ")}`
			: `Independent processes all faces alike; clear: ${names.join(", ")}`;
	}
	const names = issue.selections.map((selection) => {
		const tool = INDEPENDENT_MANUAL_BODY_LABELS[selection];
		if (tool) return isZh ? tool.zh : tool.en;
		const named =
			nativeStatus?.catalog.find((control) => control.key === selection) ??
			nativeStatus?.makeupCards.find((card) => card.id === selection);
		if (!named) return selection;
		return isZh ? named.titleZh : named.titleEn;
	});
	return isZh
		? `Offcut does not support: ${names.join(", ")}. Preview and export will report an error and will not switch to native.`
		: `Not supported by independent: ${names.join(", ")}. Preview and export fail instead of using native.`;
}

/**
 * Chooses which engine processes the clip's portrait edits. Independent
 * runs without the native runtime but needs seconds per frame, so the
 * panel says what that means for playback and export, and lists edits the
 * engine cannot run instead of quietly rendering them natively.
 */
export function PortraitEngineControl({
	adjustments,
	nativeStatus,
	independentStatus,
	independentError,
	disabled,
	locale,
	onChange,
}: {
	adjustments: MediaPortraitAdjustments;
	nativeStatus: JianyingPortraitAdjustmentStatus | null;
	independentStatus: BeautyLabIndependentStatus | null;
	independentError: string | null;
	disabled: boolean;
	locale: string;
	onChange: (adjustments: MediaPortraitAdjustments) => void;
}) {
	const isZh = locale === "zh";
	const showName = usePresetName();
	const independent = adjustments.engine === "independent";
	const status = independentStatus;
	const statusError =
		independentError === "Requires Offcut Desktop" && isZh
			? "Requires the Offcut desktop app"
			: independentError;
	const converted =
		independent && status?.available
			? independentPortraitRequest({ adjustments, support: status })
			: null;
	const issue = converted && "issue" in converted ? converted.issue : null;
	const runtimeMessage = statusError
		? statusError
		: status
			? status.available
				? null
				: status.message
			: isZh
				? "Checking Offcut engine…"
				: "Checking independent engine…";

	return (
		<div className="space-y-2" data-testid="portrait-engine-control">
			<div className="flex items-center justify-between gap-2">
				<span className="text-xs">{isZh ? "Processing engine" : "Engine"}</span>
				<Select
					value={independent ? "independent" : "native"}
					disabled={disabled}
					onValueChange={(next) => {
						const { engine: _engine, ...rest } = adjustments;
						onChange(
							next === "independent" ? { ...rest, engine: "independent" } : rest
						);
					}}
				>
					<SelectTrigger
						className="h-8 w-32 text-xs"
						aria-label={
							isZh ? "Face retouch processing engine" : "Portrait engine"
						}
						data-testid="portrait-engine-select"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="native">{isZh ? "Native" : "Native"}</SelectItem>
						<SelectItem value="independent">
							{isZh ? "Offcut" : "Independent"}
						</SelectItem>
					</SelectContent>
				</Select>
			</div>
			{independent ? (
				<div className="space-y-1 rounded-sm border border-border/70 bg-muted/30 px-2.5 py-2 text-[11px] text-muted-foreground">
					<p data-testid="portrait-engine-note">
						{isZh
							? 'The first run needs to initialize. Later frames reuse the loaded engine, and processing time depends on size and adjustments. Pause to see the processed result. Supported projects can turn on "Prepare effect preview" to play the effect in segments; once on, changing settings automatically updates the current position. Export processes frame by frame and reuses cached frames. Paused preview is limited to 1920 on the longest side. Export can keep 1080p and 4K landscape or portrait processing sizes, and scales down proportionally above 4096 on the longest side or 8.29 million pixels.'
							: "The first frame initializes the engine; later frames reuse it. Processing time depends on dimensions and edits. Paused frames show the result. Supported projects can prepare effect playback in segments; parameter changes then automatically update the current position. Export processes each frame and reuses cached results. Paused previews use up to 1920 px on the longest edge. Export retains landscape and portrait 1080p and 4K processing dimensions; larger frames are fitted within 4096 px and 8.29 MP."}
					</p>
					{runtimeMessage ? (
						<p
							className="text-amber-600 dark:text-amber-400"
							data-testid="portrait-engine-runtime"
						>
							{showName(runtimeMessage)}
						</p>
					) : null}
					{issue ? (
						<p
							className="text-amber-600 dark:text-amber-400"
							data-testid="portrait-engine-issue"
						>
							{issueText({ issue, nativeStatus, isZh })}
						</p>
					) : null}
				</div>
			) : null}
		</div>
	);
}
