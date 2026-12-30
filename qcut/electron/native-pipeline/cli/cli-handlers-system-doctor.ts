/**
 * `system doctor` — environment/container health probe.
 *
 * Reports bun + ffmpeg versions. Exit-code contract: success=true → 0;
 * success=false → non-zero.
 *
 * @module electron/native-pipeline/cli/cli-handlers-system-doctor
 */

import { spawnSync } from "node:child_process";

import type { CLIResult } from "./cli-runner/types.js";

export type DoctorCheckStatus = "ok" | "warn" | "fail";

export interface DoctorCheck {
	name: string;
	status: DoctorCheckStatus;
	detail?: string;
}

export interface DoctorReport {
	status: "ok" | "fail";
	checks: DoctorCheck[];
	cli_version: string;
	bun_version: string | null;
	ffmpeg_version: string | null;
}

function safeVersion(cmd: string, args: string[]): string | null {
	try {
		const result = spawnSync(cmd, args, { encoding: "utf8" });
		if (result.status !== 0) return null;
		return result.stdout.split("\n")[0]?.trim() ?? null;
	} catch {
		return null;
	}
}

function ok(name: string, detail?: string): DoctorCheck {
	return { name, status: "ok", detail };
}

function fail(name: string, detail: string): DoctorCheck {
	return { name, status: "fail", detail };
}

/** Run all probes. Only inspects the local machine. */
export function runDoctor(): DoctorReport {
	const checks: DoctorCheck[] = [];

	const bunVersion = safeVersion("bun", ["--version"]);
	checks.push(bunVersion ? ok("bun", bunVersion) : fail("bun", "not on PATH"));

	const ffmpegVersion = safeVersion("ffmpeg", ["-version"]);
	checks.push(
		ffmpegVersion ? ok("ffmpeg", ffmpegVersion) : fail("ffmpeg", "not on PATH")
	);

	const status: "ok" | "fail" = checks.some((c) => c.status === "fail")
		? "fail"
		: "ok";

	return {
		status,
		checks,
		cli_version: process.env.QCUT_VERSION ?? "dev",
		bun_version: bunVersion,
		ffmpeg_version: ffmpegVersion,
	};
}

/**
 * CLI handler. Returns `CLIResult.success = false` (non-zero exit) when
 * any check fails so the spawn probe in downstream PRs can gate on it.
 * The full report is always attached to `data` so the human-readable
 * fallback and the `--json` mode can both render it.
 */
export function handleSystemDoctor(): CLIResult {
	const report = runDoctor();
	if (report.status === "ok") {
		return { success: true, data: report };
	}
	const failedNames = report.checks
		.filter((c) => c.status === "fail")
		.map((c) => c.name)
		.join(", ");
	return {
		success: false,
		error: `doctor failed: ${failedNames}`,
		data: report,
	};
}
