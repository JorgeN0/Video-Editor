import { toast } from "sonner";
import { create } from "zustand";
import {
	createVoiceoverRecorder,
	toVoiceoverError,
	type VoiceoverFailure,
	type VoiceoverRecorder,
	type VoiceoverTake,
} from "@/lib/audio/voiceover-recorder";
import { debugError } from "@/lib/debug/debug-config";
import { translate, type TranslationKey } from "@/lib/i18n";
import { processMediaFiles } from "@/lib/media/media-processing";
import { generateUUID } from "@/lib/utils";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useShuttleStore } from "@/stores/editor/shuttle-store";
import { useLocaleStore } from "@/stores/locale-store";
import { useMediaStore } from "@/stores/media/media-store";
import { useProjectStore } from "@/stores/project-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";

export type VoiceoverStatus = "idle" | "countdown" | "recording" | "saving";

const DEVICE_KEY = "voiceover.deviceId";
const PLAY_SOUND_KEY = "voiceover.playProjectSound";
const COUNTDOWN_FROM = 3;
const ELAPSED_INTERVAL_MS = 200;

interface VoiceoverState {
	status: VoiceoverStatus;
	countdown: number;
	level: number;
	elapsedSeconds: number;
	deviceId: string | null;
	playProjectSound: boolean;
	error: VoiceoverFailure | null;
	setDeviceId: (deviceId: string) => void;
	setPlayProjectSound: (play: boolean) => void;
	clearError: () => void;
	begin: () => Promise<void>;
	finish: () => Promise<void>;
	cancel: () => void;
}

interface Session {
	projectId: string;
	startTime: number;
	recorder: VoiceoverRecorder | null;
	ticker: ReturnType<typeof setInterval> | null;
	mutedByUs: boolean;
	/** Puts back the preview speed and loop changed for the take. */
	restorePlayback: (() => void) | null;
	unwatchProject: () => void;
}

let session: Session | null = null;

const IDLE = {
	status: "idle",
	countdown: 0,
	level: 0,
	elapsedSeconds: 0,
} as const;

const activeProjectId = () => useProjectStore.getState().activeProject?.id;

const message = (key: TranslationKey) =>
	translate({ locale: useLocaleStore.getState().locale, key });

const wait = (ms: number) =>
	new Promise<void>((resolve) => {
		setTimeout(resolve, ms);
	});

/** Stops the timers, the playback we started and restores the editor's sound. */
function release({ current }: { current: Session }) {
	current.unwatchProject();
	if (current.ticker !== null) clearInterval(current.ticker);
	current.ticker = null;
	const playback = usePlaybackStore.getState();
	if (current.recorder && playback.isPlaying) playback.pause();
	if (current.mutedByUs) playback.unmute();
	current.mutedByUs = false;
	current.restorePlayback?.();
	current.restorePlayback = null;
}

function nextTakeName(): string {
	const numbers = useMediaStore
		.getState()
		.mediaItems.map((item) =>
			Number(/^Voice-over (\d+)\.wav$/i.exec(item.name)?.[1] ?? 0)
		);
	return `Voice-over ${Math.max(0, ...numbers) + 1}.wav`;
}

/** Imports the take the way a user's audio file is imported. */
async function importTake({
	projectId,
	take,
}: {
	projectId: string;
	take: VoiceoverTake;
}): Promise<string | null> {
	const file = new File([take.file], nextTakeName(), { type: take.file.type });
	const [item] = await processMediaFiles([file]);
	if (!item) throw new Error("The recording could not be processed");
	// Adding now would list the take in whatever project is open instead.
	if (activeProjectId() !== projectId) return null;
	const id = generateUUID();
	try {
		await useMediaStore.getState().addMediaItem(projectId, {
			...item,
			id,
			duration: take.durationSeconds,
		});
	} catch (error) {
		// The store keeps an unsaved item and reports why: still place it.
		const kept = useMediaStore
			.getState()
			.mediaItems.some((candidate) => candidate.id === id);
		if (!kept) throw error;
	}
	return id;
}

/** One undo step: either the element or the new track records the history. */
function placeTake({
	mediaId,
	startTime,
	duration,
}: {
	mediaId: string;
	startTime: number;
	duration: number;
}): boolean {
	const media = useMediaStore
		.getState()
		.mediaItems.find((item) => item.id === mediaId);
	if (!media) return false;
	const timeline = useTimelineStore.getState();
	const free = timeline.tracks.find(
		(track) =>
			track.type === "audio" &&
			!track.locked &&
			!timeline.checkElementOverlap(track.id, startTime, duration)
	);
	const trackId = free?.id ?? timeline.addTrack("audio");
	const elementId = useTimelineStore.getState().addElementToTrack(
		trackId,
		{
			type: "media",
			mediaId,
			name: media.name,
			duration,
			startTime,
			trimStart: 0,
			trimEnd: 0,
		},
		{ pushHistory: Boolean(free), selectElement: true }
	);
	return elementId !== null;
}

