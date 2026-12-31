import { presetName } from "@/lib/i18n/preset-name";
import { History } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { type TranslationKey, useTranslation } from "@/lib/i18n";
import {
	localizeStoredTrackName,
	localizeTimelineElementName,
} from "@/lib/i18n/timeline-names";
import {
	buildHistoryEntries,
	type HistoryEntry,
} from "@/lib/timeline/describe-history";
import { cn } from "@/lib/utils";
import { useTimelineStore } from "@/stores/timeline/timeline-store";

function entryLabelKey({ change }: HistoryEntry): TranslationKey {
	const { key, count } = change;
	if (key === "open" || key === "none") return `history.${key}`;
	return count > 1 ? `history.${key}Many` : `history.${key}`;
}

function jumpBy({ steps }: { steps: number }) {
	const { undo, redo } = useTimelineStore.getState();
	const move = steps < 0 ? undo : redo;
	for (let step = 0; step < Math.abs(steps); step++) move();
}

function HistoryRow({ entry }: { entry: HistoryEntry }) {
	const { locale, t } = useTranslation();
	const { state, steps, change } = entry;
	const name =
		change.name &&
		presetName({
			name: localizeTimelineElementName({
				name: localizeStoredTrackName({ name: change.name, locale }),
				locale,
			}),
			locale,
		});
	return (
		<li>
			<button
				type="button"
				className={cn(
					"flex w-full items-baseline gap-2 rounded-sm px-2 py-1 text-left text-xs hover:bg-accent",
					state === "current" && "bg-accent font-medium",
					state === "undone" && "opacity-50"
				)}
				aria-current={state === "current" ? "step" : undefined}
				onClick={() => jumpBy({ steps })}
			>
				<span className="shrink-0">
					{t(entryLabelKey(entry), { count: change.count })}
				</span>
				<span className="truncate text-muted-foreground">{name}</span>
			</button>
		</li>
	);
}

/** Mounted only while the popover is open, so diffing costs nothing otherwise. */
function HistoryList() {
	const { t } = useTranslation();
	const history = useTimelineStore((state) => state.history);
	const redoStack = useTimelineStore((state) => state.redoStack);
	const current = useTimelineStore((state) => state._tracks);
	const entries = useMemo(
		() => buildHistoryEntries({ history, current, redoStack }),
		[history, current, redoStack]
	);

	if (history.length === 0 && redoStack.length === 0) {
		return (
			<p className="p-2 text-xs text-muted-foreground">{t("history.empty")}</p>
		);
	}
	return (
		<ol className="max-h-80 overflow-y-auto">
			{entries.map((entry) => (
				<HistoryRow key={entry.id} entry={entry} />
			))}
		</ol>
	);
}

/** Toolbar button listing the undo steps; choosing one jumps to it. */
export function TimelineHistoryPopover() {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const label = t("history.title");
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<TooltipProvider delayDuration={500}>
				<Tooltip>
					<TooltipTrigger asChild>
						<PopoverTrigger asChild>
							<Button
								type="button"
								variant="text"
								size="icon"
								aria-label={label}
								data-testid="timeline-history-button"
							>
								<History className="h-4 w-4" />
							</Button>
						</PopoverTrigger>
					</TooltipTrigger>
					<TooltipContent>{label}</TooltipContent>
				</Tooltip>
			</TooltipProvider>
			{/* The timeline stacks above the default popover layer. */}
			<PopoverContent align="start" className="z-[250] w-[260px] p-1">
				<HistoryList />
			</PopoverContent>
		</Popover>
	);
}
