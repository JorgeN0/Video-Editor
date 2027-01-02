// @vitest-environment node

import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";

interface KernelCheckReport {
	blankFrameLost: boolean;
	perspectiveAverageErrorPx: number;
	perspectiveMaximumErrorPx: number;
	sequenceMaximumErrorPx: number;
	texturelessSeedRejected: boolean;
	translationInliers: number;
	translationMaximumErrorPx: number;
}

const repositoryRoot = fileURLToPath(
	new URL("../../../../../../", import.meta.url)
);
const kernelCheckPath = fileURLToPath(
	new URL(
		"../../../../../../scripts/planar-tracking-kernel-check.ts",
		import.meta.url
	)
);
let report: KernelCheckReport;

// On Windows, Bun sometimes never goes away after it has printed the report and
// ended with code 0. So this takes the report as soon as its line is there
// instead of waiting for the process to close.
function runKernelCheck(): Promise<KernelCheckReport> {
	return new Promise((resolve, reject) => {
		const child = spawn("bun", [kernelCheckPath], {
			cwd: repositoryRoot,
			stdio: ["ignore", "pipe", "pipe"],
		});
		let output = "";
		let errors = "";
		child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
			output += chunk;
			const lineEnd = output.indexOf("\n");
			if (lineEnd < 0) return;
			try {
				resolve(JSON.parse(output.slice(0, lineEnd)) as KernelCheckReport);
			} catch (cause) {
				reject(cause);
			}
			child.stdout.destroy();
			child.stderr.destroy();
			child.kill();
			child.unref();
		});
		child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
			errors += chunk;
		});
		child.on("error", reject);
		child.on("close", (code) => {
			reject(new Error(`The kernel check ended with code ${code}.\n${errors}`));
		});
	});
}

beforeAll(async () => {
	report = await runKernelCheck();
}, 120_000);

describe("OpenCV planar tracker kernel", () => {
	it("passes the real WASM synthetic accuracy suite", () => {
		expect(report.translationMaximumErrorPx).toBeLessThan(1);
		expect(report.translationInliers).toBeGreaterThanOrEqual(20);
		expect(report.perspectiveAverageErrorPx).toBeLessThan(2);
		expect(report.perspectiveMaximumErrorPx).toBeLessThan(5);
		expect(report.sequenceMaximumErrorPx).toBeLessThan(2);
		expect(report.blankFrameLost).toBe(true);
		expect(report.texturelessSeedRejected).toBe(true);
	});
});
