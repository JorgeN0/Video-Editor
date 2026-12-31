// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
	EDITOR_CSP,
	isAllowedRequest,
	isSafeExternalLink,
	keepSessionOffline,
} from "../local-only-network";

describe("keeping the editor offline", () => {
	it.each([
		"app://./index.html",
		"blob:app://./1234",
		"data:image/png;base64,AA==",
		"qcut-hyperframes://project/index.html",
		"http://localhost:8080/ffmpeg/core.wasm",
		"http://127.0.0.1:8795/api/claude/health",
		"ws://localhost:5173/",
		"http://[::1]:5173/",
	])("allows %s", (url) => {
		expect(isAllowedRequest({ url })).toBe(true);
	});

	it.each([
		"https://example.com/a.png",
		"http://localhost.example.com/",
		"http://127.0.0.1.example.com/",
		"https://user:localhost@example.com/",
		"http://192.168.1.20/",
		"wss://example.com/",
		"not an address",
	])("blocks %s", (url) => {
		expect(isAllowedRequest({ url })).toBe(false);
	});

	it("cancels blocked requests and reports only the host", () => {
		let listener: (
			details: { url: string },
			callback: (answer: { cancel?: boolean }) => void
		) => void = () => {};
		const onBlocked = vi.fn();
		keepSessionOffline({
			session: {
				webRequest: {
					onBeforeRequest: (handler: typeof listener) => {
						listener = handler;
					},
				},
			} as never,
			onBlocked,
		});
		const callback = vi.fn();
		listener({ url: "https://example.com/secret?key=1" }, callback);
		listener({ url: "app://./index.html" }, callback);
		expect(callback.mock.calls).toEqual([
			[{ cancel: true }],
			[{ cancel: false }],
		]);
		expect(onBlocked.mock.calls).toEqual([[{ host: "example.com" }]]);
	});

	it("opens web and mail links only", () => {
		expect(isSafeExternalLink({ url: "https://example.com" })).toBe(true);
		expect(isSafeExternalLink({ url: "mailto:a@example.com" })).toBe(true);
		for (const url of [
			"file:///C:/Windows/System32/calc.exe",
			"javascript:alert(1)",
			"ms-settings:privacy",
			"",
		]) {
			expect(isSafeExternalLink({ url })).toBe(false);
		}
	});

	it("uses the same rule in the page and names no outside address", () => {
		const page = readFileSync(
			resolve(__dirname, "../../apps/web/index.html"),
			"utf8"
		);
		const [, pageRule] =
			/http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(page) ?? [];
		expect(pageRule).toBe(EDITOR_CSP);
		expect(EDITOR_CSP).not.toContain("https:");
	});
});
