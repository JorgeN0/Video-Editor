import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface } from "node:readline";
import { materializePortraitHostLaunch } from "./host-launch-layout.js";

const HOST_READY_TIMEOUT_MS = 30_000;
const HOST_RENDER_TIMEOUT_MS = 30_000;
const STDERR_TAIL_LIMIT = 16 * 1024;

interface Deferred<T> {
	promise: Promise<T>;
	resolve: (value: T) => void;
	reject: (reason: Error) => void;
}

interface PendingRender {
	/** Receives the protocol payload, which only detect commands populate. */
	resolve: (payload: string) => void;
	reject: (reason: Error) => void;
	timeout: ReturnType<typeof setTimeout>;
}

export interface JianyingPortraitHostRenderCommand {
	requestId: string;
	timestampSeconds: number;
	inputPath: string;
	outputPath: string;
	featureParameters: string;
}

export interface JianyingPortraitHostDetectCommand {
	requestId: string;
	inputPath: string;
}

export interface JianyingPortraitHostStrokeCommand {
	requestId: string;
	timestampSeconds: number;
	inputPath: string;
	outputPath: string;
	featureParameters: string;
	points: readonly { x: number; y: number }[];
}

export interface JianyingPortraitHostProcess {
	pid: number;
	render: (command: JianyingPortraitHostRenderCommand) => Promise<void>;
	stroke: (command: JianyingPortraitHostStrokeCommand) => Promise<void>;
	/** Returns the raw detect payload; parsing belongs to the provider. */
	detect: (command: JianyingPortraitHostDetectCommand) => Promise<string>;
	dispose: () => Promise<void>;
}

export interface StartJianyingPortraitHostProcessOptions {
	hostPath: string;
	runtimeRoot: string;
	modelDirectory: string;
	packagePath: string;
	frameworkDirectory: string;
	width: number;
	height: number;
}

function deferred<T>(): Deferred<T> {
	let resolvePromise: ((value: T) => void) | undefined;
	let rejectPromise: ((reason: Error) => void) | undefined;
	const promise = new Promise<T>((resolve, reject) => {
		resolvePromise = resolve;
		rejectPromise = reject;
	});
	return {
		promise,
		resolve: (value) => resolvePromise?.(value),
		reject: (reason) => rejectPromise?.(reason),
	};
}

function assertProtocolField({
	field,
	label,
}: {
	field: string;
	label: string;
}) {
	if (!field || /[\t\r\n]/.test(field)) {
		throw new Error(`${label} contains unsupported control characters`);
	}
}

export function encodeJianyingPortraitHostRenderCommand({
	requestId,
	timestampSeconds,
	inputPath,
	outputPath,
	featureParameters,
}: JianyingPortraitHostRenderCommand) {
	for (const [label, field] of [
		["requestId", requestId],
		["inputPath", inputPath],
		["outputPath", outputPath],
		["featureParameters", featureParameters],
	] as const) {
		assertProtocolField({ field, label });
	}
	if (!Number.isFinite(timestampSeconds) || timestampSeconds < 0) {
		throw new Error("timestampSeconds must be a non-negative finite number");
	}
	return [
		"render",
		requestId,
		String(timestampSeconds),
		inputPath,
		outputPath,
		featureParameters,
	].join("\t");
}

export function encodeJianyingPortraitHostDetectCommand({
	requestId,
	inputPath,
}: JianyingPortraitHostDetectCommand) {
	for (const [label, field] of [
		["requestId", requestId],
		["inputPath", inputPath],
	] as const) {
		assertProtocolField({ field, label });
	}
	return ["detect", requestId, inputPath].join("\t");
}

export function encodeJianyingPortraitHostStrokeCommand({
	requestId,
	timestampSeconds,
	inputPath,
	outputPath,
	featureParameters,
	points,
}: JianyingPortraitHostStrokeCommand) {
	for (const [label, field] of [
		["requestId", requestId],
		["inputPath", inputPath],
		["outputPath", outputPath],
		["featureParameters", featureParameters],
	] as const) {
		assertProtocolField({ field, label });
	}
	if (!Number.isFinite(timestampSeconds) || timestampSeconds < 0) {
		throw new Error("timestampSeconds must be a non-negative finite number");
	}
	if (points.length < 2 || points.length > 512) {
		throw new Error("stroke points must contain between 2 and 512 entries");
	}
	const coordinates = points.flatMap(({ x, y }) => {
		if (
			!Number.isFinite(x) ||
			!Number.isFinite(y) ||
			x < 0 ||
			x > 1 ||
			y < 0 ||
			y > 1
		) {
			throw new Error("stroke coordinates must be between zero and one");
		}
		return [String(x), String(y)];
	});
	return [
		"stroke",
		requestId,
		String(timestampSeconds),
		inputPath,
		outputPath,
		featureParameters,
		...coordinates,
	].join("\t");
}

