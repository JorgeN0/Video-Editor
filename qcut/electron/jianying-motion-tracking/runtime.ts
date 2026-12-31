import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type {
	JianyingMotionTrackingProgress,
	JianyingMotionTrackingRect,
	JianyingMotionTrackingRequest,
	JianyingMotionTrackingResult,
	JianyingMotionTrackingStatus,
} from "./jianying-motion-tracking-contract.js";
import { getFFmpegPath, getFFprobePath } from "../ffmpeg/paths.js";
import { resolveJianyingMotionTrackingBridge } from "./bridge-resolver.js";
import { validateNativeTrackingResult } from "./native-result.js";
import {
	motionTrackingAbortError,
	runMotionTrackingProcess,
} from "./process-runner.js";
import {
	defaultTrackingRuntimeRoot,
	JIANYING_MOTION_TRACKING_ROUTE,
	verifyTrackingRuntimeSnapshot,
} from "./runtime-assets.js";
import {
	anchorFrameIndex,
	buildRgbDecodeArguments,
	inspectMotionTrackingVideo,
	requireBoundedRawDecode,
	requireMotionTrackingSourceFile,
	trackingDimensions,
} from "./video-input.js";

const NETWORK_DENY_PROFILE = "(version 1) (allow default) (deny network*)";

type ProgressCallback = (
	progress: Omit<JianyingMotionTrackingProgress, "taskId">
) => void;

function runtimeRoot() {
	return path.resolve(
		process.env.QCUT_JIANYING_MOTION_TRACKING_RUNTIME ??
			defaultTrackingRuntimeRoot()
	);
}

function requireFiniteNumber({
	label,
	maximum,
	minimum,
	value,
}: {
	label: string;
	maximum: number;
	minimum: number;
	value: number;
}) {
	if (!Number.isFinite(value) || value < minimum || value > maximum) {
		throw new Error(`${label} is out of the allowed range`);
	}
	return value;
}

function validateRect({ rect }: { rect: JianyingMotionTrackingRect }) {
	if (!rect || typeof rect !== "object") {
		throw new Error("The motion tracking task is missing an initial box");
	}
	const left = requireFiniteNumber({
		label: "Initial box left",
		maximum: 1,
		minimum: 0,
		value: rect.left,
	});
	const top = requireFiniteNumber({
		label: "Initial box top",
		maximum: 1,
		minimum: 0,
		value: rect.top,
	});
	const right = requireFiniteNumber({
		label: "Initial box right",
		maximum: 1,
		minimum: 0,
		value: rect.right,
	});
	const bottom = requireFiniteNumber({
		label: "Initial box bottom",
		maximum: 1,
		minimum: 0,
		value: rect.bottom,
	});
	if (left >= right || top >= bottom) {
		throw new Error("The initial box must have a positive area");
	}
	return { bottom, left, right, top };
}

function validateRequest({
	request,
}: {
	request: JianyingMotionTrackingRequest;
}) {
	if (
		!request ||
		typeof request !== "object" ||
		typeof request.taskId !== "string" ||
		!request.taskId.trim() ||
		request.taskId.length > 200
	) {
		throw new Error("The motion tracking task is missing a valid taskId");
	}
	if (
		typeof request.sourcePath !== "string" ||
		!path.isAbsolute(request.sourcePath)
	) {
		throw new Error("Motion tracking media must use an absolute path");
	}
	if (
		request.direction !== "backward" &&
		request.direction !== "both" &&
		request.direction !== "forward"
	) {
		throw new Error("Invalid motion tracking direction");
	}
	const rangeStartTimeSeconds = requireFiniteNumber({
		label: "Tracking start",
		maximum: 24 * 60 * 60,
		minimum: 0,
		value: request.rangeStartTimeSeconds,
	});
	const rangeEndTimeSeconds = requireFiniteNumber({
		label: "Tracking end",
		maximum: 24 * 60 * 60,
		minimum: 0,
		value: request.rangeEndTimeSeconds,
	});
	const anchorTimeSeconds = requireFiniteNumber({
		label: "Tracking anchor",
		maximum: 24 * 60 * 60,
		minimum: 0,
		value: request.anchorTimeSeconds,
	});
	if (
		rangeEndTimeSeconds <= rangeStartTimeSeconds ||
		anchorTimeSeconds < rangeStartTimeSeconds ||
		anchorTimeSeconds > rangeEndTimeSeconds
	) {
		throw new Error("Invalid motion tracking time range");
	}
	return {
		...request,
		anchorTimeSeconds,
		initialRect: validateRect({ rect: request.initialRect }),
		rangeEndTimeSeconds,
		rangeStartTimeSeconds,
	};
}

