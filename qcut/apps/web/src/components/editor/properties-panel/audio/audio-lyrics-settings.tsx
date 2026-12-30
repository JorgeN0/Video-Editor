import { ListMusic, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
	buildKaraokeCaptionElements,
	retimeLyricsWords,
} from "@/lib/audio/audio-lyrics";
import { normalizeMediaAudioSettings } from "@/lib/audio/audio-properties";
import { useMediaPanelStore } from "@/components/editor/media-panel/store";
import { useProjectStore } from "@/stores/project-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import { useWordTimelineStore } from "@/stores/timeline/word-timeline-store";
import type { AudioLyricsWord, MediaElement } from "@/types/timeline";
import { WORD_FILTER_STATE, type WordItem } from "@/types/word-timeline";
import type { AudioSettingsEditorBindings } from "./audio-properties-types";
import { useTranslation } from "@/lib/i18n";

function editableWords({ words }: { words: AudioLyricsWord[] }): WordItem[] {
	return words.map((word) => ({
		id: word.id,
		text: word.text,
		start: word.start,
		end: word.end,
		type: word.type,
		speaker_id: word.speakerId,
		filterState: WORD_FILTER_STATE.NONE,
	}));
}

function persistedWords({ words }: { words: WordItem[] }): AudioLyricsWord[] {
	return words.map((word) => ({
		id: word.id,
		text: word.text,
		start: word.start,
		end: word.end,
		type: word.type,
		speakerId: word.speaker_id,
	}));
}

export function AudioLyricsSettings({
	element,
	trackId,
	bindings,
}: {
	element: MediaElement;
	trackId: string;
	bindings: AudioSettingsEditorBindings;
}) {
	const { t } = useTranslation();
	const fps = useProjectStore((state) => state.activeProject?.fps ?? 30);
	const addTrackByStackingPolicy = useTimelineStore(
		(state) => state.addTrackByStackingPolicy
	);
	const addElementToTrack = useTimelineStore(
		(state) => state.addElementToTrack
	);
	const removeTrack = useTimelineStore((state) => state.removeTrack);
	const tracks = useTimelineStore((state) => state.tracks);
	const wordEditorData = useWordTimelineStore((state) => state.data);
	const [draft, setDraft] = useState(bindings.settings.lyrics.text);
	const lyrics = bindings.settings.lyrics;

	useEffect(() => setDraft(lyrics.text), [lyrics.text]);

	const latestSettings = () => {
		const latest = useTimelineStore
			.getState()
			.tracks.find((track) => track.id === trackId)
			?.elements.find((candidate) => candidate.id === element.id);
		return latest?.type === "media"
			? normalizeMediaAudioSettings({ element: latest })
			: bindings.settings;
	};
	const updateLyrics = ({ nextLyrics }: { nextLyrics: typeof lyrics }) => {
		const current = latestSettings();
		bindings.onSettingsChange({ ...current, lyrics: nextLyrics });
	};
	const saveDraft = () => {
		// Untimed lyrics are spread evenly across the clip's trimmed source range.
		const sourceWords =
			lyrics.words.length > 0
				? editableWords({ words: lyrics.words })
				: [
						{
							id: `lyrics-${element.id}-0`,
							text: "",
							start: element.trimStart,
							end: element.duration - element.trimEnd,
							type: "word" as const,
							filterState: WORD_FILTER_STATE.NONE,
						},
					];
		const words = retimeLyricsWords({ text: draft, words: sourceWords });
		if (words.length === 0) {
			toast.error(t("audioProperties.lyrics.required"));
			return;
		}
		updateLyrics({
			nextLyrics: {
				...lyrics,
				status: "ready",
				text: draft.trim(),
				words: persistedWords({ words }),
				error: undefined,
			},
		});
		toast.success(t("audioProperties.lyrics.saved"));
	};
	const openWordEditor = () => {
		useWordTimelineStore.getState().loadFromData(
			{
				text: lyrics.text,
				language_code: lyrics.language ?? "unknown",
				language_probability: 1,
				words: editableWords({ words: lyrics.words }),
			},
			`${element.name}-lyrics.json`
		);
		useMediaPanelStore.getState().setActiveTab("word-timeline");
	};
	const syncFromWordEditor = () => {
		const data = wordEditorData;
		if (!data) return;
		updateLyrics({
			nextLyrics: {
				...lyrics,
				status: "ready",
				text: data.text,
				language: data.language_code,
				words: persistedWords({ words: data.words }),
				error: undefined,
			},
		});
		toast.success(t("audioProperties.lyrics.synced"));
	};
	const createKaraokeTrack = () => {
		const captions = buildKaraokeCaptionElements({
			element,
			words: editableWords({ words: lyrics.words }),
			language: lyrics.language ?? "unknown",
			fps,
		});
		if (captions.length === 0) {
			toast.error(t("audioProperties.lyrics.noTiming"));
			return;
		}
		if (
			lyrics.captionTrackId &&
			tracks.some((track) => track.id === lyrics.captionTrackId)
		) {
			removeTrack(lyrics.captionTrackId);
		}
		const captionTrackId = addTrackByStackingPolicy("captions");
		for (const caption of captions) {
			addElementToTrack(captionTrackId, caption, {
				pushHistory: false,
				selectElement: false,
			});
		}
		updateLyrics({
			nextLyrics: { ...lyrics, captionTrackId },
		});
		toast.success(
			t("audioProperties.lyrics.karaokeCreated", { count: captions.length })
		);
	};
	return (
		<div
			className="divide-y divide-border/70"
			data-testid="audio-lyrics-settings"
		>
			<section className="space-y-3 py-3">
				<div className="flex items-center gap-2">
					<label htmlFor={`lyrics-${element.id}`} className="text-xs">
						{t("audioProperties.lyrics.title")}
					</label>
					<span className="ml-auto text-[10px] text-muted-foreground">
						{lyrics.language ?? "--"}
					</span>
				</div>
				<Textarea
					id={`lyrics-${element.id}`}
					value={draft}
					onChange={(event) => setDraft(event.target.value)}
					rows={7}
					className="resize-y text-xs leading-5"
				/>
				<div className="grid grid-cols-2 gap-2">
					<Button type="button" variant="outline" size="sm" onClick={saveDraft}>
						<Save className="size-3.5" />
						{t("audioProperties.lyrics.save")}
					</Button>
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={lyrics.status !== "ready"}
						onClick={openWordEditor}
					>
						<ListMusic className="size-3.5" />
						{t("audioProperties.lyrics.wordEditor")}
					</Button>
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={!wordEditorData}
						onClick={syncFromWordEditor}
					>
						{t("audioProperties.lyrics.sync")}
					</Button>
					<Button
						type="button"
						variant="default"
						size="sm"
						disabled={lyrics.status !== "ready"}
						onClick={createKaraokeTrack}
					>
						<ListMusic className="size-3.5" />
						{lyrics.captionTrackId
							? t("audioProperties.lyrics.karaokeUpdate")
							: t("audioProperties.lyrics.karaokeAdd")}
					</Button>
				</div>
			</section>
		</div>
	);
}
