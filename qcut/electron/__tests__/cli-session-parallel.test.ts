import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CLIPipelineRunner } from "../native-pipeline/cli/cli-runner.js";
import type { CLIRunOptions } from "../native-pipeline/cli/cli-runner.js";
import { parseCliArgs } from "../native-pipeline/cli/cli.js";
import {
	parseSessionLine,
	resetSessionState,
} from "../native-pipeline/cli/cli-runner/session.js";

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

describe("CLI session & parallel", () => {

	describe("Session mode (parseSessionLine)", () => {
		afterEach(() => {
			resetSessionState();
		});

		it("parses a simple command", () => {
			const opts = parseSessionLine("list-models", {});
			expect(opts).not.toBeNull();
			expect(opts!.command).toBe("list-models");
		});

		it("refuses a string flag given no value instead of running the command", () => {
			expect(() =>
				parseSessionLine("editor:project:create --match-media", {})
			).toThrow('Missing value for --match-media in "editor:project:create"');
		});

		it("keeps a non-numeric --time for the command to refuse", () => {
			expect(
				parseSessionLine("editor:timeline:move --time 15oops", {})?.seekTime
			).toBe("15oops");
			expect(
				parseSessionLine("editor:timeline:move --time 15", {})?.seekTime
			).toBe(15);
		});

		it("carries a session-wide --flat into each command", () => {
			expect(parseSessionLine("editor:media:list", { flat: true })?.flat).toBe(
				true
			);
			expect(parseSessionLine("editor:media:list --flat", {})?.flat).toBe(true);
			expect(parseSessionLine("editor:media:list", {})?.flat).toBeUndefined();
		});

		it("parses command with flags", () => {
			const opts = parseSessionLine(
				'stamp-image -t "A cat in space"',
				{}
			);
			expect(opts).not.toBeNull();
			expect(opts!.command).toBe("stamp-image");
			expect(opts!.text).toBe("A cat in space");
		});

		it("parses editor command with project-id", () => {
			const opts = parseSessionLine(
				"editor:navigator:open --project-id abc123",
				{}
			);
			expect(opts).not.toBeNull();
			expect(opts!.command).toBe("editor:navigator:open");
			expect(opts!.projectId).toBe("abc123");
		});

		it("returns null for empty lines", () => {
			expect(parseSessionLine("", {})).toBeNull();
			expect(parseSessionLine("   ", {})).toBeNull();
		});

		it("returns null for comments", () => {
			expect(parseSessionLine("# this is a comment", {})).toBeNull();
		});

		it("returns null for exit/quit", () => {
			expect(parseSessionLine("exit", {})).toBeNull();
			expect(parseSessionLine("quit", {})).toBeNull();
		});

		it("inherits base options", () => {
			const opts = parseSessionLine("list-models", {
				json: true,
				host: "192.168.1.1",
				port: "9999",
			});
			expect(opts).not.toBeNull();
			expect(opts!.json).toBe(true);
			expect(opts!.host).toBe("192.168.1.1");
			expect(opts!.port).toBe("9999");
		});

		it("parses --count flag in session", () => {
			const opts = parseSessionLine("generate-image -t test --count 3", {});
			expect(opts).not.toBeNull();
			expect(opts!.count).toBe(3);
		});

		it("handles single-quoted strings", () => {
			const opts = parseSessionLine("generate-image -t 'hello world'", {});
			expect(opts).not.toBeNull();
			expect(opts!.text).toBe("hello world");
		});

	});

});
