import { encodeAudioBufferAsWav } from "@/lib/audio/audio-buffer-wav";

export type VoiceoverFailure = "denied" | "no-device" | "failed";

export class VoiceoverError extends Error {
	constructor(readonly reason: VoiceoverFailure) {
		super(`Voice-over recording: ${reason}`);
		this.name = "VoiceoverError";
	}
}

export interface VoiceoverTake {
	file: File;
	durationSeconds: number;
}

export interface VoiceoverRecorder {
	start: () => Promise<void>;
	stop: () => Promise<VoiceoverTake>;
	cancel: () => void;
}

const MIME_TYPES = [
	"audio/webm;codecs=opus",
	"audio/webm",
	"audio/ogg;codecs=opus",
	"audio/mp4",
];
const LEVEL_INTERVAL_MS = 60;

export function toVoiceoverError(error: unknown): VoiceoverError {
	if (error instanceof VoiceoverError) return error;
	const name =
		error instanceof Error || error instanceof DOMException ? error.name : "";
	if (name === "NotAllowedError" || name === "SecurityError") {
		return new VoiceoverError("denied");
	}
	if (name === "NotFoundError" || name === "OverconstrainedError") {
		return new VoiceoverError("no-device");
	}
	return new VoiceoverError("failed");
}

function peakLevel({ samples }: { samples: Uint8Array }): number {
	let peak = 0;
	for (const sample of samples) {
		peak = Math.max(peak, Math.abs(sample - 128) / 128);
	}
	return Math.min(1, peak);
}

/**
 * Chromium's recorder writes webm without a duration, which breaks seeking and
 * export, so the take is decoded and rewritten as WAV.
 */
async function toWavTake({
	context,
	blob,
}: {
	context: AudioContext;
	blob: Blob;
}): Promise<VoiceoverTake> {
	const buffer = await context.decodeAudioData(await blob.arrayBuffer());
	const file = new File([encodeAudioBufferAsWav({ buffer })], "voiceover.wav", {
		type: "audio/wav",
	});
	return { file, durationSeconds: buffer.duration };
}

export function createVoiceoverRecorder({
	deviceId,
	onLevel,
	onDisconnect,
}: {
	deviceId?: string;
	onLevel?: (level: number) => void;
	/** The microphone went away (unplugged) while it was open. */
	onDisconnect?: () => void;
} = {}): VoiceoverRecorder {
	let stream: MediaStream | null = null;
	let context: AudioContext | null = null;
	let recorder: MediaRecorder | null = null;
	let levelTimer: ReturnType<typeof setInterval> | null = null;
	let stopped: Promise<void> = Promise.resolve();
	let cancelled = false;
	const chunks: Blob[] = [];

	const release = () => {
		if (levelTimer !== null) clearInterval(levelTimer);
		levelTimer = null;
		for (const track of stream?.getTracks() ?? []) track.stop();
		stream = null;
		void context?.close().catch(() => {});
		context = null;
	};

	const meter = ({ source }: { source: MediaStream }) => {
		if (!context) return;
		const analyser = context.createAnalyser();
		context.createMediaStreamSource(source).connect(analyser);
		const samples = new Uint8Array(analyser.fftSize);
		levelTimer = setInterval(() => {
			analyser.getByteTimeDomainData(samples);
			onLevel?.(peakLevel({ samples }));
		}, LEVEL_INTERVAL_MS);
	};

	const open = async () => {
		const media = await navigator.mediaDevices.getUserMedia({
			audio: {
				...(deviceId ? { deviceId: { ideal: deviceId } } : {}),
				echoCancellation: true,
				noiseSuppression: true,
				autoGainControl: true,
			},
		});
		stream = media;
		// Cancelled while the permission request was pending.
		if (cancelled) return release();
		context = new AudioContext();
		meter({ source: media });
		const mimeType = MIME_TYPES.find((type) =>
			MediaRecorder.isTypeSupported(type)
		);
		recorder = new MediaRecorder(media, mimeType ? { mimeType } : undefined);
		recorder.ondataavailable = (event) => {
			if (event.data.size > 0) chunks.push(event.data);
		};
		stopped = new Promise((resolve) => {
			if (recorder) recorder.onstop = () => resolve();
		});
		recorder.start();
		// `ended` only fires when the device goes away, not on our own stop().
		for (const track of media.getTracks()) {
			track.onended = () => onDisconnect?.();
		}
	};

	return {
		start: async () => {
			try {
				await open();
			} catch (error) {
				release();
				throw toVoiceoverError(error);
			}
		},
		stop: async () => {
			try {
				if (!recorder || !context) throw new VoiceoverError("failed");
				// An unplugged microphone leaves the recorder already inactive.
				if (recorder.state !== "inactive") recorder.stop();
				await stopped;
				const blob = new Blob(chunks, { type: recorder.mimeType });
				return await toWavTake({ context, blob });
			} catch (error) {
				throw toVoiceoverError(error);
			} finally {
				release();
			}
		},
		cancel: () => {
			cancelled = true;
			if (recorder && recorder.state !== "inactive") recorder.stop();
			release();
		},
	};
}
