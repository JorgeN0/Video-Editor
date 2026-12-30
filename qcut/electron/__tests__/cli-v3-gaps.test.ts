/**
 * --project-id, --config-dir and --state-dir parsing.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseCliArgs } from "../native-pipeline/cli/cli.js";

describe("CLI v3 gaps — option wiring", () => {
	let exitSpy: ReturnType<typeof vi.spyOn>;
	let consoleSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		exitSpy = vi.spyOn(process, "exit").mockImplementation(() => {
			throw new Error("process.exit");
		});
		consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
	});

	afterEach(() => {
		exitSpy.mockRestore();
		consoleSpy.mockRestore();
	});

	describe("--project-id option", () => {
		it("parses --project-id", () => {
			const opts = parseCliArgs([
				"editor:media:list",
				"--project-id",
				"my-film",
			]);
			expect(opts.projectId).toBe("my-film");
		});

		it("projectId defaults to undefined when not provided", () => {
			const opts = parseCliArgs([
				"editor:media:list",
			]);
			expect(opts.projectId).toBeUndefined();
		});
	});

	describe("--config-dir option", () => {
		it("parses --config-dir", () => {
			const opts = parseCliArgs([
				"system-doctor",
				"--config-dir",
				"/custom/config",
			]);
			expect(opts.configDir).toBe("/custom/config");
		});

		it("parses --state-dir", () => {
			const opts = parseCliArgs([
				"system-doctor",
				"--state-dir",
				"/custom/state",
			]);
			expect(opts.stateDir).toBe("/custom/state");
		});
	});
});

