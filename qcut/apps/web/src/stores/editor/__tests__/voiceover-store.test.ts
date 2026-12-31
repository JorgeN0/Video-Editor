import {
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import { VoiceoverError } from "@/lib/audio/voiceover-recorder";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useShuttleStore } from "@/stores/editor/shuttle-store";
import { useVoiceoverStore } from "@/stores/editor/voiceover-store";
import { useMediaStore } from "@/stores/media/media-store";
import type { MediaItem } from "@/stores/media/media-store-types";
import { useProjectStore } from "@/stores/project-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";

const recorder = vi.hoisted(() => ({
	start: vi.fn(),
	stop: vi.fn(),
	cancel: vi.fn(),
	options: {} as { onDisconnect?: () => void },
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("sonner", () => ({ toast }));

vi.mock("@/lib/audio/voiceover-recorder", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/lib/audio/voiceover-recorder")>()),
	createVoiceoverRecorder: (options: { onDisconnect?: () => void }) => {
		recorder.options = options;
		return recorder;
	},
}));

vi.mock("@/lib/media/media-processing", () => ({
	processMediaFiles: async (files: File[]) =>
		files.map((file) => ({ name: file.name, type: "audio", file })),
}));

const addMediaItem = vi.fn(
	async (_projectId: string, item: Omit<MediaItem, "id"> & { id?: string }) => {
		const id = item.id ?? "take";
		useMediaStore.setState((state) => ({
			mediaItems: [...state.mediaItems, { ...item, id }],
		}));
		return id;
	}
);

const audioTracks = () =>
	useTimelineStore.getState().tracks.filter((track) => track.type === "audio");

async function startRecording() {
	const started = useVoiceoverStore.getState().begin();
	await vi.advanceTimersByTimeAsync(3000);
	await started;
}

beforeAll(async () => {
	// The timeline and playback stores load each other lazily.
	await vi.dynamicImportSettled();
});

beforeEach(() => {
	vi.useFakeTimers();
	vi.clearAllMocks();
	recorder.start.mockResolvedValue(undefined);
	recorder.stop.mockResolvedValue({
		file: new File(["x"], "voiceover.wav", { type: "audio/wav" }),
		durationSeconds: 2,
	});
	useProjectStore.setState({
		activeProject: { id: "project", fps: 30 } as ReturnType<
			typeof useProjectStore.getState
		>["activeProject"],
	});
	useMediaStore.setState({ mediaItems: [], addMediaItem });
	useTimelineStore.getState().clearTimeline();
	// Something to play along with; without it only the microphone runs.
	useTimelineStore.getState().restoreTracks([
		{
			id: "video",
			name: "Video",
			type: "media",
			elements: [
				{
					id: "clip",
					type: "media",
					name: "Clip",
					mediaId: "clip",
					startTime: 0,
					duration: 60,
					trimStart: 0,
					trimEnd: 0,
				},
			],
		},
	]);
	usePlaybackStore.setState({
		currentTime: 5,
		duration: 60,
		muted: false,
		volume: 0.8,
		isPlaying: false,
		speed: 1,
		loopEnabled: false,
	});
	useVoiceoverStore.setState({ playProjectSound: false, error: null });
});

afterEach(() => {
	useVoiceoverStore.getState().cancel();
	usePlaybackStore.getState().pause();
	vi.useRealTimers();
});

describe("voice-over store", () => {
	it("counts down, then records with playback and the sound muted", async () => {
		const started = useVoiceoverStore.getState().begin();
		expect(useVoiceoverStore.getState().countdown).toBe(3);
		await vi.advanceTimersByTimeAsync(1000);
		expect(useVoiceoverStore.getState().countdown).toBe(2);
		expect(recorder.start).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(2000);
		await started;

		expect(useVoiceoverStore.getState().status).toBe("recording");
		expect(usePlaybackStore.getState().isPlaying).toBe(true);
		expect(usePlaybackStore.getState().muted).toBe(true);
	});

	it("places the take where recording began and restores the sound", async () => {
		await startRecording();
		usePlaybackStore.setState({ currentTime: 20 });
		await useVoiceoverStore.getState().finish();

		const [element] = audioTracks()[0].elements;
		expect(element).toMatchObject({
			name: "Voice-over 1.wav",
			startTime: 5,
			duration: 2,
		});
		expect(useTimelineStore.getState().selectedElements[0].elementId).toBe(
			element.id
		);
		expect(usePlaybackStore.getState()).toMatchObject({
			isPlaying: false,
			muted: false,
			volume: 0.8,
		});
		expect(useVoiceoverStore.getState().status).toBe("idle");
	});

	it("uses another track instead of overlapping, as one undo step", async () => {
		await startRecording();
		await useVoiceoverStore.getState().finish();
		usePlaybackStore.setState({ currentTime: 5 });
		const before = useTimelineStore.getState().history.length;
		await startRecording();
		await useVoiceoverStore.getState().finish();

		expect(audioTracks()).toHaveLength(2);
		expect(audioTracks()[1].elements[0].name).toBe("Voice-over 2.wav");
		expect(useTimelineStore.getState().history).toHaveLength(before + 1);
		useTimelineStore.getState().undo();
		expect(audioTracks()).toHaveLength(1);
	});

	it("cancels during the countdown without opening the mic", async () => {
		const started = useVoiceoverStore.getState().begin();
		useVoiceoverStore.getState().cancel();
		await vi.advanceTimersByTimeAsync(3000);
		await started;

		expect(recorder.start).not.toHaveBeenCalled();
		expect(useVoiceoverStore.getState().status).toBe("idle");
	});

	it("cancels when the project is left and adds nothing", async () => {
		await startRecording();
		useProjectStore.setState({ activeProject: null });

		expect(recorder.cancel).toHaveBeenCalled();
		expect(addMediaItem).not.toHaveBeenCalled();
		expect(usePlaybackStore.getState().muted).toBe(false);
		expect(useVoiceoverStore.getState().status).toBe("idle");
	});

	it("keeps the take and says so when the microphone disconnects", async () => {
		await startRecording();
		recorder.options.onDisconnect?.();
		await vi.advanceTimersByTimeAsync(0);

		expect(useVoiceoverStore.getState().status).toBe("idle");
		expect(audioTracks()[0].elements[0]).toMatchObject({ startTime: 5 });
		expect(toast.error).toHaveBeenCalledWith(
			expect.stringContaining("disconnected")
		);
	});

	it("stops a reverse shuttle before the countdown", async () => {
		useShuttleStore.getState().backward();
		await startRecording();

		expect(useShuttleStore.getState().rate).toBe(0);
		await useVoiceoverStore.getState().finish();
		expect(audioTracks()[0].elements[0].startTime).toBe(5);
	});

	it.each([
		"finish",
		"cancel",
		"error",
		"project switch",
	])("records at 1x without loop and restores both on %s", async (exit) => {
		usePlaybackStore.setState({ speed: 2, loopEnabled: true });
		await startRecording();
		expect(usePlaybackStore.getState()).toMatchObject({
			speed: 1,
			loopEnabled: false,
		});

		if (exit === "error") {
			recorder.stop.mockRejectedValue(new VoiceoverError("failed"));
		}
		if (exit === "cancel") useVoiceoverStore.getState().cancel();
		else if (exit === "project switch") {
			useProjectStore.setState({ activeProject: null });
		} else await useVoiceoverStore.getState().finish();

		expect(usePlaybackStore.getState()).toMatchObject({
			speed: 2,
			loopEnabled: true,
		});
	});

	it.each([
		"stopping",
		"processing",
	])("says the take was not saved when the project closes while %s", async (when) => {
		await startRecording();
		const finished = useVoiceoverStore.getState().finish();
		if (when === "processing") await Promise.resolve();
		useProjectStore.setState({ activeProject: null });
		await finished;

		expect(addMediaItem).not.toHaveBeenCalled();
		expect(toast.error).toHaveBeenCalledWith(
			expect.stringContaining("not saved")
		);
	});

	it("says the take was not placed when the project closes while saving", async () => {
		addMediaItem.mockImplementationOnce(async () => {
			useProjectStore.setState({ activeProject: null });
			return "take";
		});
		await startRecording();
		await useVoiceoverStore.getState().finish();

		expect(toast.error).toHaveBeenCalledWith(
			expect.stringContaining("not added to the timeline")
		);
		expect(audioTracks()).toHaveLength(0);
	});

	it("reports a denied microphone and leaves playback alone", async () => {
		recorder.start.mockRejectedValue(new VoiceoverError("denied"));
		await startRecording();

		expect(useVoiceoverStore.getState()).toMatchObject({
			status: "idle",
			error: "denied",
		});
		expect(usePlaybackStore.getState()).toMatchObject({
			isPlaying: false,
			muted: false,
		});
	});
});