export async function startJianyingPortraitHostProcess(
	options: StartJianyingPortraitHostProcessOptions
): Promise<JianyingPortraitHostProcess> {
	const environment = Object.fromEntries(
		Object.entries(process.env).filter(([key]) => !key.startsWith("DYLD_"))
	);
	const executable = await materializePortraitHostLaunch({
		hostPath: options.hostPath,
		frameworkDirectory: options.frameworkDirectory,
	});
	const child: ChildProcessWithoutNullStreams = spawn(
		executable,
		[options.runtimeRoot, options.modelDirectory, options.packagePath],
		{
			env: {
				...environment,
				QCUT_FRAME_WIDTH: String(options.width),
				QCUT_FRAME_HEIGHT: String(options.height),
			},
			stdio: ["pipe", "pipe", "pipe"],
		}
	);
	const ready = deferred<void>();
	const pending = new Map<string, PendingRender>();
	let stderrTail = "";
	let isReady = false;
	let isDisposed = false;
	let exited = false;
	let resolveExit: (() => void) | undefined;
	const exitPromise = new Promise<void>((resolve) => {
		resolveExit = resolve;
	});

	const rejectPending = ({ error }: { error: Error }) => {
		for (const render of pending.values()) {
			clearTimeout(render.timeout);
			render.reject(error);
		}
		pending.clear();
	};
	const hostError = ({ message }: { message: string }) => {
		const detail = stderrTail.trim();
		return new Error(detail ? `${message}: ${detail}` : message);
	};
	const failHost = ({ message }: { message: string }) => {
		const error = hostError({ message });
		if (!isReady) ready.reject(error);
		rejectPending({ error });
	};

	child.stderr.setEncoding("utf8");
	child.stderr.on("data", (chunk: string) => {
		stderrTail = `${stderrTail}${chunk}`.slice(-STDERR_TAIL_LIMIT);
	});
	child.on("error", (cause) => {
		failHost({
			message: `The JianYing face retouch and body shaping host failed to start: ${cause.message}`,
		});
	});
	child.on("exit", (code, signal) => {
		exited = true;
		resolveExit?.();
		if (isDisposed) return;
		failHost({
			message: `The JianYing face retouch and body shaping host exited unexpectedly (${signal ?? code ?? "unknown"})`,
		});
	});

	const lines = createInterface({ input: child.stdout });
	lines.on("line", (line) => {
		if (!line.startsWith("QCUT\t")) return;
		const fields = line.slice(5).split("\t");
		if (fields[0] === "READY" && fields[1] === "1") {
			isReady = true;
			ready.resolve();
			return;
		}
		if (fields[0] !== "RESULT") return;
		const requestId = fields[1] ?? "";
		const render = pending.get(requestId);
		if (!render) return;
		pending.delete(requestId);
		clearTimeout(render.timeout);
		if (fields[2] === "0") {
			render.resolve(fields.slice(3).join("\t"));
			return;
		}
		render.reject(
			new Error(
				fields.slice(3).join("\t") ||
					"JianYing face retouch and body shaping rendering failed"
			)
		);
	});

	const readyTimeout = setTimeout(() => {
		ready.reject(
			new Error(
				"JianYing face retouch and body shaping host initialization timed out"
			)
		);
		child.kill();
	}, HOST_READY_TIMEOUT_MS);
	try {
		await ready.promise;
	} catch (cause) {
		isDisposed = true;
		child.kill();
		if (child.pid !== undefined && !exited) {
			const forceKill = setTimeout(() => child.kill("SIGKILL"), 1000);
			forceKill.unref();
			await exitPromise;
			clearTimeout(forceKill);
		}
		throw cause;
	} finally {
		clearTimeout(readyTimeout);
	}

	const submit = async ({
		requestId,
		encoded,
		timeoutMessage,
	}: {
		requestId: string;
		encoded: string;
		timeoutMessage: string;
	}) => {
		if (isDisposed || exited || !child.stdin.writable) {
			throw new Error(
				"The JianYing face retouch and body shaping host is unavailable"
			);
		}
		if (pending.has(requestId)) {
			throw new Error(
				"Duplicate JianYing face retouch and body shaping request ID"
			);
		}
		return new Promise<string>((resolve, reject) => {
			const timeout = setTimeout(() => {
				pending.delete(requestId);
				reject(new Error(timeoutMessage));
				child.kill();
			}, HOST_RENDER_TIMEOUT_MS);
			pending.set(requestId, { resolve, reject, timeout });
			child.stdin.write(`${encoded}\n`, (error) => {
				if (!error) return;
				const command = pending.get(requestId);
				if (!command) return;
				pending.delete(requestId);
				clearTimeout(command.timeout);
				command.reject(error);
			});
		});
	};

	return {
		pid: child.pid ?? -1,
		detect: async (command) =>
			submit({
				requestId: command.requestId,
				encoded: encodeJianyingPortraitHostDetectCommand(command),
				timeoutMessage:
					"JianYing face retouch and body shaping face detection timed out",
			}),
		render: async (command) => {
			await submit({
				requestId: command.requestId,
				encoded: encodeJianyingPortraitHostRenderCommand(command),
				timeoutMessage:
					"JianYing face retouch and body shaping single-frame rendering timed out",
			});
		},
		stroke: async (command) => {
			await submit({
				requestId: command.requestId,
				encoded: encodeJianyingPortraitHostStrokeCommand(command),
				timeoutMessage:
					"JianYing manual face retouch stroke processing timed out",
			});
		},
		dispose: async () => {
			if (isDisposed) return exitPromise;
			isDisposed = true;
			rejectPending({
				error: new Error(
					"The JianYing face retouch and body shaping host has closed"
				),
			});
			if (!exited && child.stdin.writable) child.stdin.end("exit\n");
			const terminate = setTimeout(() => child.kill(), 1000);
			const forceKill = setTimeout(() => child.kill("SIGKILL"), 3000);
			terminate.unref();
			forceKill.unref();
			await exitPromise;
			clearTimeout(terminate);
			clearTimeout(forceKill);
		},
	};
}
