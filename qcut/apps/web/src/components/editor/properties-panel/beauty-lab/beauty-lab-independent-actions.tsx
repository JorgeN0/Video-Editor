import { presetName } from "@/lib/i18n/preset-name";
import { JIANYING_PORTRAIT_ADJUSTMENT_CATALOG } from "../../../../../../../electron/jianying-portrait-adjustment-runtime/catalog";
import { JIANYING_PORTRAIT_MAKEUP_CARDS } from "../../../../../../../electron/jianying-portrait-adjustment-runtime/makeup-catalog";
import { Button } from "@/components/ui/button";
import { INDEPENDENT_MANUAL_BODY_LABELS } from "@/lib/portrait/independent-portrait-adjustments";
import type { useBeautyLabIndependent } from "@/lib/portrait/use-beauty-lab-independent";

type IndependentLab = ReturnType<typeof useBeautyLabIndependent>;

const MANUAL_BODY_TOOL_NAMES: Record<string, string> = {
	stretch: "Lengthen",
	slim: "Slim body",
	zoom: "Pulse scale",
};

/** " / manual body shaping: Lengthen, Slim body" for the manual body tools the engine renders; empty when none. */
function manualBodySummary({ tools }: { tools: string[] | undefined }) {
	const names = (tools ?? []).flatMap(
		(tool) => MANUAL_BODY_TOOL_NAMES[tool] ?? []
	);
	return names.length > 0 ? ` / manual body shaping: ${names.join(", ")}` : "";
}

function independentIssueLabel({
	lab,
	isZh,
}: {
	lab: IndependentLab;
	isZh: boolean;
}) {
	const issue = lab.issue;
	if (!issue) return undefined;
	if (issue.code === "unsupported") {
		const names = (issue.selections ?? []).map((key) => {
			const tool = INDEPENDENT_MANUAL_BODY_LABELS[key];
			if (tool) return isZh ? tool.zh : tool.en;
			const entry =
				JIANYING_PORTRAIT_ADJUSTMENT_CATALOG.find(
					(control) => control.key === key
				) ?? JIANYING_PORTRAIT_MAKEUP_CARDS.find((card) => card.id === key);
			return entry
				? isZh
					? entry.titleZh
					: entry.titleEn
				: isZh
					? "Unrecognized item"
					: "Unknown selection";
		});
		return `${isZh ? "Not yet supported by Offcut" : "Independent does not support"}: ${names.join(isZh ? "、" : ", ")}`;
	}
	if (!isZh) return presetName({ name: issue.message, locale: "en" });
	if (issue.code === "input") return "Import a photo to use Offcut processing";
	if (issue.code === "record") return "Offline records are view-only";
	if (issue.code === "dimensions")
		return "Offcut photo processing needs valid dimensions, with the longest side no more than 4096 and total pixels no more than 8294400";
	if (issue.code === "scope")
		return "Offcut needs a single-person photo in All faces mode. For manual touch-up, body shaping and skin tone, use native processing";
	return issue.message;
}

export function BeautyLabIndependentActions({
	lab,
	disabled,
	isZh,
	onSelect,
}: {
	lab: IndependentLab;
	disabled: boolean;
	isZh: boolean;
	onSelect: () => void;
}) {
	return (
		<>
			<Button
				type="button"
				size="sm"
				variant="outline"
				disabled={disabled || Boolean(lab.blocker)}
				title={
					independentIssueLabel({ lab, isZh }) ??
					(lab.status?.message &&
						presetName({
							name: lab.status.message,
							locale: isZh ? "zh" : "en",
						}))
				}
				onKeyDown={(event) => event.stopPropagation()}
				onClick={() => {
					onSelect();
					void lab.render();
				}}
			>
				{isZh ? "Offcut processing" : "Render independent"}
			</Button>
			{lab.job && (
				<Button
					type="button"
					size="sm"
					variant="outline"
					disabled={lab.job.cancelling}
					onKeyDown={(event) => event.stopPropagation()}
					onClick={() => void lab.cancel()}
				>
					{lab.job.cancelling
						? isZh
							? "Canceling…"
							: "Cancelling…"
						: isZh
							? "Cancel Offcut processing"
							: "Cancel independent"}
				</Button>
			)}
		</>
	);
}

export function BeautyLabIndependentStatus({
	lab,
	isZh,
}: {
	lab: IndependentLab;
	isZh: boolean;
}) {
	return (
		<>
			<span
				title={
					lab.status?.message &&
					presetName({ name: lab.status.message, locale: isZh ? "zh" : "en" })
				}
			>
				{lab.status?.available
					? isZh
						? `Offcut ready - ${lab.status.controls.length} adjustments / ${lab.status.makeupCards.length} makeup looks${manualBodySummary({ tools: lab.status.manualBodyTools })} - single-person photo ≤4096 / 8.29 MP`
						: "Independent ready · single-face photos ≤4096 / 8.29 MP"
					: isZh
						? "Offcut not ready"
						: "Independent unavailable"}
			</span>
			{lab.issue && <span>{independentIssueLabel({ lab, isZh })}</span>}
		</>
	);
}
