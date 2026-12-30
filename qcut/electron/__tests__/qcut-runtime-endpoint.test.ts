import { describe, expect, it } from "vitest";
import {
	DEFAULT_QCUT_API_PORT,
	resolveQCutRuntimeEndpoint,
} from "../claude/runtime-endpoint.js";

describe("Offcut runtime endpoint", () => {
	it("uses the same dynamic port advertised by the running editor", () => {
		expect(
			resolveQCutRuntimeEndpoint({ env: { QCUT_API_PORT: "8898" } })
		).toEqual({
			host: "127.0.0.1",
			port: 8898,
			baseUrl: "http://127.0.0.1:8898",
		});
	});

	it.each([
		"",
		"0",
		"-1",
		"70000",
		"8898.5",
		"8878oops",
		"not-a-port",
	])("falls back for invalid port %s", (value) => {
		expect(
			resolveQCutRuntimeEndpoint({ env: { QCUT_API_PORT: value } }).port
		).toBe(DEFAULT_QCUT_API_PORT);
	});
});