async function jianyingProcesses() {
	const result = await runMotionTrackingProcess({
		acceptedExitCodes: [0, 1],
		command: "/usr/bin/pgrep",
		args: ["-fal", "^/Applications/VideoFusion-macOS\\.app/"],
		timeoutMs: 5000,
	});
	return result.stdout.trim().split("\n").filter(Boolean);
}

async function requireJianyingStopped() {
	if ((await jianyingProcesses()).length > 0) {
		throw new Error(
			"Quit JianYing completely before running local Bingo motion tracking"
		);
	}
}

export async function inspectJianyingMotionTracking(): Promise<JianyingMotionTrackingStatus> {
	const platformSupported =
		process.platform === "darwin" && process.arch === "arm64";
	const base = {
		available: false,
		localOnly: true as const,
		offlineReady: false,
		platformSupported,
		route: JIANYING_MOTION_TRACKING_ROUTE,
	};
	if (!platformSupported) {
		return {
			...base,
			message: "Local Bingo motion tracking supports only Apple Silicon macOS",
		};
	}
	const selectedRuntimeRoot = runtimeRoot();
	try {
		const manifest = await verifyTrackingRuntimeSnapshot({
			snapshotPath: selectedRuntimeRoot,
		});
		const bridgePath = await resolveJianyingMotionTrackingBridge({
			runtimeRoot: selectedRuntimeRoot,
			runtimeSha256: manifest.core.sha256,
		});
		if (!bridgePath) {
			return {
				...base,
				appVersion: manifest.app.version,
				coreSha256: manifest.core.sha256,
				coreUuid: manifest.core.uuid,
				message:
					"The private runtime is cached, but the local bridge is unavailable",
				runtimeRoot: selectedRuntimeRoot,
			};
		}
		const running = (await jianyingProcesses()).length > 0;
		return {
			...base,
			available: !running,
			appVersion: manifest.app.version,
			coreSha256: manifest.core.sha256,
			coreUuid: manifest.core.uuid,
			message: running
				? "The private runtime is ready. You can track after quitting JianYing"
				: "The private JianYing 11.3.0 Bingo oracle is ready",
			offlineReady: true,
			runtimeRoot: selectedRuntimeRoot,
		};
	} catch (error) {
		return {
			...base,
			message:
				error instanceof Error
					? error.message
					: "Could not verify the local motion tracking runtime",
			runtimeRoot: selectedRuntimeRoot,
		};
	}
}

