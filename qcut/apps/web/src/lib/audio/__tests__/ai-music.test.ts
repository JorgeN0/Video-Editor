import { describe, expect, it } from "vitest";
import { projectAudioToSound } from "../ai-music";

describe("AI music", () => {
	it("maps project audio back into a directly reusable library item", () => {
		const sound = projectAudioToSound({
			mediaItem: {
				id: "music-media",
				name: "generated-track.mp3",
				type: "audio",
				file: new File(["audio"], "generated-track.mp3", {
					type: "audio/mpeg",
				}),
				url: "blob:ai-music",
				duration: 42.5,
				metadata: {
					source: "ai-music",
					prompt: "Cinematic ambient",
					bpm: 84,
				},
			},
		});

		expect(sound).toMatchObject({
			mediaId: "music-media",
			previewUrl: "blob:ai-music",
			duration: 42.5,
			source: "project",
			kind: "music",
			bpm: 84,
		});
	});
});
