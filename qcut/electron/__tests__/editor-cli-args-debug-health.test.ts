import { describe, expect, it } from "vitest";
import { parseCliArgs } from "../native-pipeline/cli/cli.js";

describe("Editor CLI args — debug trace and deep health", () => {
	it("parses --debug-trace", () => {
		const opts = parseCliArgs([
			"editor:health",
			"--debug-trace",
		]);

		expect(opts.command).toBe("editor:health");
		expect(opts.debugTrace).toBe(true);
	});

	it("debugTrace defaults to false", () => {
		const opts = parseCliArgs([
			"editor:health",
		]);

		expect(opts.debugTrace).toBe(false);
	});

	it("parses --deep for editor:health", () => {
		const opts = parseCliArgs(["editor:health", "--deep", "--status-only"]);

		expect(opts.command).toBe("editor:health");
		expect(opts.deep).toBe(true);
		expect(opts.statusOnly).toBe(true);
	});
});
