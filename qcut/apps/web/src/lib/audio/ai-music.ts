import type { MediaItem } from "@/stores/media/media-store-types";
import type { SoundEffect } from "@/types/sounds";

function stableProjectAudioId({ mediaId }: { mediaId: string }): number {
	let hash = 2_166_136_261;
	for (const char of mediaId) {
		hash ^= char.charCodeAt(0);
		hash = Math.imul(hash, 16_777_619);
	}
	return -Math.max(1, hash >>> 0);
}

export function projectAudioToSound({
	mediaItem,
}: {
	mediaItem: MediaItem;
}): SoundEffect {
	const metadata = mediaItem.metadata ?? {};
	const isAiMusic = metadata.source === "ai-music";
	const bpm = typeof metadata.bpm === "number" ? metadata.bpm : undefined;
	return {
		id: stableProjectAudioId({ mediaId: mediaItem.id }),
		mediaId: mediaItem.id,
		name: mediaItem.name,
		description:
			typeof metadata.prompt === "string" ? metadata.prompt : "Project audio",
		url: mediaItem.url ?? "",
		previewUrl: mediaItem.url,
		downloadUrl: mediaItem.url,
		duration: mediaItem.duration ?? 0,
		filesize: mediaItem.file?.size ?? 0,
		type: "audio",
		channels: 2,
		bitrate: 0,
		bitdepth: 0,
		samplerate: 44_100,
		username: isAiMusic ? "MiniMax Music" : "Offcut Project",
		tags: isAiMusic ? ["ai", "music", "project"] : ["project", "audio"],
		license: isAiMusic ? "AI generated" : "Project media",
		created: new Date(mediaItem.file?.lastModified ?? Date.now()).toISOString(),
		downloads: 0,
		rating: 0,
		ratingCount: 0,
		source: "project",
		kind: "music",
		bpm,
		moods: isAiMusic ? ["AI generated"] : undefined,
		scenes: ["project"],
		loopable: false,
		artworkColors: isAiMusic ? ["#166534", "#86efac"] : ["#374151", "#d1d5db"],
		artworkUrl:
			typeof metadata.artworkUrl === "string" ? metadata.artworkUrl : undefined,
	};
}
