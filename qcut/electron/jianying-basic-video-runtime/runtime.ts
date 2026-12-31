import { createHash, randomUUID } from "node:crypto";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type {
	JianyingBasicVideoProgress,
	JianyingBasicVideoStatus,
	JianyingDeflickerRequest,
	JianyingDeflickerResult,
} from "./jianying-basic-video-contract.js";
import { JIANYING_PRIVATE_DEFLICKER_ROUTE } from "./jianying-basic-video-contract.js";
import { getFFmpegPath, getFFprobePath } from "../ffmpeg/paths.js";
import { resolveJianyingDeflickerHost } from "./bridge-resolver.js";
import { runDeflickerPipeline } from "./process-pipeline.js";
import { verifyJianyingBasicVideoRuntime } from "./runtime-assets.js";
import {
	inspectDeflickerVideo,
	requireDeflickerSourceFile,
	type DeflickerVideoMetadata,
} from "./video-input.js";

type ProgressCallback = (
	progress: Omit<JianyingBasicVideoProgress, "taskId">
) => void;

function validateRequest({ request }: { request: JianyingDeflickerRequest }) {
	if (
		!request ||
		typeof request !== "object" ||
		typeof request.taskId !== "string" ||
		!request.taskId.trim() ||
		request.taskId.length > 200
	) {
		throw new Error("The deflicker task is missing a valid taskId");
	}
	if (
		typeof request.sourcePath !== "string" ||
		!path.isAbsolute(request.sourcePath)
	) {
		throw new Error("Deflicker media must use an absolute path");
	}
	if (
		!Number.isInteger(request.strength) ||
		request.strength < 1 ||
		request.strength > 100
	) {
		throw new Error("Deflicker strength must be an integer from 1 to 100");
	}
	return request;
}

function cacheRoot() {
	return path.join(
		os.homedir(),
		"Library",
		"Caches",
		"Offcut",
		"JianyingBasicVideo",
		"deflicker"
	);
}

async function isValidCachedOutput({ outputPath }: { outputPath: string }) {
	try {
		const metadata = await stat(outputPath);
		return metadata.isFile() && metadata.size > 1024;
	} catch {
		return false;
	}
}

function outputMatchesSource({
	output,
	source,
}: {
	output: DeflickerVideoMetadata;
	source: DeflickerVideoMetadata;
}) {
	const durationTolerance = Math.max(0.1, 2 / source.fps);
	return (
		output.width === source.width &&
		output.height === source.height &&
		Math.abs(output.fps - source.fps) < 0.001 &&
		Math.abs(output.durationSeconds - source.durationSeconds) <=
			durationTolerance &&
		(!source.hasAudio || output.hasAudio)
	);
}

function resultFromMetadata({
	assets,
	cacheHit,
	frameCount,
	metadata,
	outputPath,
	strength,
}: {
	assets: Awaited<ReturnType<typeof verifyJianyingBasicVideoRuntime>>;
	cacheHit: boolean;
	frameCount: number;
	metadata: DeflickerVideoMetadata;
	outputPath: string;
	strength: number;
}): JianyingDeflickerResult {
	return {
		cacheHit,
		durationSeconds: metadata.durationSeconds,
		fps: metadata.fps,
		frameCount,
		hasAudio: metadata.hasAudio,
		height: metadata.height,
		outputPath,
		provider: "jianying-private-cache",
		route: JIANYING_PRIVATE_DEFLICKER_ROUTE,
		runtime: {
			appVersion: assets.appVersion,
			deflickerModelSha256: assets.deflickerModelSha256,
			lensSha256: assets.lensSha256,
			localOnly: true,
		},
		strength,
		width: metadata.width,
	};
}

export async function inspectJianyingBasicVideo(): Promise<JianyingBasicVideoStatus> {
	const platformSupported =
		process.platform === "darwin" && process.arch === "arm64";
	const base = {
		available: false,
		localOnly: true as const,
		offlineReady: false,
		platformSupported,
		route: JIANYING_PRIVATE_DEFLICKER_ROUTE,
	};
	if (!platformSupported) {
		return {
			...base,
			message: "Local JianYing deflicker supports only Apple Silicon macOS",
		};
	}
	try {
		const assets = await verifyJianyingBasicVideoRuntime();
		const hostPath = await resolveJianyingDeflickerHost({
			frameworkDirectory: assets.frameworkDirectory,
			runtimeIdentity: assets.runtimeIdentity,
		});
		if (!hostPath) {
			return {
				...base,
				appVersion: assets.appVersion,
				deflickerModelSha256: assets.deflickerModelSha256,
				lensSha256: assets.lensSha256,
				message:
					"The local JianYing cache is verified, but the deflicker bridge is unavailable",
			};
		}
		return {
			...base,
			appVersion: assets.appVersion,
			available: true,
			deflickerModelSha256: assets.deflickerModelSha256,
			lensSha256: assets.lensSha256,
			message: "The local JianYing 11.3.0 deflicker cache is ready",
			offlineReady: true,
		};
	} catch (error) {
		return {
			...base,
			message:
				error instanceof Error
					? error.message
					: "Could not verify the local JianYing deflicker cache",
		};
	}
}

