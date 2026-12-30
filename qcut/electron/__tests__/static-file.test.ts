// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resolveStaticFile } from "../static-file";

let folder = "";
let root = "";

beforeAll(() => {
	folder = mkdtempSync(join(tmpdir(), "static-file-"));
	root = join(folder, "dist");
	mkdirSync(join(root, "ffmpeg"), { recursive: true });
	mkdirSync(join(folder, "dist-other"));
	writeFileSync(join(root, "ffmpeg", "core file.js"), "ok");
	writeFileSync(join(folder, "secret.txt"), "secret");
	writeFileSync(join(folder, "dist-other", "secret.txt"), "secret");
});

afterAll(() => rmSync(folder, { recursive: true, force: true }));

describe("the built-in file server", () => {
	it("serves files of the app", () => {
		expect(
			resolveStaticFile({ root, requestUrl: "/ffmpeg/core%20file.js?v=1" })
		).toBe(join(root, "ffmpeg", "core file.js"));
	});

	it.each([
		"/../secret.txt",
		"/..%2fsecret.txt",
		"/..%5csecret.txt",
		"/ffmpeg/..%2f..%2fsecret.txt",
		"/..%2fdist-other%2fsecret.txt",
		"/%00",
		"/%zz",
		"/ffmpeg",
		"/missing.js",
		"/",
		"",
	])("refuses %s", (requestUrl) => {
		expect(resolveStaticFile({ root, requestUrl })).toBeNull();
	});

	it("refuses absolute paths", () => {
		const outside = encodeURIComponent(join(folder, "secret.txt"));
		expect(resolveStaticFile({ root, requestUrl: `/${outside}` })).toBeNull();
	});
});
