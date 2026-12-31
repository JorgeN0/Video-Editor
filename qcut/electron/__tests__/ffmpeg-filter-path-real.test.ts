import { REAL_FFMPEG, REAL_FFPROBE } from "./real-ffmpeg";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { escapeFfmpegFilterPath } from "../ffmpeg/color-lut-file.js";
import { verifyFFmpegBinary } from "../ffmpeg/health.js";
import { handleSubtitleExport } from "../native-pipeline/cli/cli-handlers-subtitle.js";

// An invalid drawtext chain sends the export to its ASS burn-in.
vi.mock("../native-pipeline/subtitle/subtitle-drawtext.js", () => ({
	buildDrawtextFilters: () => "no_such_filter",
}));
vi.mock("../ffmpeg/paths.js", () => ({
	getFFmpegPath: () => REAL_FFMPEG,
	getFFprobePath: () => REAL_FFPROBE,
}));

// Spaces, an apostrophe and filter-graph punctuation; on Windows the path also has a drive colon.
const root = fs.mkdtempSync(path.join(tmpdir(), "qcut-filter-path-"));
const folder = path.join(root, "Jo's [video], files;");

function run(args: string[]): Buffer {
	const result = spawnSync(REAL_FFMPEG, ["-v", "error", ...args], {
		maxBuffer: 16 * 1024 * 1024,
	});
	expect(result.status, result.stderr.toString()).toBe(0);
	return result.stdout;
}

function frame(file: string, filter = "null"): Buffer {
	return run([
		...["-i", file, "-vf", filter, "-frames:v", "1"],
		...["-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
	]);
}

describe.skipIf(!fs.existsSync(REAL_FFMPEG))(
	"FFmpeg filter paths (real ffmpeg)",
	() => {
		const video = path.join(folder, "clip.mp4");

		beforeAll(() => {
			fs.mkdirSync(folder, { recursive: true });
			run([
				...["-f", "lavfi", "-i", "color=black:s=320x180:r=10:d=1"],
				...["-c:v", "libx264", "-pix_fmt", "yuv420p", video],
			]);
			fs.writeFileSync(
				path.join(folder, "clip.srt"),
				"1\n00:00:00,000 --> 00:00:01,000\nHello\n"
			);
		}, 60_000);

		afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

		it("burns a subtitle from the CLI's ASS filter", async () => {
			const result = await handleSubtitleExport(
				{
					command: "subtitle-export",
					input: video,
					outputDir: folder,
					quiet: true,
				} as Parameters<typeof handleSubtitleExport>[0],
				() => {},
				new AbortController().signal
			);
			expect(result.data).toMatchObject({ filterUsed: "ass" });
			const burned = frame(result.outputPath as string);
			expect(burned.equals(frame(video))).toBe(false);
		}, 60_000);

		it("reads the version of an n-prefixed build", async () => {
			const health = await verifyFFmpegBinary();
			expect(health.ffmpegVersion).toMatch(/^\d+\.\d+/);
			expect(health.ffprobeVersion).toMatch(/^\d+\.\d+/);
		});

		it("reads a LUT from the folder", () => {
			const lut = path.join(folder, "invert.cube");
			const rows = [0, 1, 2, 3, 4, 5, 6, 7].map(
				(i) => `${1 - (i & 1)} ${1 - ((i >> 1) & 1)} ${1 - (i >> 2)}`
			);
			fs.writeFileSync(lut, `LUT_3D_SIZE 2\n${rows.join("\n")}\n`);
			const graded = frame(
				video,
				`lut3d=file='${escapeFfmpegFilterPath(lut)}'`
			);
			expect(graded[0]).toBeGreaterThan(240);
		}, 60_000);
	}
);
