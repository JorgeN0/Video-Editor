import { existsSync } from "node:fs";
import path from "node:path";
import { managedFeaturePath } from "../model-manager/paths.js";
import { getFFmpegPath, getFFprobePath } from "../ffmpeg/paths.js";
import { privateRuntimeBase } from "../jianying-motion-tracking/runtime-assets.js";
import {
	JIANYING_SHOT_SPLIT_ONNX_ROUTE,
	type JianyingShotSplitOnnxStatus,
	type JianyingShotSplitProgress,
	type JianyingShotSplitRequest,
	type JianyingShotSplitResult,
} from "./jianying-shot-split-contract.js";
import { shotBoundariesFromPredictResult } from "./bridge-output.js";
import {
	parseOnnxShotOutput,
	SHOT_ONNX_MAX_FRAMES,
	SHOT_ONNX_MODEL_SHA256,
	SHOT_ONNX_PREPROCESSING,
} from "./onnx-output.js";
import { runOnnxProcess } from "./onnx-process.js";
import {
	fpsText,
	probeShotSplitSource,
	requireShotSplitSourceFile,
	validateShotSplitSampling,
} from "./video-input.js";

/** Where the ONNX contract lives when no environment variable names one. */
export function defaultOnnxShotContractPath() {
	const managed = path.join(
		managedFeaturePath({ feature: "shot-split" }),
		"contract.json"
	);
	if (existsSync(managed)) return managed;
	return path.join(
		privateRuntimeBase(),
		"JianyingShotSplitOnnx",
		"contract.json"
	);
}

export function resolveOnnxShotConfig() {
	// An app started from the Dock has no shell environment, so the contract
	// is also looked for in the app's private runtime folder.
	const fromEnv = process.env.QCUT_JIANYING_SHOT_SPLIT_ONNX_CONTRACT;
	const contract =
		fromEnv && path.isAbsolute(fromEnv) && existsSync(fromEnv)
			? fromEnv
			: defaultOnnxShotContractPath();
	if (!existsSync(contract)) {
		throw new Error(
			`Install smart shot split from "Local models", put a verified contract.json at ${defaultOnnxShotContractPath()}, or set QCUT_JIANYING_SHOT_SPLIT_ONNX_CONTRACT to its full path.`
		);
	}
	const researchPath = path.join(
		"research",
		"local-model-pytorch",
		"shot_onnx.py"
	);
	const candidates = [
		...(process.resourcesPath
			? [
					path.join(
						process.resourcesPath,
						"local-models",
						"shot",
						"shot_onnx.py"
					),
				]
			: []),
		path.resolve(process.cwd(), researchPath),
		path.resolve(__dirname, "..", "..", researchPath),
		path.resolve(__dirname, "..", "..", "..", researchPath),
		path.resolve(__dirname, "..", "..", "..", "..", researchPath),
	];
	const script = candidates.find((candidate) => existsSync(candidate));
	if (!script) throw new Error("ONNX shot detector scripts are missing");
	return {
		contract,
		script,
		python: process.env.QCUT_JIANYING_SHOT_SPLIT_ONNX_PYTHON ?? "python3",
	};
}

export async function inspectOnnxEngine(): Promise<JianyingShotSplitOnnxStatus> {
	try {
		const { contract, script, python } = resolveOnnxShotConfig();
		const stdout = await runOnnxProcess({
			python,
			args: [script, "--contract", contract, "--check"],
			timeoutMs: 60_000,
		});
		const result: unknown = JSON.parse(stdout);
		if (
			!result ||
			typeof result !== "object" ||
			!("available" in result) ||
			result.available !== true ||
			!("artifact_sha256" in result) ||
			result.artifact_sha256 !== SHOT_ONNX_MODEL_SHA256 ||
			!("onnx_version" in result) ||
			typeof result.onnx_version !== "string"
		) {
			throw new Error("ONNX shot model inspection failed");
		}
		return {
			available: true,
			python,
			onnxVersion: result.onnx_version,
			message: `ONNX Runtime ${result.onnx_version} local scene split is ready`,
		};
	} catch (error) {
		return {
			available: false,
			message: error instanceof Error ? error.message : String(error),
		};
	}
}

export async function detectShotsWithOnnxEngine({
	request,
	signal,
	onProgress,
}: {
	request: JianyingShotSplitRequest;
	signal?: AbortSignal;
	onProgress?: (progress: JianyingShotSplitProgress) => void;
}): Promise<JianyingShotSplitResult> {
	const start = Date.now();
	if (
		typeof request.sourcePath !== "string" ||
		!path.isAbsolute(request.sourcePath)
	) {
		throw new Error("Scene split media must use an absolute path");
	}
	const sampling = validateShotSplitSampling(request);
	const { contract, script, python } = resolveOnnxShotConfig();
	await requireShotSplitSourceFile({ sourcePath: request.sourcePath });
	onProgress?.({ progress: 5, stage: "probe", status: "Reading video info" });
	const metadata = await probeShotSplitSource({
		ffprobePath: await getFFprobePath(),
		sourcePath: request.sourcePath,
		signal,
	});
	const expectedFrames = Math.ceil(metadata.durationSeconds * sampling.fps);
	if (expectedFrames > SHOT_ONNX_MAX_FRAMES)
		throw new Error(
			"ONNX scene split analyzes at most 86400 frames. Shorten the media or lower the sampling frame rate first"
		);
	const stdout = await runOnnxProcess({
		python,
		signal,
		args: [
			script,
			"--contract",
			contract,
			"--video",
			request.sourcePath,
			"--ffmpeg",
			getFFmpegPath(),
			"--fps",
			fpsText({ fps: sampling.fps }),
			"--width",
			String(sampling.width),
			"--height",
			String(sampling.height),
		],
		onFrames: (frames) =>
			onProgress?.({
				progress: Math.min(95, 10 + Math.round((85 * frames) / expectedFrames)),
				stage: "decode",
				status: `ONNX analyzed ${frames}/${expectedFrames} frames`,
			}),
	});
	const output = parseOnnxShotOutput({
		stdout,
		expectedSampling: {
			...sampling,
			fps: Number(fpsText({ fps: sampling.fps })),
		},
	});
	onProgress?.({
		progress: 100,
		stage: "collect",
		status: "Local scene split complete",
	});
	return {
		...sampling,
		...shotBoundariesFromPredictResult({
			fps: sampling.fps,
			frameCount: output.frameCount,
			predictResult: output.cutFrames,
		}),
		appVersion: "11.3.0",
		coreUuid: "",
		engine: "onnx",
		route: JIANYING_SHOT_SPLIT_ONNX_ROUTE,
		durationSeconds: metadata.durationSeconds,
		elapsedMs: Date.now() - start,
		frameCount: output.frameCount,
		sourcePath: request.sourcePath,
		scores: output.scores,
		modelSha256: SHOT_ONNX_MODEL_SHA256,
		preprocessing: SHOT_ONNX_PREPROCESSING,
	};
}
