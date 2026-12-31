import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVoiceoverRecorder } from "../voiceover-recorder";

const stopTrack = vi.fn();
const closeContext = vi.fn(async () => {});
const getUserMedia = vi.fn();

class FakeMediaRecorder {
	static isTypeSupported = (type: string) => type.startsWith("audio/webm");
	static lastMimeType = "";
	state = "inactive";
	mimeType: string;
	ondataavailable: ((event: { data: Blob }) => void) | null = null;
	onstop: (() => void) | null = null;
	constructor(_stream: unknown, options?: { mimeType: string }) {
		this.mimeType = options?.mimeType ?? "";
		FakeMediaRecorder.lastMimeType = this.mimeType;
	}
	start() {
		this.state = "recording";
	}
	stop() {
		this.state = "inactive";
		this.ondataavailable?.({ data: new Blob(["x"]) });
		this.onstop?.();
	}
}

class FakeAudioContext {
	close = closeContext;
	createAnalyser = () => ({
		fftSize: 4,
		getByteTimeDomainData: (samples: Uint8Array) => samples.fill(192),
	});
	createMediaStreamSource = () => ({ connect: vi.fn() });
	decodeAudioData = async () => ({
		numberOfChannels: 1,
		sampleRate: 8000,
		length: 16_000,
		duration: 2,
		getChannelData: () => new Float32Array(16_000),
	});
}

beforeEach(() => {
	vi.clearAllMocks();
	getUserMedia.mockResolvedValue({ getTracks: () => [{ stop: stopTrack }] });
	vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
	vi.stubGlobal("AudioContext", FakeAudioContext);
	Object.defineProperty(navigator, "mediaDevices", {
		configurable: true,
		value: { getUserMedia },
	});
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe("voice-over recorder", () => {
	it("returns a WAV take with a finite duration and releases the mic", async () => {
		const recorder = createVoiceoverRecorder({ deviceId: "usb" });
		await recorder.start();
		const take = await recorder.stop();

		expect(FakeMediaRecorder.lastMimeType).toBe("audio/webm;codecs=opus");
		expect(getUserMedia.mock.calls[0][0].audio.deviceId).toEqual({
			ideal: "usb",
		});
		expect(take.file.type).toBe("audio/wav");
		expect(take.file.size).toBe(44 + 32_000);
		expect(take.durationSeconds).toBe(2);
		expect(stopTrack).toHaveBeenCalled();
		expect(closeContext).toHaveBeenCalled();
	});

	it("reports the input level", async () => {
		vi.useFakeTimers();
		const onLevel = vi.fn();
		const recorder = createVoiceoverRecorder({ onLevel });
		await recorder.start();
		vi.advanceTimersByTime(100);
		recorder.cancel();

		expect(onLevel).toHaveBeenCalledWith(0.5);
		expect(stopTrack).toHaveBeenCalled();
		expect(closeContext).toHaveBeenCalled();
	});

	it.each([
		["NotAllowedError", "denied"],
		["NotFoundError", "no-device"],
		["NotReadableError", "failed"],
	])("maps %s to %s", async (name, reason) => {
		getUserMedia.mockRejectedValue(new DOMException("no", name));

		await expect(createVoiceoverRecorder().start()).rejects.toMatchObject({
			reason,
		});
	});

	it("says when the microphone goes away mid-take", async () => {
		const track: { stop: () => void; onended?: () => void } = {
			stop: stopTrack,
		};
		getUserMedia.mockResolvedValue({ getTracks: () => [track] });
		const onDisconnect = vi.fn();
		const recorder = createVoiceoverRecorder({ onDisconnect });
		await recorder.start();
		track.onended?.();

		expect(onDisconnect).toHaveBeenCalledTimes(1);
		expect((await recorder.stop()).durationSeconds).toBe(2);
	});

	it("releases a stream that arrives after cancel", async () => {
		const recorder = createVoiceoverRecorder();
		const started = recorder.start();
		recorder.cancel();
		await started;

		expect(stopTrack).toHaveBeenCalled();
	});
});
