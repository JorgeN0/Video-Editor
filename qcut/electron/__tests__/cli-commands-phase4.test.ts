import { beforeEach, describe, expect, it, vi } from "vitest";
import { CLIPipelineRunner } from "../native-pipeline/cli/cli-runner.js";
import type { CLIRunOptions } from "../native-pipeline/cli/cli-runner.js";
import { parseCliArgs } from "../native-pipeline/cli/cli.js";

function defaultOptions(overrides: Partial<CLIRunOptions> = {}): CLIRunOptions {
	return {
		command: "system-doctor",
		outputDir: "./test-output",
		saveIntermediates: false,
		json: false,
		verbose: false,
		quiet: false,
		...overrides,
	};
}

describe("CLI new commands — Phase 4", () => {



	// init-project test
	it("init-project returns created directories", async () => {
		const runner = new CLIPipelineRunner();
		const noop = vi.fn();
		const result = await runner.run(
			defaultOptions({
				command: "init-project",
				directory: `/tmp/test-qcut-init-${Date.now()}`,
				dryRun: true,
			}),
			noop
		);
		expect(result.success).toBe(true);
		const data = result.data as { created: string[] };
		expect(data.created.length).toBeGreaterThan(0);
	});

	// structure-info test
	it("structure-info returns project info", async () => {
		const runner = new CLIPipelineRunner();
		const noop = vi.fn();
		const result = await runner.run(
			defaultOptions({ command: "structure-info", directory: "." }),
			noop
		);
		expect(result.success).toBe(true);
		const data = result.data as {
			projectDir: string;
			directories: { path: string; fileCount: number; exists: boolean }[];
			totalFiles: number;
		};
		expect(Array.isArray(data.directories)).toBe(true);
		expect(data.directories.length).toBeGreaterThan(0);
		expect(typeof data.totalFiles).toBe("number");
		expect(typeof data.projectDir).toBe("string");
	});
});
