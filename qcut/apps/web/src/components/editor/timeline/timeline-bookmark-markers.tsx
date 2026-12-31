import { Bookmark, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { RefObject, SyntheticEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { TIMELINE_CONSTANTS } from "@/constants/timeline-constants";
import { useTranslation, type TranslationKey } from "@/lib/i18n";
import {
	BOOKMARK_COLOR_NAMES,
	BOOKMARK_COLORS,
	DEFAULT_BOOKMARK_COLOR,
	findBookmarkDetail,
} from "@/lib/timeline/bookmarks";
import { cn } from "@/lib/utils";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useProjectStore } from "@/stores/project-store";
import type { BookmarkColor, BookmarkDetail } from "@/types/project";

/** Longest double-click Windows allows is 900 ms; macOS stays below that. */
const DOUBLE_CLICK_MS = 900;
/** How far the pointer may drift between the two clicks of a double-click. */
const DOUBLE_CLICK_PX = 5;

/** Keep the ruler underneath from scrubbing or starting a selection. */
const stopEvent = (event: SyntheticEvent) => {
	event.stopPropagation();
};

/** The project's markers on the ruler. Double-click one to name or colour it. */
export function TimelineBookmarkMarkers({ zoomLevel }: { zoomLevel: number }) {
	const projectId = useProjectStore((state) => state.activeProject?.id);
	const bookmarks = useProjectStore((state) => state.activeProject?.bookmarks);
	const details = useProjectStore(
		(state) => state.activeProject?.bookmarkDetails
	);
	if (!bookmarks?.length) return null;

	return (
		<>
			{bookmarks.map((time) => (
				<BookmarkFlag
					// Another project's marker at the same time is another marker.
					key={`${projectId}:${time}`}
					time={time}
					detail={findBookmarkDetail({ details, time })}
					zoomLevel={zoomLevel}
				/>
			))}
		</>
	);
}

function BookmarkFlag({
	time,
	detail,
	zoomLevel,
}: {
	time: number;
	detail?: BookmarkDetail;
	zoomLevel: number;
}) {
	const { t } = useTranslation();
	const [isEditing, setIsEditing] = useState(false);
	const discardName = useRef(false);
	const color = BOOKMARK_COLORS[detail?.color ?? DEFAULT_BOOKMARK_COLOR];
	// The first click brings the playhead here, on top of the marker, so the
	// second one lands on the playhead: listen for it on the window.
	const openOnSecondClick = (first: { clientX: number; clientY: number }) => {
		const { clientX, clientY } = first;
		const open = (event: MouseEvent) => {
			// A double-click anywhere else belongs to whatever is there.
			const distance = Math.hypot(
				event.clientX - clientX,
				event.clientY - clientY
			);
			if (distance > DOUBLE_CLICK_PX) return;
			event.stopPropagation();
			setIsEditing(true);
		};
		const options = { capture: true, once: true };
		window.addEventListener("dblclick", open, options);
		setTimeout(
			() => window.removeEventListener("dblclick", open, options),
			DOUBLE_CLICK_MS
		);
	};
	const label =
		detail?.name || t("timeline.marker.at", { time: time.toFixed(1) });

	return (
		<Popover open={isEditing} onOpenChange={setIsEditing}>
			<PopoverTrigger asChild>
				<button
					type="button"
					className="absolute top-0 z-20 h-14 w-3 -translate-x-1/2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
					style={{
						left: `${time * TIMELINE_CONSTANTS.PIXELS_PER_SECOND * zoomLevel}px`,
					}}
					title={`${label} (${t("timeline.marker.editHint")})`}
					aria-label={label}
					data-testid="timeline-marker"
					onPointerDown={stopEvent}
					onClick={(event) => {
						// One click goes there; only a double-click opens the editor.
						event.preventDefault();
						event.stopPropagation();
						usePlaybackStore.getState().seek(time);
						openOnSecondClick(event);
					}}
					onContextMenu={(event) => {
						event.preventDefault();
						event.stopPropagation();
						setIsEditing(true);
					}}
				>
					<span
						className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2"
						style={{ backgroundColor: color }}
					/>
					<Bookmark
						className="absolute left-1/2 top-[-1px] size-3 -translate-x-1/2"
						style={{ color, fill: color }}
						aria-hidden="true"
					/>
					{detail?.name ? (
						<span
							className="absolute left-3 top-0 max-w-32 truncate rounded-sm px-1 text-[10px] font-medium leading-4 text-black"
							style={{ backgroundColor: color }}
						>
							{detail.name}
						</span>
					) : null}
				</button>
			</PopoverTrigger>
			<PopoverContent
				align="start"
				className="z-[250] w-60 space-y-3 p-3"
				onPointerDown={stopEvent}
				onClick={stopEvent}
				onContextMenu={stopEvent}
				onEscapeKeyDown={(event) => {
					// While composing, Escape only cancels the input method.
					if (event.isComposing) event.preventDefault();
					else discardName.current = true;
				}}
				data-testid="timeline-marker-editor"
			>
				<BookmarkEditor
					time={time}
					detail={detail}
					discardName={discardName}
					onDone={() => setIsEditing(false)}
				/>
			</PopoverContent>
		</Popover>
	);
}

function BookmarkEditor({
	time,
	detail,
	discardName,
	onDone,
}: {
	time: number;
	detail?: BookmarkDetail;
	discardName: RefObject<boolean>;
	onDone: () => void;
}) {
	const { t } = useTranslation();
	const updateBookmark = useProjectStore((state) => state.updateBookmark);
	const removeBookmark = useProjectStore((state) => state.removeBookmark);
	const [name, setName] = useState(detail?.name ?? "");
	const activeColor = detail?.color ?? DEFAULT_BOOKMARK_COLOR;

	const savedName = useRef(detail?.name ?? "");
	const [projectId] = useState(
		() => useProjectStore.getState().activeProject?.id
	);

	const saveName = () => {
		const nextName = name.trim();
		if (discardName.current || nextName === savedName.current) return;
		if (useProjectStore.getState().activeProject?.id !== projectId) return;
		savedName.current = nextName;
		void updateBookmark({ time, changes: { name: nextName || undefined } });
	};

	// A popover can close without the field ever losing focus (the ruler
	// swallows the press), so save on the way out as well.
	const saveOnClose = useRef(saveName);
	saveOnClose.current = saveName;
	useEffect(() => {
		discardName.current = false;
		return () => saveOnClose.current();
	}, [discardName]);

	return (
		<>
			<Input
				value={name}
				onChange={(event) => setName(event.target.value)}
				onBlur={saveName}
				onKeyDown={(event) => {
					if (event.nativeEvent.isComposing || event.key !== "Enter") return;
					saveName();
					onDone();
				}}
				placeholder={t("timeline.marker.name")}
				aria-label={t("timeline.marker.name")}
				maxLength={80}
				autoFocus
			/>
			<div className="flex items-center justify-between">
				<div
					className="flex gap-1.5"
					role="group"
					aria-label={t("timeline.marker.color")}
				>
					{BOOKMARK_COLOR_NAMES.map((color) => (
						<button
							key={color}
							type="button"
							className={cn(
								"size-5 rounded-full border-2",
								color === activeColor
									? "border-foreground"
									: "border-transparent"
							)}
							style={{ backgroundColor: BOOKMARK_COLORS[color] }}
							onClick={() => void updateBookmark({ time, changes: { color } })}
							aria-label={t(COLOR_LABEL_KEYS[color])}
							aria-pressed={color === activeColor}
						/>
					))}
				</div>
				<Button
					type="button"
					variant="text"
					size="icon"
					onClick={() => {
						discardName.current = true;
						onDone();
						void removeBookmark(time);
					}}
					aria-label={t("timeline.marker.remove")}
					title={t("timeline.marker.remove")}
				>
					<Trash2 className="size-4" aria-hidden="true" />
				</Button>
			</div>
		</>
	);
}

const COLOR_LABEL_KEYS: Record<BookmarkColor, TranslationKey> = {
	blue: "timeline.marker.blue",
	green: "timeline.marker.green",
	yellow: "timeline.marker.yellow",
	orange: "timeline.marker.orange",
	red: "timeline.marker.red",
	purple: "timeline.marker.purple",
};