export const useVoiceoverStore = create<VoiceoverState>((set, get) => {
	const fail = ({ current, error }: { current: Session; error: unknown }) => {
		debugError("[Voiceover] Recording failed", error);
		current.recorder?.cancel();
		release({ current });
		session = null;
		set({ ...IDLE, error: toVoiceoverError(error).reason });
	};

	const countDown = async ({ current }: { current: Session }) => {
		for (let count = COUNTDOWN_FROM; count > 0; count -= 1) {
			set({ countdown: count });
			await wait(1000);
			if (session !== current) return false;
		}
		return true;
	};

	const record = async ({ current }: { current: Session }) => {
		const recorder = createVoiceoverRecorder({
			deviceId: get().deviceId ?? undefined,
			onLevel: (level) => set({ level }),
			onDisconnect: () => {
				if (session !== current || get().status !== "recording") return;
				toast.error(message("voiceover.disconnected"));
				void get().finish();
			},
		});
		current.recorder = recorder;
		await recorder.start();
		if (session !== current) return recorder.cancel();

		const playback = usePlaybackStore.getState();
		if (!get().playProjectSound && !playback.muted) {
			playback.mute();
			current.mutedByUs = true;
		}
		// Narration only stays in sync at 1x, and a loop would wrap the picture.
		const { speed, loopEnabled } = playback;
		playback.setSpeed(1);
		usePlaybackStore.setState({ loopEnabled: false });
		current.restorePlayback = () => {
			usePlaybackStore.getState().setSpeed(speed);
			usePlaybackStore.setState({ loopEnabled });
		};
		const startedAt = performance.now();
		current.ticker = setInterval(() => {
			set({ elapsedSeconds: (performance.now() - startedAt) / 1000 });
		}, ELAPSED_INTERVAL_MS);
		set({ status: "recording", countdown: 0 });
		// The playhead may have been moved during the countdown.
		current.startTime = usePlaybackStore.getState().currentTime;
		// Playing from the end of the project starts over at 0, which is not
		// what someone adding a take after the last clip is recording to.
		if (
			current.startTime <
			useTimelineStore.getState().getTotalDuration() - 0.1
		) {
			usePlaybackStore.getState().play();
		}
	};

	const save = async ({
		current,
		take,
	}: {
		current: Session;
		take: VoiceoverTake;
	}) => {
		const { projectId, startTime } = current;
		// The media store can only add to the open project safely.
		const mediaId =
			activeProjectId() === projectId
				? await importTake({ projectId, take })
				: null;
		if (mediaId === null) {
			toast.error(message("voiceover.notSaved"));
			return;
		}
		if (activeProjectId() !== projectId) {
			toast.error(message("voiceover.notPlaced"));
			return;
		}
		const duration = take.durationSeconds;
		if (!placeTake({ mediaId, startTime, duration })) {
			throw new Error("The recording could not be placed on the timeline");
		}
		toast.success(message("voiceover.added"));
	};

	return {
		...IDLE,
		deviceId: localStorage.getItem(DEVICE_KEY),
		playProjectSound: localStorage.getItem(PLAY_SOUND_KEY) === "true",
		error: null,

		setDeviceId: (deviceId) => {
			localStorage.setItem(DEVICE_KEY, deviceId);
			set({ deviceId });
		},
		setPlayProjectSound: (play) => {
			localStorage.setItem(PLAY_SOUND_KEY, String(play));
			set({ playProjectSound: play });
		},
		clearError: () => set({ error: null }),

		begin: async () => {
			const projectId = activeProjectId();
			if (get().status !== "idle" || !projectId) return;
			// Also ends reverse shuttle, which would keep moving the playhead.
			useShuttleStore.getState().stop();
			const current: Session = {
				projectId,
				startTime: usePlaybackStore.getState().currentTime,
				recorder: null,
				ticker: null,
				mutedByUs: false,
				restorePlayback: null,
				unwatchProject: useProjectStore.subscribe(() => {
					if (activeProjectId() !== projectId) get().cancel();
				}),
			};
			session = current;
			set({ status: "countdown", error: null });
			try {
				if (await countDown({ current })) await record({ current });
			} catch (error) {
				if (session === current) fail({ current, error });
			}
		},

		finish: async () => {
			const current = session;
			if (get().status === "countdown") return get().cancel();
			if (get().status !== "recording" || !current?.recorder) return;
			set({ status: "saving", level: 0 });
			try {
				const pending = current.recorder.stop();
				release({ current });
				await save({ current, take: await pending });
				session = null;
				set(IDLE);
			} catch (error) {
				fail({ current, error });
			}
		},

		cancel: () => {
			const current = session;
			// A take that is being saved is already the user's: let it finish.
			if (!current || get().status === "saving") return;
			session = null;
			current.recorder?.cancel();
			release({ current });
			set(IDLE);
		},
	};
});
