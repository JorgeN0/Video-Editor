// Adapted from OpenReel Video (MIT License)

/**
 * Karaoke subtitle types — shared across rendering and export.
 *
 * @module lib/captions/karaoke-types
 */

/** Available karaoke animation modes */
export type KaraokeMode =
	| "none"
	| "word-highlight"
	| "word-by-word"
	| "karaoke"
	| "bounce"
	| "typewriter"
	// Jianying caption-pool ports (docs/task/jianying-text-anim-port/RECLASS-2026-08.md):
	| "slam"
	| "spring"
	| "overlap"
	| "expand"
	| "shine"
	| "pulse"
	| "fly-in"
	| "gather"
	| "flip"
	| "blur-roll"
	| "glitch"
	| "mischief";

/** All available karaoke mode values for UI iteration */
export const KARAOKE_MODES: { value: KaraokeMode; label: string }[] = [
	{ value: "none", label: "None" },
	{ value: "word-highlight", label: "Word highlight" },
	{ value: "word-by-word", label: "Word by word" },
	{ value: "karaoke", label: "Karaoke fill" },
	{ value: "bounce", label: "Bounce" },
	{ value: "typewriter", label: "Typewriter" },
	{ value: "slam", label: "Shrink slam" },
	{ value: "spring", label: "Spring" },
	{ value: "overlap", label: "Overlap" },
	{ value: "expand", label: "Expand" },
	{ value: "shine", label: "Light sweep" },
	{ value: "pulse", label: "Rhythm pulse" },
	{ value: "fly-in", label: "Fly in" },
	{ value: "gather", label: "Gather" },
	{ value: "flip", label: "Somersault" },
	{ value: "blur-roll", label: "Blur roll" },
	{ value: "glitch", label: "Glitch flicker" },
	{ value: "mischief", label: "Mischief" },
];

/** Per-word render state computed by karaoke utils */
export interface KaraokeSegment {
	/** ID of the source WordItem */
	wordId: string;
	/** Word text */
	text: string;
	/** Timing state relative to current playback time */
	state: "upcoming" | "active" | "completed" | "hidden";
	/** Opacity (0-1) */
	opacity: number;
	/** Scale factor (1 = normal) */
	scale: number;
	/** Vertical offset in pixels (negative = up) */
	offsetY: number;
	/** Color override — may be a CSS color or a linear-gradient string */
	color?: string;
	/** Horizontal offset in pixels (positive = right) */
	offsetX?: number;
	/** 2D rotation in degrees */
	rotationDeg?: number;
	/** Gaussian blur radius in pixels */
	blurPx?: number;
}