export async function deflickerWithJianyingRuntime({
	onProgress,
	request: requestValue,
	signal,
}: {
	onProgress?: ProgressCallback;
	request: JianyingDeflickerRequest;
	signal?: AbortSignal;
}): Promise<JianyingDeflickerResult> {
	const request = validateRequest({ request: requestValue });
	const report = ({
		progress,
		stage,
		status,
	}: Omit<JianyingBasicVideoProgress, "taskId">) =>
		onProgress?.({ progress, stage, status });
	report({
		progress: 2,
		stage: "verify",
		status: "Verifying the local JianYing cache",
	});
	const sourceMetadata = await requireDeflickerSourceFile({
		sourcePath: request.sourcePath,
	});
	const assets = await verifyJianyingBasicVideoRuntime();
	if (signal?.aborted) {
		const error = new Error("Deflicker task canceled");
		error.name = "AbortError";
		throw error;
	}
	report({
		progress: 12,
		stage: "prepare",
		status: "Preparing the isolated runtime",
	});
	const [hostPath, ffprobePath] = await Promise.all([
		resolveJianyingDeflickerHost({
			frameworkDirectory: assets.frameworkDirectory,
			runtimeIdentity: assets.runtimeIdentity,
		}),
		getFFprobePath(),
	]);
	if (!hostPath)
		throw new Error("The local JianYing deflicker bridge is unavailable");
	const metadata = await inspectDeflickerVideo({
		ffprobePath,
		signal,
		sourcePath: request.sourcePath,
	});
	const cacheKey = createHash("sha256")
		.update(path.resolve(request.sourcePath))
		.update(String(sourceMetadata.size))
		.update(String(sourceMetadata.mtimeMs))
		.update(String(request.strength))
		.update(assets.runtimeIdentity)
		.update(JIANYING_PRIVATE_DEFLICKER_ROUTE)
		.digest("hex");
	const outputDirectory = cacheRoot();
	const outputPath = path.join(outputDirectory, `${cacheKey}.mp4`);
	if (await isValidCachedOutput({ outputPath })) {
		try {
			const cachedMetadata = await inspectDeflickerVideo({
				ffprobePath,
				signal,
				sourcePath: outputPath,
			});
			if (!outputMatchesSource({ output: cachedMetadata, source: metadata })) {
				throw new Error("Cached media specs do not match the original");
			}
			report({
				progress: 100,
				stage: "publish",
				status: "Reused the local processing cache",
			});
			return resultFromMetadata({
				assets,
				cacheHit: true,
				frameCount: cachedMetadata.frameCount,
				metadata: cachedMetadata,
				outputPath,
				strength: request.strength,
			});
		} catch (error) {
			if (signal?.aborted) throw error;
			await rm(outputPath, { force: true });
		}
	}
	await mkdir(outputDirectory, { mode: 0o700, recursive: true });
	const temporaryPath = path.join(
		outputDirectory,
		`${cacheKey}.${process.pid}.${randomUUID()}.partial.mp4`
	);
	try {
		report({
			progress: 20,
			stage: "decode",
			status: "Decoding the source frames",
		});
		const pipeline = await runDeflickerPipeline({
			ffmpegPath: getFFmpegPath(),
			frameworkDirectory: assets.frameworkDirectory,
			hostPath,
			lensPath: assets.lensPath,
			metadata,
			modelPath: assets.deflickerModelPath,
			onFrameProgress: (processedFrames) => {
				const fraction = Math.min(1, processedFrames / metadata.frameCount);
				report({
					progress: Math.round(25 + fraction * 65),
					stage: "process",
					status: `Processing frame ${processedFrames}`,
				});
			},
			outputPath: temporaryPath,
			signal,
			sourcePath: request.sourcePath,
			strength: request.strength,
		});
		report({
			progress: 94,
			stage: "encode",
			status: "Verifying the HD output",
		});
		if (!(await isValidCachedOutput({ outputPath: temporaryPath }))) {
			throw new Error("Invalid deflicker output file");
		}
		const outputMetadata = await inspectDeflickerVideo({
			ffprobePath,
			signal,
			sourcePath: temporaryPath,
		});
		if (!outputMatchesSource({ output: outputMetadata, source: metadata })) {
			throw new Error("Deflicker output media specs do not match the original");
		}
		await rm(outputPath, { force: true });
		await rename(temporaryPath, outputPath);
		report({
			progress: 100,
			stage: "publish",
			status: "Local deflicker complete",
		});
		return resultFromMetadata({
			assets,
			cacheHit: false,
			frameCount: pipeline.frameCount,
			metadata: outputMetadata,
			outputPath,
			strength: request.strength,
		});
	} finally {
		await rm(temporaryPath, { force: true });
	}
}
