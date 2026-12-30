/**
 * The distance between two baselines in an export is fontSize × lineHeight, as
 * in the preview, whether the break was typed or made by wrapping. Measured
 * from pixels the real FFmpeg and libass drew.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildTimelineAssLayers } from "../../apps/web/src/lib/export/export-engine-cli-text";
import type {
	TextElement,
	TimelineTrack,
} from "../../apps/web/src/types/timeline";
import {
	assFontFamilyInstalled,
	assFontMetrics,
} from "../claude/handlers/claude-export-handler/ass-font-metrics.js";
import { prepareAssFontsDirectory } from "../claude/handlers/claude-export-handler/ass-fonts-dir.js";
import {
	buildTextAss,
	collectTextOverlays,
} from "../claude/handlers/claude-export-handler/text-overlay.js";
import type { ClaudeTimeline } from "../types/claude-api.js";

const ffmpeg = path.resolve(
	__dirname,
	"../../node_modules/ffmpeg-static",
	process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg"
);
const WIDTH = 1920;
const HEIGHT = 1080;
const FONT_SIZE = 60;
let work = "";
let renders = 0;

/** The rows each line of text starts and ends on, top to bottom. */
function render(script: string): Array<{ top: number; bottom: number }> {
	const name = `render-${renders++}`;
	const directory = prepareAssFontsDirectory({
		scripts: [script],
		directory: path.join(work, `${name}-fonts`),
	});
	const filterPath = (file: string) =>
		file.replace(/\\/g, "/").replace(/:/g, "\\:");
	fs.writeFileSync(path.join(work, `${name}.ass`), script, "utf8");
	const fontsdir = directory ? `:fontsdir='${filterPath(directory)}'` : "";
	const result = spawnSync(
		ffmpeg,
		[
			...["-v", "error", "-f", "lavfi"],
			...["-i", `color=c=black:s=${WIDTH}x${HEIGHT}:d=0.04:r=25`],
			...[
				"-vf",
				`ass='${filterPath(path.join(work, `${name}.ass`))}'${fontsdir}`,
			],
			...["-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "gray", "-"],
		],
		{ maxBuffer: WIDTH * HEIGHT * 2, timeout: 60_000 }
	);
	if (result.status !== 0) throw new Error(result.stderr?.toString());
	const bands: Array<{ top: number; bottom: number }> = [];
	let open = false;
	for (let y = 0; y < HEIGHT; y++) {
		const row = result.stdout.subarray(y * WIDTH, (y + 1) * WIDTH);
		const ink = row.some((value) => value > 128);
		if (ink && !open) bands.push({ top: y, bottom: y });
		if (ink) bands[bands.length - 1].bottom = y;
		open = ink;
	}
	return bands;
}

function tracksFor(overrides: Partial<TextElement>): TimelineTrack[] {
	const element: TextElement = {
		id: "text-1",
		type: "text",
		name: "Text",
		content: "HHHH\nHHHH",
		fontSize: FONT_SIZE,
		fontFamily: "Inter",
		color: "#ffffff",
		backgroundColor: "transparent",
		textAlign: "center",
		fontWeight: "normal",
		fontStyle: "normal",
		textDecoration: "none",
		width: 900,
		height: 420,
		x: 0,
		y: 0,
		rotation: 0,
		opacity: 1,
		duration: 2,
		startTime: 0,
		trimStart: 0,
		trimEnd: 0,
		...overrides,
	};
	return [{ id: "track", name: "Text", type: "text", elements: [element] }];
}

const paths = {
	native: (tracks: TimelineTrack[]) =>
		buildTextAss({
			overlays: collectTextOverlays({
				name: "Lines",
				duration: 2,
				width: WIDTH,
				height: HEIGHT,
				fps: 30,
				tracks,
			} as unknown as ClaudeTimeline),
			width: WIDTH,
			height: HEIGHT,
		}),
	dialog: (tracks: TimelineTrack[]) =>
		buildTimelineAssLayers({
			tracks,
			canvasWidth: WIDTH,
			canvasHeight: HEIGHT,
			fps: 30,
			fontMetrics: (request) => assFontMetrics(request),
			measureCaptionText: () => 0,
		}).layers[0].content,
};

describe.skipIf(!fs.existsSync(ffmpeg))(
	"export line height - real FFmpeg",
	{ timeout: 60_000 },
	() => {
		beforeAll(() => {
			work = fs.mkdtempSync(path.join(tmpdir(), "qcut-line-height-"));
		});
		afterAll(() => {
			fs.rmSync(work, { recursive: true, force: true });
		});

		for (const verticalAlign of ["top", "middle", "bottom"] as const) {
			it(`places a ${verticalAlign}-aligned block where the dialog export does`, () => {
				const tracks = tracksFor({
					content: "HHHH\nHHHH\nHHHH",
					verticalAlign,
				});
				const native = render(paths.native(tracks));
				const dialog = render(paths.dialog(tracks));
				expect(native).toHaveLength(3);
				for (const [index, band] of native.entries()) {
					expect(Math.abs(band.top - dialog[index].top)).toBeLessThanOrEqual(1);
				}
			});
		}

		for (const family of ["Inter", "Arial"]) {
			for (const [path_, build] of Object.entries(paths)) {
				for (const lineHeight of [0.9, 1.2, 1.6]) {
					it.skipIf(!assFontFamilyInstalled({ family }))(
						`${path_} ${family} ${lineHeight}: typed and wrapped lines`,
						() => {
							const typed = { fontFamily: family, lineHeight };
							// Too narrow for both words, so it wraps by itself.
							const wrapped = {
								...typed,
								content: "HHHH HHHH",
								width: 260,
							};
							const distances = [typed, wrapped].map((overrides) => {
								const bands = render(build(tracksFor(overrides)));
								expect(bands).toHaveLength(2);
								return bands[1].top - bands[0].top;
							});
							console.info(
								`LINEHEIGHT ${path_} ${family} ${lineHeight}: want ${FONT_SIZE * lineHeight}, typed ${distances[0]}, wrapped ${distances[1]}`
							);
							for (const distance of distances) {
								expect(
									Math.abs(distance - FONT_SIZE * lineHeight)
								).toBeLessThanOrEqual(1);
							}
						}
					);
				}
			}
		}
	}
);
