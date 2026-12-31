import { access, stat } from "node:fs/promises";
import { runMotionTrackingProcess } from "./process-runner.js";

const MAX_TRACKING_DIMENSION = 640;
const MAX_RAW_VIDEO_BYTES = 2 * 1024 * 1024 * 1024;

export interface MotionTrackingVideoMetadata {
	fps: number;
	height: number;
	width: number;
}

export async function requireMotionTrackingSourceFile({
	sourcePath,
}: {
	sourcePath: string;
}) {
	await access(sourcePath);
	const metadata = await stat(sourcePath);
	if (!metadata.isFile() || metadata.size === 0) {
		throw new Error("The motion tracking media is not a readable local video");
	}
}

export function parseFrameRate({ value }: { value: unknown }) {
	if (typeof value !== "string")
		throw new Error("The video has no valid frame rate");
	const parts = value.split("/");
	if (parts.length !== 2) throw new Error("The video has no valid frame rate");
	const numerator = Number(parts[0]);
	const denominator = Number(parts[1]);
	const fps = numerator / denominator;
	if (!Number.isFinite(fps) || fps <= 0 || fps > 1000) {
		throw new Error(`Invalid video frame rate: ${value}`);
	}
	return fps;
}

export async function inspectMotionTrackingVideo({
	ffprobePath,
	signal,
	sourcePath,
}: {
	ffprobePath: string;
	signal?: AbortSignal;
	sourcePath: string;
}) {
	const result = await runMotionTrackingProcess({
		command: ffprobePath,
		args: [
			"-v",
			"error",
			"-select_streams",
			"v:0",
			"-show_entries",
			"stream=width,height,avg_frame_rate,r_frame_rate:stream_tags=rotate:stream_side_data=rotation",
			"-of",
			"json",
			sourcePath,
		],
		signal,
	});
	const value = JSON.parse(result.stdout) as {
		streams?: Array<{
			avg_frame_rate?: unknown;
			height?: unknown;
			r_frame_rate?: unknown;
			side_data_list?: Array<{ rotation?: unknown }>;
			tags?: { rotate?: unknown };
			width?: unknown;
		}>;
	};
	const stream = value.streams?.[0];
	if (
		!stream ||
		!Number.isSafeInteger(stream.width) ||
		!Number.isSafeInteger(stream.height) ||
		(stream.width as number) <= 0 ||
		(stream.height as number) <= 0
	) {
		throw new Error("The video has no picture stream to track");
	}
	const averageFps = parseFrameRate({ value: stream.avg_frame_rate });
	const declaredFps = parseFrameRate({ value: stream.r_frame_rate });
	if (Math.abs(averageFps - declaredFps) > 0.001) {
		throw new Error(
			"Motion tracking currently accepts only constant frame rate video. Transcode to CFR first"
		);
	}
	const displayRotation = Number(
		stream.side_data_list?.find((entry) => entry.rotation !== undefined)
			?.rotation ??
			stream.tags?.rotate ??
			0
	);
	if (Number.isFinite(displayRotation) && displayRotation % 360 !== 0) {
		throw new Error(
			"Motion tracking does not yet support video with display rotation metadata. Rotate the picture upright first"
		);
	}
	return {
		fps: averageFps,
		height: stream.height as number,
		width: stream.width as number,
	} satisfies MotionTrackingVideoMetadata;
}

export function buildRgbDecodeArguments({
	height,
	rangeEndTimeSeconds,
	rangeStartTimeSeconds,
	rawPath,
	sourcePath,
	width,
}: {
	height: number;
	rangeEndTimeSeconds: number;
	rangeStartTimeSeconds: number;
	rawPath: string;
	sourcePath: string;
	width: number;
}) {
	return [
		"-hide_banner",
		"-loglevel",
		"error",
		"-nostdin",
		"-noautorotate",
		"-y",
		"-ss",
		String(rangeStartTimeSeconds),
		"-accurate_seek",
		"-i",
		sourcePath,
		"-t",
		String(rangeEndTimeSeconds - rangeStartTimeSeconds),
		"-map",
		"0:v:0",
		"-vf",
		`scale=${width}:${height}:flags=bilinear`,
		"-fps_mode",
		"passthrough",
		"-f",
		"rawvideo",
		"-pix_fmt",
		"rgb24",
		rawPath,
	];
}

export function trackingDimensions({
	height,
	width,
}: {
	height: number;
	width: number;
}): { height: number; width: number } {
	const largestDimension = Math.max(width, height);
	if (largestDimension <= MAX_TRACKING_DIMENSION) return { height, width };
	const scale = MAX_TRACKING_DIMENSION / largestDimension;
	return {
		height: Math.max(1, Math.round(height * scale)),
		width: Math.max(1, Math.round(width * scale)),
	};
}

export function requireBoundedRawDecode({
	durationSeconds,
	fps,
	height,
	width,
}: {
	durationSeconds: number;
	fps: number;
	height: number;
	width: number;
}) {
	const estimatedFrameCount = Math.ceil(durationSeconds * fps) + 1;
	const estimatedBytes = estimatedFrameCount * width * height * 3;
	if (
		!Number.isSafeInteger(estimatedBytes) ||
		estimatedBytes > MAX_RAW_VIDEO_BYTES
	) {
		throw new Error(
			"The tracking cache for the visible clip is expected to exceed 2 GiB. Trim the clip before tracking"
		);
	}
}

export function anchorFrameIndex({
	anchorTimeSeconds,
	fps,
	frameCount,
	rangeStartTimeSeconds,
}: {
	anchorTimeSeconds: number;
	fps: number;
	frameCount: number;
	rangeStartTimeSeconds: number;
}) {
	return Math.min(
		frameCount - 1,
		Math.max(0, Math.round((anchorTimeSeconds - rangeStartTimeSeconds) * fps))
	);
}