export async function trackWithJianyingMotionRuntime({
	onProgress,
	request: requestValue,
	signal,
}: {
	onProgress?: ProgressCallback;
	request: JianyingMotionTrackingRequest;
	signal?: AbortSignal;
}): Promise<JianyingMotionTrackingResult> {
	const request = validateRequest({ request: requestValue });
	const report = ({
		progress,
		stage,
		status,
	}: Omit<JianyingMotionTrackingProgress, "taskId">) =>
		onProgress?.({ progress, stage, status });
	report({
		progress: 2,
		stage: "verify",
		status: "Verifying the private runtime",
	});
	await Promise.all([
		requireMotionTrackingSourceFile({ sourcePath: request.sourcePath }),
		requireJianyingStopped(),
	]);
	const selectedRuntimeRoot = runtimeRoot();
	const manifest = await verifyTrackingRuntimeSnapshot({
		snapshotPath: selectedRuntimeRoot,
	});
	if (signal?.aborted) throw motionTrackingAbortError();
	report({
		progress: 12,
		stage: "prepare",
		status: "Preparing the local tracking bridge",
	});
	const [bridgePath, ffprobePath] = await Promise.all([
		resolveJianyingMotionTrackingBridge({
			runtimeRoot: selectedRuntimeRoot,
			runtimeSha256: manifest.core.sha256,
		}),
		getFFprobePath(),
	]);
	if (!bridgePath)
		throw new Error("The local motion tracking bridge is unavailable");
	const metadata = await inspectMotionTrackingVideo({
		ffprobePath,
		signal,
		sourcePath: request.sourcePath,
	});
	const dimensions = trackingDimensions(metadata);
	requireBoundedRawDecode({
		durationSeconds:
			request.rangeEndTimeSeconds - request.rangeStartTimeSeconds,
		fps: metadata.fps,
		height: dimensions.height,
		width: dimensions.width,
	});
	const workDirectory = await mkdtemp(
		path.join(os.tmpdir(), "qcut-jianying-motion-tracking-")
	);
	try {
		const rawPath = path.join(workDirectory, "frames.rgb24");
		const nativeOutputPath = path.join(workDirectory, "track.json");
		report({
			progress: 20,
			stage: "decode",
			status: "Decoding the visible clip",
		});
		await runMotionTrackingProcess({
			command: getFFmpegPath(),
			args: buildRgbDecodeArguments({
				rangeEndTimeSeconds: request.rangeEndTimeSeconds,
				rangeStartTimeSeconds: request.rangeStartTimeSeconds,
				rawPath,
				sourcePath: request.sourcePath,
				height: dimensions.height,
				width: dimensions.width,
			}),
			signal,
		});
		const rawMetadata = await stat(rawPath);
		const frameBytes = dimensions.width * dimensions.height * 3;
		if (rawMetadata.size === 0 || rawMetadata.size % frameBytes !== 0) {
			throw new Error("The decoded result contains incomplete video frames");
		}
		const frameCount = rawMetadata.size / frameBytes;
		const anchorFrame = anchorFrameIndex({
			anchorTimeSeconds: request.anchorTimeSeconds,
			fps: metadata.fps,
			frameCount,
			rangeStartTimeSeconds: request.rangeStartTimeSeconds,
		});
		report({ progress: 48, stage: "track", status: "Running Bingo tracking" });
		await runMotionTrackingProcess({
			command: "/usr/bin/sandbox-exec",
			args: [
				"-p",
				NETWORK_DENY_PROFILE,
				bridgePath,
				selectedRuntimeRoot,
				rawPath,
				nativeOutputPath,
				String(dimensions.width),
				String(dimensions.height),
				String(metadata.fps),
				String(anchorFrame),
				request.direction,
				String(request.initialRect.left),
				String(request.initialRect.top),
				String(request.initialRect.right),
				String(request.initialRect.bottom),
			],
			signal,
		});
		report({
			progress: 94,
			stage: "publish",
			status: "Organizing the per-frame trajectory",
		});
		const nativeResult = validateNativeTrackingResult({
			anchorFrame,
			direction: request.direction,
			fps: metadata.fps,
			frameCount,
			height: dimensions.height,
			value: JSON.parse(await readFile(nativeOutputPath, "utf8")) as unknown,
			width: dimensions.width,
		});
		const rangeOffsetUs = Math.round(request.rangeStartTimeSeconds * 1_000_000);
		report({
			progress: 100,
			stage: "publish",
			status: "Motion tracking complete",
		});
		return {
			...nativeResult,
			direction: request.direction,
			route: JIANYING_MOTION_TRACKING_ROUTE,
			runtime: {
				appVersion: manifest.app.version,
				coreSha256: manifest.core.sha256,
				coreUuid: manifest.core.uuid,
				localOnly: true,
			},
			samples: nativeResult.samples.map((sample) => ({
				...sample,
				sourceTimeUs: sample.sourceTimeUs + rangeOffsetUs,
			})),
		};
	} finally {
		await rm(workDirectory, { force: true, recursive: true });
	}
}
