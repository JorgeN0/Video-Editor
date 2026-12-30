import type { MediaItem } from "@/stores/media/media-store-types";
import type { TimelineTrack } from "@/types/timeline";

export const AUDIO_RECOMMENDATION_VISION_METADATA_KEY =
	"audioRecommendationVision";

export interface AudioProjectVisionEvent {
	start: number;
	end: number;
	label: string;
	tags: string[];
}

export interface AudioProjectVisionAnalysis {
	version: 1;
	sourceSignature: string;
	analyzedAt: string;
	events: AudioProjectVisionEvent[];
}

function asRecord({
	value,
}: {
	value: unknown;
}): Record<string, unknown> | null {
	return typeof value === "object" && value !== null
		? (value as Record<string, unknown>)
		: null;
}

function finiteNumber({
	value,
	fallback,
}: {
	value: unknown;
	fallback: number;
}) {
	return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function parseEvent({
	value,
}: {
	value: unknown;
}): AudioProjectVisionEvent | null {
	const record = asRecord({ value });
	if (!record) return null;
	const rawLabel =
		typeof record.label === "string"
			? record.label
			: typeof record.description === "string"
				? record.description
				: "";
	const label = rawLabel.trim();
	if (!label) return null;
	const start = Math.max(0, finiteNumber({ value: record.start, fallback: 0 }));
	const end = Math.max(
		start,
		finiteNumber({ value: record.end, fallback: start })
	);
	const tags = Array.isArray(record.tags)
		? record.tags
				.filter((tag): tag is string => typeof tag === "string")
				.map((tag) => tag.trim())
				.filter(Boolean)
				.slice(0, 24)
		: [];
	return { start, end, label, tags };
}

function parseJsonText({ value }: { value: string }): unknown {
	const cleaned = value
		.replace(/^```(?:json)?\s*/iu, "")
		.replace(/\s*```$/u, "")
		.trim();
	try {
		return JSON.parse(cleaned);
	} catch {
		return null;
	}
}

function eventValues({ value }: { value: unknown }): unknown[] {
	const parsed = typeof value === "string" ? parseJsonText({ value }) : value;
	if (Array.isArray(parsed)) return parsed;
	const record = asRecord({ value: parsed });
	if (!record) return [];
	for (const key of ["events", "timeline", "scenes", "data"] as const) {
		if (Array.isArray(record[key])) return record[key];
	}
	return [];
}

export function parseAudioProjectVisionEvents({
	value,
}: {
	value: unknown;
}): AudioProjectVisionEvent[] {
	return eventValues({ value })
		.map((event) => parseEvent({ value: event }))
		.filter((event): event is AudioProjectVisionEvent => event !== null)
		.slice(0, 200);
}

export function audioVisionSourceSignature({
	mediaItem,
}: {
	mediaItem: MediaItem;
}): string {
	return [
		mediaItem.file.size,
		mediaItem.file.lastModified,
		mediaItem.duration ?? 0,
	].join(":");
}

export function getAudioProjectVisionAnalysis({
	mediaItem,
}: {
	mediaItem: MediaItem;
}): AudioProjectVisionAnalysis | null {
	const metadata = asRecord({ value: mediaItem.metadata });
	const stored = asRecord({
		value: metadata?.[AUDIO_RECOMMENDATION_VISION_METADATA_KEY],
	});
	if (
		stored?.version !== 1 ||
		typeof stored.sourceSignature !== "string" ||
		typeof stored.analyzedAt !== "string" ||
		stored.sourceSignature !== audioVisionSourceSignature({ mediaItem })
	) {
		return null;
	}
	const events = parseAudioProjectVisionEvents({ value: stored.events });
	if (events.length === 0) return null;
	return {
		version: 1,
		sourceSignature: stored.sourceSignature,
		analyzedAt: stored.analyzedAt,
		events,
	};
}

export function audioProjectVisionContext({
	mediaItem,
}: {
	mediaItem: MediaItem;
}): string[] {
	const analysis = getAudioProjectVisionAnalysis({ mediaItem });
	if (!analysis) return [];
	return analysis.events.flatMap((event) => [event.label, ...event.tags]);
}

export function getReferencedProjectVideoMedia({
	mediaItems,
	tracks,
}: {
	mediaItems: readonly MediaItem[];
	tracks: readonly TimelineTrack[];
}): MediaItem[] {
	const referencedMediaIds = new Set(
		tracks
			.filter((track) => track.type === "media")
			.flatMap((track) => track.elements)
			.filter((element) => element.type === "media")
			.map((element) => element.mediaId)
	);
	return mediaItems.filter(
		(mediaItem) =>
			mediaItem.type === "video" && referencedMediaIds.has(mediaItem.id)
	);
}
