import { describe, expect, it } from "vitest";
import { handleSystemDoctor, runDoctor } from "../cli-handlers-system-doctor";

describe("runDoctor", () => {
	it("includes bun and ffmpeg checks", () => {
		const report = runDoctor();
		const names = report.checks.map((c) => c.name);
		expect(names).toContain("bun");
		expect(names).toContain("ffmpeg");
	});

	it("returns a stable shape", () => {
		const report = runDoctor();
		expect(typeof report.status).toBe("string");
		expect(Array.isArray(report.checks)).toBe(true);
	});

	it("overall status follows fail-if-any-fail rule", () => {
		const report = runDoctor();
		const anyFail = report.checks.some((c) => c.status === "fail");
		expect(report.status).toBe(anyFail ? "fail" : "ok");
	});
});

describe("handleSystemDoctor", () => {
	it("returns CLIResult with data attached", () => {
		const result = handleSystemDoctor();
		expect(result).toHaveProperty("success");
		expect(result.data).toBeDefined();
		const data = result.data as { status: string };
		expect(["ok", "fail"]).toContain(data.status);
	});

	it("success mirrors the report's status", () => {
		const result = handleSystemDoctor();
		const data = result.data as { status: string };
		if (data.status === "ok") {
			expect(result.success).toBe(true);
		} else {
			expect(result.success).toBe(false);
			expect(result.error).toMatch(/doctor failed/);
		}
	});
});
