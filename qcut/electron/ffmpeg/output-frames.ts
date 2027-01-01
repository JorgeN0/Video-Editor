/**
 * Which output frames a timeline range covers. Every export path uses these,
 * so a cut falls on the same frame in all of them and in the preview.
 *
 * @module electron/ffmpeg/output-frames
 */

/**
 * A clip edge less than this after a frame's start counts as on that frame,
 * the rule the preview and the renderer export use (ELEMENT_EDGE_NOISE_SECONDS
 * in export-engine-utils.ts).
 */
export const EDGE_NOISE_SECONDS = 0.001;

/**
 * The first output frame at or after `time`: frame n shows what the timeline
 * has at n/fps + 1 ms.
 */
export function outputFrameAt({
	time,
	fps,
}: {
	time: number;
	fps: number;
}): number {
	return Math.max(0, Math.ceil((time - EDGE_NOISE_SECONDS) * fps - 1e-9));
}

/**
 * The output frames a clip shows: frame n is on screen while
 * start <= n/fps + 1 ms < start + duration.
 */
export function overlayFrameWindow({
	startTime,
	duration,
	fps,
}: {
	startTime: number;
	duration: number;
	fps: number;
}): { firstFrame: number; frameCount: number } {
	const firstFrame = outputFrameAt({ time: startTime, fps });
	const endFrame = outputFrameAt({ time: startTime + duration, fps });
	return { firstFrame, frameCount: Math.max(0, endFrame - firstFrame) };
}

/**
 * How long the canvas under a timeline runs: to the end of the last frame a
 * clip can show. Its plain duration drew one more, empty frame when it ended
 * less than a millisecond into that frame.
 */
export function canvasDuration({
	duration,
	fps,
}: {
	duration: number;
	fps: number;
}): number {
	return Math.max(1, outputFrameAt({ time: duration, fps })) / fps;
}

/**
 * Puts a stream on exactly the output frames a window names: its last frame
 * held if it runs short, anything past the window dropped. The start is
 * counted in frames, not seconds, so each frame lands on the same microsecond
 * as the canvas frame under it. A microsecond off is enough for FFmpeg's
 * overlay to leave the layer out of that frame.
 */
export function placeOnOutputFramesFilter({
	firstFrame,
	frameCount,
	fps,
}: {
	firstFrame: number;
	frameCount: number;
	fps: number;
}): string {
	return (
		`tpad=stop_mode=clone:stop=-1,fps=${fps},` +
		`trim=end_frame=${Math.max(1, frameCount)},` +
		`setpts=PTS-STARTPTS+${firstFrame},settb=AVTB`
	);
}
