import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	CLIPipelineRunner,
	createProgressReporter,
} from "../native-pipeline/cli/cli-runner.js";
import type { CLIRunOptions } from "../native-pipeline/cli/cli-runner.js";
import { parseCliArgs } from "../native-pipeline/cli/cli.js";
function defaultOptions(overrides: Partial<CLIRunOptions> = {}): CLIRunOptions {
	return {
		command: "list-models",
		outputDir: "./test-output",
		saveIntermediates: false,
		json: false,
		verbose: false,
		quiet: false,
		...overrides,
	};
}

describe("CLI pipeline", () => {
	describe("CLI Argument Parser", () => {
		let exitSpy: ReturnType<typeof vi.spyOn>;
		let consoleSpy: ReturnType<typeof vi.spyOn>;

		beforeEach(() => {
			exitSpy = vi.spyOn(process, "exit").mockImplementation(() => {
				throw new Error("process.exit");
			});
			consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});
		});

		afterEach(() => {
			exitSpy.mockRestore();
			consoleSpy.mockRestore();
		});

		it("errors on unknown command with exit code 2", () => {
			const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
			expect(() => parseCliArgs(["bad-cmd"])).toThrow("process.exit");
			expect(exitSpy).toHaveBeenCalledWith(2);
			errorSpy.mockRestore();
		});

		it("--help prints usage and exits with code 0", () => {
			expect(() => parseCliArgs(["--help"])).toThrow("process.exit");
			expect(exitSpy).toHaveBeenCalledWith(0);
			expect(consoleSpy).toHaveBeenCalled();
			const output = consoleSpy.mock.calls[0][0] as string;
			expect(output).toContain("offcut-pipeline");
			expect(output).toContain("Groups:");
		});

		it("command-level --help prints usage and exits", () => {
			expect(() => parseCliArgs(["system-doctor", "--help"])).toThrow(
				"process.exit"
			);
			expect(exitSpy).toHaveBeenCalledWith(0);
		});

		it("--json flag sets json output mode", () => {
			const opts = parseCliArgs(["system-doctor", "--json"]);
			expect(opts.json).toBe(true);
		});

		it("defaults output-dir to ~/Documents/Offcut/exports when not specified", () => {
			const os = require("node:os");
			const path = require("node:path");
			const opts = parseCliArgs(["system-doctor"]);
			expect(opts.outputDir).toBe(
				path.join(os.homedir(), "Documents", "Offcut", "exports")
			);
		});

		it("uses custom --output-dir value", () => {
			const opts = parseCliArgs(["system-doctor", "-o", "/tmp/my-dir"]);
			expect(opts.outputDir).toBe("/tmp/my-dir");
		});

		it("--version prints version and exits", () => {
			expect(() => parseCliArgs(["--version"])).toThrow("process.exit");
			expect(exitSpy).toHaveBeenCalledWith(0);
		});
	});

	describe("CLIPipelineRunner — unknown command", () => {
		it("errors on unrecognized command", async () => {
			const runner = new CLIPipelineRunner();
			const noop = vi.fn();
			const result = await runner.run(
				defaultOptions({ command: "do-magic" }),
				noop
			);

			expect(result.success).toBe(false);
			expect(result.error).toContain("Unknown command");
		});
	});

	describe("CLIPipelineRunner — abort", () => {
		it("abort cancels the abort controller signal", () => {
			const runner = new CLIPipelineRunner();
			expect(runner.signal.aborted).toBe(false);
			runner.abort();
			expect(runner.signal.aborted).toBe(true);
		});
	});

	describe("createProgressReporter", () => {
		it("produces no output in quiet mode", () => {
			const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});
			const reporter = createProgressReporter({ json: false, quiet: true });
			reporter({
				stage: "processing",
				percent: 50,
				message: "Working...",
				model: "test",
			});
			expect(consoleSpy).not.toHaveBeenCalled();
			consoleSpy.mockRestore();
		});

		it("suppresses progress output in json mode", () => {
			const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});
			const reporter = createProgressReporter({ json: true, quiet: false });
			reporter({
				stage: "processing",
				percent: 50,
				message: "Working...",
				model: "test",
			});
			// In --json mode, progress is suppressed so only the final
			// result JSON goes to stdout (use --stream for JSONL events)
			expect(consoleSpy).toHaveBeenCalledTimes(0);
			consoleSpy.mockRestore();
		});

		it("uses stdout.write for TTY inline progress", () => {
			const origIsTTY = process.stdout.isTTY;
			Object.defineProperty(process.stdout, "isTTY", {
				value: true,
				writable: true,
			});
			const writeSpy = vi
				.spyOn(process.stdout, "write")
				.mockImplementation(() => true);

			const reporter = createProgressReporter({ json: false, quiet: false });
			reporter({ stage: "processing", percent: 50, message: "Working..." });

			expect(writeSpy).toHaveBeenCalled();
			const written = writeSpy.mock.calls[0][0] as string;
			expect(written).toContain("50%");
			expect(written).toContain("Working...");

			writeSpy.mockRestore();
			Object.defineProperty(process.stdout, "isTTY", {
				value: origIsTTY,
				writable: true,
			});
		});

		it("writes newline on complete stage in TTY mode", () => {
			const origIsTTY = process.stdout.isTTY;
			Object.defineProperty(process.stdout, "isTTY", {
				value: true,
				writable: true,
			});
			const writeSpy = vi
				.spyOn(process.stdout, "write")
				.mockImplementation(() => true);

			const reporter = createProgressReporter({ json: false, quiet: false });
			reporter({ stage: "complete", percent: 100, message: "Done" });

			// Should have two writes: the progress bar and the newline
			expect(writeSpy).toHaveBeenCalledTimes(2);
			expect(writeSpy.mock.calls[1][0]).toBe("\n");

			writeSpy.mockRestore();
			Object.defineProperty(process.stdout, "isTTY", {
				value: origIsTTY,
				writable: true,
			});
		});
	});
});
