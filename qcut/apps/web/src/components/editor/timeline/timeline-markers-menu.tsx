import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuShortcut,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useActionShortcutLabels } from "@/hooks/keyboard/use-action-shortcut-label";
import { useTranslation } from "@/lib/i18n";
import { formatTimeCode } from "@/lib/time";
import {
	BOOKMARK_COLORS,
	DEFAULT_BOOKMARK_COLOR,
	findBookmarkDetail,
} from "@/lib/timeline/bookmarks";
import { goToMarker } from "@/lib/timeline/edit-commands";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useProjectStore } from "@/stores/project-store";

/** Lists the project's markers and jumps to them. Hidden while there are none. */
export function TimelineMarkersMenu() {
	const { t } = useTranslation();
	const { shortcutFor } = useActionShortcutLabels();
	const bookmarks = useProjectStore((state) => state.activeProject?.bookmarks);
	const details = useProjectStore(
		(state) => state.activeProject?.bookmarkDetails
	);
	const fps = useProjectStore((state) => state.activeProject?.fps ?? 30);
	if (!bookmarks?.length) return null;

	const nextShortcut = shortcutFor("goto-next-marker");
	const previousShortcut = shortcutFor("goto-previous-marker");

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					type="button"
					variant="text"
					size="icon"
					className="w-4"
					aria-label={t("timeline.marker.list")}
					title={t("timeline.marker.list")}
					data-testid="timeline-markers-menu"
				>
					<ChevronDown className="size-3" aria-hidden="true" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent
				align="start"
				className="z-[250] max-h-80 w-64 overflow-y-auto"
			>
				<DropdownMenuItem onSelect={() => goToMarker({ direction: "next" })}>
					{t("timeline.marker.next")}
					{nextShortcut ? (
						<DropdownMenuShortcut>{nextShortcut}</DropdownMenuShortcut>
					) : null}
				</DropdownMenuItem>
				<DropdownMenuItem
					onSelect={() => goToMarker({ direction: "previous" })}
				>
					{t("timeline.marker.previous")}
					{previousShortcut ? (
						<DropdownMenuShortcut>{previousShortcut}</DropdownMenuShortcut>
					) : null}
				</DropdownMenuItem>
				<DropdownMenuSeparator />
				{bookmarks.map((time) => {
					const detail = findBookmarkDetail({ details, time });
					return (
						<DropdownMenuItem
							key={time}
							onSelect={() => usePlaybackStore.getState().seek(time)}
							className="gap-2"
						>
							<span
								className="size-2.5 shrink-0 rounded-full"
								style={{
									backgroundColor:
										BOOKMARK_COLORS[detail?.color ?? DEFAULT_BOOKMARK_COLOR],
								}}
							/>
							<span className="truncate">
								{detail?.name ||
									t("timeline.marker.at", { time: time.toFixed(1) })}
							</span>
							<DropdownMenuShortcut>
								{formatTimeCode(time, "HH:MM:SS:FF", fps)}
							</DropdownMenuShortcut>
						</DropdownMenuItem>
					);
				})}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
