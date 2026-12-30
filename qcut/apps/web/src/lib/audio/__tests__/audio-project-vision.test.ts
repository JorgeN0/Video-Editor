import { describe, expect, it } from "vitest";
import type { MediaItem } from "@/stores/media/media-store-types";
import {
	AUDIO_RECOMMENDATION_VISION_METADATA_KEY,
	audioVisionSourceSignature,
	getAudioProjectVisionAnalysis,
	parseAudioProjectVisionEvents,
} from "../audio-project-vision";

function videoMedia({
	metadata,
}: {
	metadata?: MediaItem["metadata"];
} = {}): MediaItem {
	return {
		id: "video-1",
		name: "clip.mp4",
		type: "video",
		file: new File(["video"], "clip.mp4", {
			type: "video/mp4",
			lastModified: 42,
		}),
		duration: 6,
		metadata,
	};
}

describe("audio project vision", () => {
	it("parses fenced timeline JSON and normalizes event fields", () => {
		expect(
			parseAudioProjectVisionEvents({
				value:
					'```json\n[{"start":1,"end":3,"label":"Forest walk","tags":["nature",7,"calm"]}]\n```',
			})
		).toEqual([
			{
				start: 1,
				end: 3,
				label: "Forest walk",
				tags: ["nature", "calm"],
			},
		]);
	});

	it("reads a saved analysis while its source is unchanged", () => {
		const base = videoMedia();
		const mediaItem = videoMedia({
			metadata: {
				[AUDIO_RECOMMENDATION_VISION_METADATA_KEY]: {
					version: 1,
					sourceSignature: audioVisionSourceSignature({ mediaItem: base }),
					analyzedAt: "2026-07-17T00:00:00.000Z",
					events: [
						{ start: 0, end: 2, label: "Beach sunset", tags: ["travel"] },
					],
				},
			},
		});

		expect(getAudioProjectVisionAnalysis({ mediaItem })?.events).toHaveLength(
			1
		);
		expect(
			getAudioProjectVisionAnalysis({
				mediaItem: { ...mediaItem, duration: 7 },
			})
		).toBeNull();
	});
});
