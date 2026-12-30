import { useCallback, useEffect, useRef } from "react";
import type { MediaAudioSettings, MediaElement } from "@/types/timeline";
import type { MediaItem } from "@/stores/media/media-store-types";
import { useMediaStore } from "@/stores/media/media-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import { useProjectStore } from "@/stores/project-store";
import { normalizeMediaAudioSettings } from "@/lib/audio/audio-properties";
import { processQcutLocalDenoise } from "@/lib/audio/qcut-local-audio";
import { platform } from "@qcut/platform-core";
import type { QcutAudioProcessResult } from "../../../../../../../electron/qcut-audio-runtime-contract";

type PersistSettings = ({
	next,
	history,
}: {
	next: MediaAudioSettings;
	history?: boolean;
}) => void;

function message(error: unknown): string {
	return error instanceof Error ? error.message : "Audio processing failed";
}

async function addQcutLocalAudioMedia({
	projectId,
	result,
	name,
	duration,
	metadata,
	signal,
}: {
	projectId: string;
	result: QcutAudioProcessResult;
	name: string;
	duration: number;
	metadata: Record<string, unknown>;
	signal: AbortSignal;
}): Promise<string> {
	const data = await platform().files.readFile(result.outputPath);
	if (signal.aborted) throw new Error("Audio processing was cancelled");
	if (!data) throw new Error("Unable to read Offcut local audio result");
	const fileName = name.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+/, "");
	const file = new File([new Uint8Array(data)], fileName, {
		type: "audio/flac",
	});
	return useMediaStore.getState().addMediaItem(projectId, {
		name: fileName,
		type: "audio",
		file,
		url: URL.createObjectURL(file),
		localPath: result.outputPath,
		isLocalFile: true,
		duration,
		metadata: {
			...metadata,
			provider: result.provider,
			engine: result.engine,
			cacheKey: result.cacheKey,
			cacheHit: result.cacheHit,
			sha256: result.sha256,
		},
	});
}

export function useAudioAiActions({
	element,
	trackId,
	mediaItem,
	duration,
	settings,
	persistSettings,
}: {
	element: MediaElement;
	trackId: string;
	mediaItem: MediaItem | undefined;
	duration: number;
	settings: MediaAudioSettings;
	persistSettings: PersistSettings;
}) {
	const projectId = useProjectStore((state) => state.activeProject?.id);
	const pushHistory = useTimelineStore((state) => state.pushHistory);
	const controllerRef = useRef<AbortController | null>(null);

	useEffect(
		() => () => {
			controllerRef.current?.abort();
		},
		[]
	);

	const latestSettings = useCallback(() => {
		const latest = useTimelineStore
			.getState()
			._tracks.find((track) => track.id === trackId)
			?.elements.find((candidate) => candidate.id === element.id);
		return latest?.type === "media"
			? normalizeMediaAudioSettings({ element: latest })
			: settings;
	}, [element.id, settings, trackId]);

	const begin = useCallback(() => {
		if (!projectId || !mediaItem) {
			throw new Error(
				"The selected clip is not available in the media library"
			);
		}
		controllerRef.current?.abort();
		const controller = new AbortController();
		controllerRef.current = controller;
		pushHistory();
		return { controller, mediaItem, projectId };
	}, [mediaItem, projectId, pushHistory]);
	const isCurrentOperation = useCallback(
		({ controller }: { controller: AbortController }) =>
			controllerRef.current === controller && !controller.signal.aborted,
		[]
	);
	const finishOperation = useCallback(
		({ controller }: { controller: AbortController }) => {
			if (controllerRef.current === controller) controllerRef.current = null;
		},
		[]
	);

	const runAiDenoise = useCallback(async () => {
		let operation: ReturnType<typeof begin>;
		try {
			operation = begin();
		} catch (error) {
			throw new Error(message(error));
		}
		const current = latestSettings();
		persistSettings({
			next: {
				...current,
				denoise: {
					...current.denoise,
					enabled: true,
					mode: "ai",
					status: "processing",
					error: undefined,
				},
			},
			history: false,
		});
		try {
			const result = await processQcutLocalDenoise({
				mediaItem: operation.mediaItem,
				settings: current,
				requestId: crypto.randomUUID(),
				signal: operation.controller.signal,
			});
			if (!isCurrentOperation(operation)) return;
			const processedMediaId = await addQcutLocalAudioMedia({
				projectId: operation.projectId,
				result,
				name: `${element.name}-qcut-denoised.flac`,
				duration,
				metadata: {
					source: "audio-qcut-local-denoise",
					model: "qcut-spectral-denoise-v1",
					sourceMediaId: element.mediaId,
				},
				signal: operation.controller.signal,
			});
			if (!isCurrentOperation(operation)) return;
			const latest = latestSettings();
			persistSettings({
				next: {
					...latest,
					denoise: {
						...latest.denoise,
						enabled: true,
						mode: "ai",
						status: "ready",
						processedMediaId,
						error: undefined,
					},
				},
				history: false,
			});
			finishOperation(operation);
		} catch (error) {
			if (!isCurrentOperation(operation)) return;
			const latest = latestSettings();
			persistSettings({
				next: {
					...latest,
					denoise: {
						...latest.denoise,
						mode: "ai",
						status: "error",
						error: message(error),
					},
				},
				history: false,
			});
			finishOperation(operation);
			throw error;
		}
	}, [
		begin,
		duration,
		element,
		finishOperation,
		isCurrentOperation,
		latestSettings,
		persistSettings,
	]);

	return { runAiDenoise };
}
