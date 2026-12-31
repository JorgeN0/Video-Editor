/**
 * Names and colours for timeline markers.
 *
 * A project stores marker times as plain numbers, which snapping, beat
 * detection and the assistant connector all read. Names and colours live
 * beside them, matched by time, so older projects and those readers keep
 * working unchanged.
 */

import type { BookmarkColor, BookmarkDetail } from "@/types/project";

export const BOOKMARK_COLORS: Record<BookmarkColor, string> = {
	blue: "#3b9eff",
	green: "#3ecf8e",
	yellow: "#f5c542",
	orange: "#ff8a3d",
	red: "#ff5c5c",
	purple: "#b07cff",
};

export const BOOKMARK_COLOR_NAMES = Object.keys(
	BOOKMARK_COLORS
) as BookmarkColor[];

export const DEFAULT_BOOKMARK_COLOR: BookmarkColor = "blue";

const SAME_TIME_SECONDS = 0.001;

const isSameTime = ({ left, right }: { left: number; right: number }) =>
	Math.abs(left - right) < SAME_TIME_SECONDS;

/**
 * The marker a time refers to, within half a frame. Stored times are matched
 * before any rounding: they may come from another frame rate.
 */
export function findBookmarkTime({
	bookmarks = [],
	time,
	fps,
}: {
	bookmarks?: readonly number[];
	time: number;
	fps: number;
}): number | undefined {
	const nearest = (target: number) =>
		bookmarks
			.filter((bookmark) => Math.abs(bookmark - target) <= 0.5 / fps)
			.sort((a, b) => Math.abs(a - target) - Math.abs(b - target))[0];
	// The frame a new marker would take, so none is added right beside one.
	return nearest(time) ?? nearest(Math.round(time * fps) / fps);
}

export function findBookmarkDetail({
	details,
	time,
}: {
	details?: readonly BookmarkDetail[];
	time: number;
}): BookmarkDetail | undefined {
	return details?.find((detail) =>
		isSameTime({ left: detail.time, right: time })
	);
}

export function withoutBookmarkDetail({
	details = [],
	time,
}: {
	details?: readonly BookmarkDetail[];
	time: number;
}): BookmarkDetail[] {
	return details.filter(
		(detail) => !isSameTime({ left: detail.time, right: time })
	);
}

/** Set the name or colour of the marker at `time`, keeping what is not given. */
export function withBookmarkDetail({
	details,
	time,
	changes,
}: {
	details?: readonly BookmarkDetail[];
	time: number;
	changes: Partial<Omit<BookmarkDetail, "time">>;
}): BookmarkDetail[] {
	const merged: BookmarkDetail = {
		...findBookmarkDetail({ details, time }),
		...changes,
		time,
	};
	return [...withoutBookmarkDetail({ details, time }), merged].sort(
		(left, right) => left.time - right.time
	);
}
