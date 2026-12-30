import { resolve } from "node:path";

/** The FFmpeg that ships with the app, for the computer the tests run on. */
function bundled({ name }: { name: "ffmpeg" | "ffprobe" }): string {
	return resolve(
		__dirname,
		`../resources/ffmpeg/${process.platform}-${process.arch}`,
		process.platform === "win32" ? `${name}.exe` : name
	);
}

export const REAL_FFMPEG = bundled({ name: "ffmpeg" });
export const REAL_FFPROBE = bundled({ name: "ffprobe" });
