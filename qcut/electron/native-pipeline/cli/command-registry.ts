/**
 * Central Command Registry — global flags, categories,
 * and non-editor command definitions.
 *
 * Editor commands (~87) live in command-registry-editor.ts to
 * stay within the 800-line-per-file limit.
 *
 * @module electron/native-pipeline/cli/command-registry
 */

import { EDITOR_COMMANDS } from "./command-registry-editor.js";
import { EFFECT_LAB_COMMANDS } from "./command-registry-effect-lab.js";
import { STICKER_LAB_COMMANDS } from "./command-registry-sticker-lab.js";
import { TEXT_LAB_COMMANDS } from "./command-registry-text-lab.js";
export type {
	FlagDef,
	CommandDef,
	CategoryDef,
} from "./command-registry-types.js";
import type {
	FlagDef,
	CommandDef,
	CategoryDef,
} from "./command-registry-types.js";

/** Shorthand flag builder. */
function f(
	name: string,
	type: FlagDef["type"],
	desc: string,
	opts?: Partial<FlagDef>
): FlagDef {
	return { name, type, description: desc, ...opts };
}

// ─── Global Flags ────────────────────────────────────────────────────

/** Flags available to every CLI command (output, verbosity, etc.). */
export const GLOBAL_FLAGS: FlagDef[] = [
	f("--focus", "boolean", "Bring the editor window to the target project", {
		default: false,
	}),
	f("--output-dir", "string", "Output directory", {
		short: "-o",
		default: "$QCUT_OUTPUT_DIR or ~/Documents/Offcut/exports",
	}),
	f("--policy", "string", "Path to a JSON action policy file"),
	f("--resume", "string", "Resume and autosave a named CLI session"),
	f("--json", "boolean", "Output results as JSON", { default: false }),
	f("--quiet", "boolean", "Suppress progress output", {
		short: "-q",
		default: false,
	}),
	f("--force", "boolean", "Bypass action-policy confirmations", {
		default: false,
	}),
	f("--verbose", "boolean", "Verbose output", { short: "-v", default: false }),
	f("--help", "boolean", "Show help", { short: "-h" }),
	f("--version", "boolean", "Show version"),
	f("--session", "boolean", "Session mode: read commands from stdin", {
		default: false,
	}),
	f("--skip-health", "boolean", "Skip editor health check", { default: false }),
	f(
		"--no-capability-check",
		"boolean",
		"Skip per-request capability warnings",
		{ default: false }
	),
	f("--host", "string", "Editor API host (default: 127.0.0.1)"),
	f("--port", "string", "Editor API port (auto-selected when omitted)"),
	f("--token", "string", "Editor API auth token"),
];

// ─── Categories ──────────────────────────────────────────────────────

/** Ordered list of command categories shown in CLI help output. */
export const CATEGORIES: CategoryDef[] = [
	{
		name: "application",
		label: "Offcut Application",
		commands: ["cli-install", "cli-status"],
	},
	{
		name: "generation",
		label: "Image Commands",
		commands: ["stamp-image"],
	},
	{
		name: "composition",
		label: "Timeline Composition",
		commands: [
			"compose-schema",
			"compose-validate",
			"compose-render",
			"compose-project",
		],
	},
	{
		name: "analysis",
		label: "Analysis Commands",
		commands: ["analyze-index", "analyze-inspect"],
	},
	{
		name: "editing",
		label: "Editing Commands",
		commands: [
			"edit-plan",
			"edit-verify",
			"video-lab-deflicker",
			"sticker-overlay",
		],
	},
	{
		name: "transition",
		label: "Local Transition Commands",
		commands: ["transition-list", "transition-doctor", "transition-render"],
	},
	{
		name: "filter-lab",
		label: "Filter Lab",
		commands: [
			"filter-lab-list",
			"filter-lab-catalog",
			"filter-lab-render",
			"filter-lab-render-independent",
			"filter-lab-catalog-independent",
			"filter-lab-pipeline",
			"filter-lab-compare",
			"filter-lab-match",
			"filter-lab-verify",
			"filter-lab-verify-batch",
			"filter-lab-coverage",
		],
	},
	{
		name: "text-lab",
		label: "Text Lab",
		commands: ["text-lab-list", "text-lab-animations", "text-lab-render"],
	},
	{
		name: "sticker-lab",
		label: "Sticker Lab",
		commands: [
			"sticker-lab-catalogs",
			"sticker-lab-categories",
			"sticker-lab-items",
			"sticker-lab-search",
		],
	},
	{
		name: "effect-lab",
		label: "Effect Lab",
		commands: [
			"effect-lab-list",
			"effect-lab-list-independent",
			"effect-lab-search",
			"effect-lab-doctor",
			"effect-lab-render",
			"effect-lab-render-independent",
		],
	},
	{
		name: "instances",
		label: "Offcut Instances",
		commands: ["instances-list", "instances-use"],
	},
	{
		name: "diagnostics",
		label: "Diagnostics",
		commands: ["system-doctor"],
	},
	{
		name: "project",
		label: "Project Setup",
		commands: ["init-project", "organize-project", "structure-info"],
	},
	{
		name: "recording",
		label: "Screen Recording",
		commands: ["record", "record-daemon"],
	},
	{
		name: "subtitle",
		label: "Subtitle Commands",
		commands: ["subtitle-style", "subtitle-export"],
	},
	{
		name: "editor",
		label: "Editor Commands",
		commands: [], // populated dynamically from EDITOR_COMMANDS keys
	},
];

// ─── Non-Editor Commands ─────────────────────────────────────────────

const TRANSITION_ENGINE = f(
	"--engine",
	"string",
	"Select jianying-local or independent. IDs from transition list --engine independent automatically use Offcut C++ when rendering",
	{ enum: ["jianying-local", "independent"], default: "jianying-local" }
);

const MANIFEST_CONFIG_DESCRIPTION =
	"Offcut compose manifest JSON path (format: `offcut compose schema`)";

const CORE_COMMANDS: Record<string, CommandDef> = {
	"compose-snapshot": {
		name: "compose-snapshot",
		description:
			"Capture a ComposeSnapshot of the running editor's active timeline",
		category: "composition",
		flags: [
			f("--project-id", "string", "Project to snapshot (defaults to active)"),
			f("--output", "string", "Snapshot JSON output path"),
		],
		examples: [
			"offcut compose snapshot --output snapshot.json --json",
			"offcut compose snapshot --project-id my-project --json",
		],
	},
	"compose-plan": {
		name: "compose-plan",
		description: "Plan a ComposePatch from a snapshot with the local heuristic",
		category: "composition",
		flags: [
			f("--snapshot", "string", "ComposeSnapshot JSON (path or @file)", {
				required: true,
			}),
			f(
				"--intent",
				"string",
				"Intent kind (smart-packaging, subtitle-style, resource-match, full-compose) or intent JSON"
			),
			f("--provider", "string", "local", { default: "local" }),
			f("--output", "string", "Patch JSON output path"),
		],
		examples: [
			"offcut compose plan --snapshot snapshot.json --provider local --output patch.json --json",
			"offcut compose plan --snapshot snapshot.json --intent smart-packaging --json",
		],
	},
	"compose-schema": {
		name: "compose-schema",
		description:
			"Print the compose manifest format: every field with its type, default, and meaning, plus an example",
		category: "composition",
		flags: [],
		examples: ["offcut compose schema", "offcut compose schema --json"],
	},
	"compose-validate": {
		name: "compose-validate",
		description:
			"Manifest mode (--config) resolves local resources; patch mode (--snapshot --patch) checks a ComposePatch against its snapshot",
		category: "composition",
		flags: [
			f("--config", "string", MANIFEST_CONFIG_DESCRIPTION, {
				short: "-c",
			}),
			f("--output", "string", "Optional compose-lock JSON output path"),
			f("--snapshot", "string", "ComposeSnapshot JSON (path or @file)"),
			f("--patch", "string", "ComposePatch JSON (path or @file)"),
		],
		examples: [
			"offcut compose validate --config edit.qcut-compose.json --json",
			"offcut compose validate --snapshot snapshot.json --patch patch.json --json",
		],
	},
	"compose-apply": {
		name: "compose-apply",
		description:
			"Validate a ComposePatch and apply it to the running editor timeline atomically",
		category: "composition",
		flags: [
			f("--snapshot", "string", "ComposeSnapshot JSON (path or @file)", {
				required: true,
			}),
			f("--patch", "string", "ComposePatch JSON (path or @file)", {
				required: true,
			}),
			f("--project-id", "string", "Target project (defaults to snapshot's)"),
		],
		examples: [
			"offcut compose apply --snapshot snapshot.json --patch patch.json --json",
		],
	},
	"compose-render": {
		name: "compose-render",
		description:
			"Render a multi-clip edit with Filter Lab cards, crossfades, stickers, and sound effects",
		category: "composition",
		flags: [
			f("--config", "string", MANIFEST_CONFIG_DESCRIPTION, {
				short: "-c",
			}),
			f("--output", "string", "Output MP4 path"),
			f("--dry-run", "boolean", "Resolve and lock resources without rendering"),
			f("--force", "boolean", "Replace an existing output after verification"),
			f(
				"--snapshot",
				"string",
				"ComposeSnapshot JSON for editor-target renders"
			),
			f("--patch", "string", "ComposePatch JSON for editor-target renders"),
			f("--target", "string", "editor (patch mode); manifests render headless"),
			f(
				"--verify-frames",
				"string",
				"Comma-separated timestamps to screenshot"
			),
		],
		examples: [
			"offcut compose render --config edit.qcut-compose.json --output final.mp4 --json",
			"offcut compose render --snapshot snapshot.json --patch patch.json --target editor --verify-frames 0,3 --json",
		],
	},
	"compose-project": {
		name: "compose-project",
		description:
			"Package a portable compose bundle, or build an editable Offcut project through the running editor (--target editor)",
		category: "composition",
		flags: [
			f("--config", "string", MANIFEST_CONFIG_DESCRIPTION, {
				short: "-c",
				required: true,
			}),
			f("--project-dir", "string", "Portable compose project directory"),
			f("--force", "boolean", "Replace an existing project directory"),
			f("--target", "string", "editor: build a real project in Offcut Desktop"),
			f("--name", "string", "editor target: create a new project by name"),
			f("--project-id", "string", "editor target: write into this project"),
			f("--no-verify", "boolean", "editor target: skip the reopen check"),
		],
		examples: [
			"offcut compose project --config edit.qcut-compose.json --project-dir ./qcut-compose-project --json",
			'offcut compose project --config edit.qcut-compose.json --target editor --name "Compose Demo" --json',
		],
	},
	"transition-list": {
		name: "transition-list",
		description: "List presets available for the selected transition engine",
		category: "transition",
		flags: [TRANSITION_ENGINE],
		examples: [
			"offcut transition list --json",
			"offcut transition list --engine independent --json",
		],
	},
	"transition-doctor": {
		name: "transition-doctor",
		description:
			"Check the selected transition engine and its local dependencies",
		category: "transition",
		flags: [TRANSITION_ENGINE],
		examples: [
			"offcut transition doctor --json",
			"offcut transition doctor --engine independent --json",
		],
	},
	"transition-render": {
		name: "transition-render",
		description:
			"Join two videos with a transition and export a silent H.264 MP4",
		category: "transition",
		flags: [
			TRANSITION_ENGINE,
			f("--force", "boolean", "Replace an existing output file"),
			f("--preset", "string", "Transition Lab preset ID or localized name", {
				required: true,
			}),
			f("--input-a", "string", "Video before the cut", { required: true }),
			f("--input-b", "string", "Video after the cut", { required: true }),
			f("--output", "string", "Output MP4 path"),
			f("--duration", "number", "Transition duration in seconds"),
			f("--fps", "number", "Output frame rate"),
			f("--width", "number", "Output width"),
			f("--height", "number", "Output height"),
		],
		examples: [
			"offcut transition render --preset jianying-local-traverse-3 --input-a a.mp4 --input-b b.mp4 --output joined.mp4",
			"offcut transition render --preset wipe-up --input-a a.mp4 --input-b b.mp4 --output wipe.mp4 --json",
			"offcut transition render --preset page-turn --input-a a.mp4 --input-b b.mp4 --output page.mp4 --json",
			"offcut transition render --engine independent --preset move-left --input-a a.mp4 --input-b b.mp4 --output joined.mp4 --json",
		],
	},
	"filter-lab-list": {
		name: "filter-lab-list",
		description:
			"List the locally cached Jianying LUTs the filter lab can score against, with their Jianying titles and panel categories when the local metadata DB has them",
		category: "filter-lab",
		flags: [],
		examples: ["offcut filter-lab list --json"],
	},
	"filter-lab-catalog": {
		name: "filter-lab-catalog",
		description:
			"Dump every filter card the local Jianying metadata caches know about (capability tags, implementation kind, cache and verification status), with deterministic stratified sampling for batch parity runs",
		category: "filter-lab",
		flags: [
			f("--sample", "number", "Deterministic stratified sample of N cards"),
			f("--seed", "number", "Sample seed; same seed reproduces the sample"),
			f(
				"--stratify",
				"string",
				"Comma-separated fields to stratify by (default: implementation)"
			),
		],
		examples: [
			"offcut filter-lab catalog --json",
			"offcut filter-lab catalog --sample 30 --seed 7 --stratify implementation,requirements --json",
		],
	},
	"filter-lab-render": {
		name: "filter-lab-render",
		description:
			"Apply an available Filter Lab card to a local image or video using the editor's LUT, native portrait, or multi-pass renderer; apply is an alias",
		category: "filter-lab",
		flags: [
			f(
				"--resource-id",
				"string",
				"Exact filter resource ID from filter-lab catalog",
				{ required: true }
			),
			f("--input", "string", "Local image or video path", {
				short: "-i",
				required: true,
			}),
			f("--output", "string", "Output PNG for an image, or MP4 for a video"),
			f("--filter-version", "string", "Require this exact cached version"),
			f(
				"--filter-intensity",
				"number",
				"Filter intensity from 0 to 100 (default: 100)"
			),
			f("--duration", "string", "Render at most this many seconds of video"),
			f("--fps", "number", "Video output frame rate (default: source average)"),
			f(
				"--dry-run",
				"boolean",
				"Validate the card, runtime, and input without rendering"
			),
			f(
				"--force",
				"boolean",
				"Replace an existing output after a successful render"
			),
		],
		examples: [
			"offcut filter-lab render --resource-id 7524288987129810214 -i portrait.jpg --output filtered.png --json",
			"offcut filter-lab apply --resource-id 7392898023505792319 -i clip.mp4 --output filtered.mp4 --duration 2 --json",
		],
	},
	"filter-lab-catalog-independent": {
		name: "filter-lab-catalog-independent",
		description:
			"List locally cached filters supported by the independent Offcut Metal renderer",
		category: "filter-lab",
		flags: [],
		examples: ["offcut filter-lab catalog-independent --json"],
	},
	"filter-lab-render-independent": {
		name: "filter-lab-render-independent",
		description:
			"Render supported local LUTs and multi-pass graphs with Offcut's own Metal host, without Jianying libraries (macOS, up to 1080p)",
		category: "filter-lab",
		flags: [
			f("--resource-id", "string", "Resource ID from catalog-independent", {
				required: true,
			}),
			f("--input", "string", "Local image or video", {
				short: "-i",
				required: true,
			}),
			f("--output", "string", "New output PNG or MP4 path", { required: true }),
			f("--filter-version", "string", "Require exact local LUT version"),
			f("--filter-intensity", "number", "Intensity 0 to 100 (default: 100)"),
			f("--duration", "string", "Maximum video duration in seconds"),
			f("--fps", "number", "Output video frame rate"),
			f("--dry-run", "boolean", "Validate input, local LUT, and host"),
			f("--force", "boolean", "Replace output only after successful rendering"),
		],
		examples: [
			"offcut filter-lab render-independent --resource-id 7160594413847203085 -i source.png --output fog-qcut.png --json",
		],
	},
	"filter-lab-pipeline": {
		name: "filter-lab-pipeline",
		description:
			"Apply 2 to 16 ordered Filter Lab cards with one media decode and one final encode; FFmpeg and native filter backends may be mixed",
		category: "filter-lab",
		flags: [
			f(
				"--filter-step",
				"string[]",
				'Ordered "resource-id[:intensity]" step; repeat for each filter'
			),
			f(
				"--resource-id",
				"string[]",
				"Ordered resource ID using the shared --filter-intensity; repeatable"
			),
			f("--input", "string", "Local image or video path", {
				short: "-i",
				required: true,
			}),
			f("--output", "string", "Output PNG for an image, or MP4 for a video"),
			f(
				"--filter-intensity",
				"number",
				"Shared intensity for repeated --resource-id steps (default: 100)"
			),
			f("--duration", "string", "Render at most this many seconds of video"),
			f("--fps", "number", "Video output frame rate (default: source average)"),
			f(
				"--dry-run",
				"boolean",
				"Resolve every card and backend without rendering"
			),
			f(
				"--force",
				"boolean",
				"Replace an existing output after a successful render"
			),
		],
		examples: [
			"offcut filter-lab pipeline --filter-step 7524288987129810214:70 --filter-step 7392898023505792319:35 -i portrait.jpg --output layered.png --json",
			"offcut filter-lab pipeline --resource-id 7524288987129810214 --resource-id 7392898023505792319 --filter-intensity 60 -i clip.mp4 --output layered.mp4 --json",
		],
	},
	"filter-lab-compare": {
		name: "filter-lab-compare",
		description:
			"Rank Offcut filter presets by how closely they match one cached Jianying LUT",
		category: "filter-lab",
		flags: [
			f("--lut-id", "string", "Exact LUT ID from filter-lab list"),
			f(
				"--resource-id",
				"string",
				"Jianying resource ID when it has exactly one cached LUT"
			),
			f("--limit", "number", "How many closest presets to report"),
			f(
				"--sample",
				"string",
				"Score over the colours in this image/video instead of a uniform grid"
			),
		],
		examples: [
			"offcut filter-lab compare --lut-id 7429744855724641545/f4d46cb5bca43ef171199ea673d53b00/filter.cube.vf --json",
		],
	},
	"filter-lab-match": {
		name: "filter-lab-match",
		description:
			"Score every cached Jianying LUT against the Offcut library and report the widest gaps",
		category: "filter-lab",
		flags: [
			f("--worst", "number", "How many worst matches to report"),
			f(
				"--sample",
				"string",
				"Score over the colours in this image/video instead of a uniform grid"
			),
		],
		examples: ["offcut filter-lab match --worst 10 --json"],
	},
	"filter-lab-verify": {
		name: "filter-lab-verify",
		description:
			"Measure rendered parity from lossless PNGs, with optional mask-edge and video temporal checks",
		category: "filter-lab",
		flags: [
			f("--resource-id", "string", "Exact Jianying filter resource ID"),
			f("--filter-version", "string", "Exact cached filter version"),
			f(
				"--reference-kind",
				"string",
				"Evidence source: jianying-ui or native-oracle"
			),
			f("--reference-frame", "string", "Lossless PNG exported by Jianying"),
			f(
				"--candidate-frame",
				"string",
				"Same-size lossless PNG exported by Offcut"
			),
			f("--reference-mask", "string", "Optional Jianying grayscale mask PNG"),
			f("--candidate-mask", "string", "Optional Offcut grayscale mask PNG"),
			f("--reference-video", "string", "Optional Jianying comparison video"),
			f("--candidate-video", "string", "Optional Offcut comparison video"),
		],
		examples: [
			"offcut filter-lab verify --resource-id 7429744855724641545 --filter-version f4d46cb5bca43ef171199ea673d53b00 --reference-kind jianying-ui --reference-frame jianying.png --candidate-frame qcut.png --json",
		],
	},
	"filter-lab-verify-batch": {
		name: "filter-lab-verify-batch",
		description:
			"Verify every entry of a JSON manifest ({entries:[{resourceId, filterVersion, referenceFrame, candidateFrame, ...}]}) through the parity pipeline, accumulating per-run history",
		category: "filter-lab",
		flags: [
			f("--manifest", "string", "JSON manifest listing the comparison runs"),
		],
		examples: ["offcut filter-lab verify-batch --manifest runs.json --json"],
	},
	"filter-lab-coverage": {
		name: "filter-lab-coverage",
		description:
			"Join the verification store against the full card catalog into a stratified verified/close/unverified coverage report",
		category: "filter-lab",
		flags: [
			f(
				"--stratify",
				"string",
				"Comma-separated fields to stratify by (default: implementation)"
			),
			f(
				"--reference-kind",
				"string",
				"Only count all, jianying-ui, native-oracle, or unknown evidence"
			),
			f("--details", "boolean", "Include the per-card gap checklist"),
		],
		examples: [
			"offcut filter-lab coverage --json",
			"offcut filter-lab coverage --reference-kind jianying-ui --json",
			"offcut filter-lab coverage --reference-kind jianying-ui --details --json",
			"offcut filter-lab coverage --stratify implementation,requirements --json",
		],
	},
	"cli-install": {
		name: "cli-install",
		description:
			"Put the offcut command bundled with the installed Offcut app on PATH (~/.local/bin/qcut), so it always matches the app",
		category: "application",
		flags: [
			f("--yes", "boolean", "Replace an offcut file Offcut did not write", {
				short: "-y",
			}),
		],
		examples: ["offcut cli install", "offcut cli install --yes --json"],
	},
	"cli-status": {
		name: "cli-status",
		description:
			"Show which offcut command this is, where the launcher points, and whether the app's version matches",
		category: "application",
		flags: [],
		examples: ["offcut cli status --json"],
	},
	"instances-list": {
		name: "instances-list",
		description: "List running Offcut editor instances",
		category: "instances",
		flags: [],
		examples: ["offcut instances list --json"],
	},
	"instances-use": {
		name: "instances-use",
		description:
			"Select the Offcut editor instance used by future CLI commands",
		category: "instances",
		flags: [
			f("--host", "string", "Offcut API host"),
			f("--port", "string", "Offcut API port", { required: true }),
			f("--force", "boolean", "Remember an instance that is not running"),
		],
		examples: ["offcut instances use --port 8898 --json"],
	},
	// ── Generation ──
	"stamp-image": {
		name: "stamp-image",
		description: "Add logo and/or text overlay to an image",
		category: "generation",
		flags: [
			f("--input", "string", "Input image path", {
				short: "-i",
				required: true,
			}),
			f("--text", "string", "Text label (e.g. model name)", { short: "-t" }),
			f(
				"--image-url",
				"string",
				'Logo path (default: Offcut logo, "none" to skip)'
			),
			f(
				"--data",
				"string",
				"Position: top-left, top-right, bottom-left, bottom-right",
				{
					default: "bottom-right",
				}
			),
			f(
				"--duration",
				"string",
				"Logo scale factor relative to image height (default: 0.08)"
			),
		],
		examples: [
			"offcut-pipeline stamp-image -i photo.png -t 'Wan 2.7 Pro'",
			"offcut-pipeline stamp-image -i photo.png --image-url /path/to/logo.png -t 'Model X' --data top-right",
			"offcut-pipeline stamp-image -i photo.png --image-url none -t 'Text only'",
		],
	},

	// ── Analysis ──
	"analyze-shots": {
		name: "analyze-shots",
		description:
			"Detect shot boundaries offline with the Jianying smart shot detection model from Offcut's private runtime snapshot",
		category: "analysis",
		flags: [
			f("--input", "string", "Local source video (required unless --check)", {
				short: "-i",
			}),
			f("--fps", "number", "Sampling rate fed to the model (1–60)", {
				default: 24,
			}),
			f("--width", "number", "Sampled frame width (16–1920)", { default: 320 }),
			f("--height", "number", "Sampled frame height (16–1920)", {
				default: 180,
			}),
			f(
				"--engine",
				"string",
				"bridge (native), torch (PyTorch reproduction), both (compare), or onnx (opt-in portable local model)",
				{ default: "bridge" }
			),
			f("--output", "string", "Write the JSON report to this path"),
			f("--force", "boolean", "Replace an existing report"),
			f(
				"--check",
				"boolean",
				"Only report whether the private runtime, native bridge and torch engine are ready"
			),
		],
		examples: [
			"offcut analyze shots -i footage.mp4 --json",
			"offcut analyze shots -i footage.mp4 --fps 12 --output shots.json",
			"offcut analyze shots -i footage.mp4 --engine both --json",
			"offcut analyze shots -i footage.mp4 --engine onnx --json",
			"offcut analyze shots --engine onnx --check --json",
			"offcut analyze shots --check --json",
		],
	},
	"analyze-index": {
		name: "analyze-index",
		description:
			"Build a reusable multi-source scene, motion, focus, and quality index",
		category: "analysis",
		flags: [
			f("--dir", "string", "Directory containing source videos", {
				required: true,
			}),
			f("--fps", "number", "Local visual metric sampling rate", {
				default: 2,
			}),
			f("--scene-threshold", "number", "FFmpeg scene-change threshold", {
				default: 0.32,
			}),
			f("--candidate-duration", "number", "Preferred candidate length", {
				default: 6,
			}),
			f("--no-recursive", "boolean", "Do not scan nested directories", {
				default: false,
			}),
		],
		examples: [
			"offcut analyze index --dir ./downloads -o ./analysis",
			"offcut analyze index --dir ./downloads -o ./analysis --fps 2",
		],
	},
	"analyze-inspect": {
		name: "analyze-inspect",
		description:
			"Render a local timeline view with frames, ruler, waveform, words, and scene boundaries",
		category: "analysis",
		flags: [
			f("--index", "string", "Path to analysis index JSON", {
				required: true,
			}),
			f("--source", "string", "Indexed source ID, filename, or path", {
				required: true,
			}),
			f("--start", "number", "Source range start in seconds", {
				required: true,
			}),
			f("--end", "number", "Source range end in seconds", {
				required: true,
			}),
			f("--narration", "string", "Narration audio for the waveform"),
			f("--transcript", "string", "Word timestamp JSON or SRT"),
		],
		examples: [
			"offcut analyze inspect --index ./analysis/index.json --source yarra.mp4 --start 2 --end 9",
			"offcut analyze inspect --index ./analysis/index.json --source yarra.mp4 --start 2 --end 9 --narration narration.wav --transcript narration.json",
		],
	},
	"edit-plan": {
		name: "edit-plan",
		description:
			"Align narration beats to indexed ranges and write an EDL plus Offcut manifest",
		category: "editing",
		flags: [
			f("--index", "string", "Path to analysis index JSON", {
				required: true,
			}),
			f("--script", "string", "Narration text or script file", {
				required: true,
			}),
			f("--duration", "number", "Target timeline duration in seconds", {
				short: "-d",
				required: true,
			}),
			f(
				"--narration",
				"string",
				"Narration audio for word timing and manifest"
			),
			f("--transcript", "string", "Word timestamp JSON or SRT"),
			f("--language", "string", "Script language", { enum: ["zh", "en"] }),
			f("--transition-duration", "number", "Dissolve duration in seconds", {
				default: 0,
			}),
			f(
				"--no-timeline-views",
				"boolean",
				"Skip per-clip timeline view images",
				{ default: false }
			),
		],
		examples: [
			"offcut edit plan --index ./analysis/index.json --script narration.zh.txt --duration 43",
			"offcut edit plan --index ./analysis/index.json --script narration.en.txt --duration 45 --narration narration.en.wav --transcript narration.en.json",
		],
	},
	"edit-verify": {
		name: "edit-verify",
		description:
			"Check rendered cuts for flashes, visual jumps, motion reversals, audio spikes, and title risks",
		category: "editing",
		flags: [
			f("--edl", "string", "Path to EDL JSON", { required: true }),
			f("--video", "string", "Rendered video to verify", { required: true }),
			f("--cut-window", "number", "Seconds inspected around each cut", {
				default: 1.5,
			}),
		],
		examples: [
			"offcut edit verify --edl edl.json --video final.mp4 --cut-window 1.5",
		],
	},
	"video-lab-deflicker": {
		name: "video-lab-deflicker",
		description:
			"Reduce local video brightness flicker with FFmpeg; optionally use a verified Jianying cache",
		category: "editing",
		flags: [
			f("--input", "string", "Local source video", {
				short: "-i",
				required: true,
			}),
			f("--output", "string", "Output MP4 path"),
			f(
				"--backend",
				"string",
				"ffmpeg (default) or jianying (requires local runtime cache)",
				{ default: "ffmpeg" }
			),
			f(
				"--strength",
				"number",
				"Temporal smoothing from 1 to 100; FFmpeg uses a 3–31 frame window",
				{
					default: 70,
				}
			),
			f("--force", "boolean", "Replace an existing output"),
		],
		examples: [
			"offcut edit deflicker -i source.mp4 --strength 70 --output source-deflicker.mp4",
			"offcut edit deflicker -i source.mp4 --backend jianying --strength 70",
		],
	},

	"clean-audio": {
		name: "clean-audio",
		description: "Remove filler words, stutters, and silences from video/audio",
		category: "analysis",
		flags: [
			f("--input", "string", "Input video/audio file path", {
				short: "-i",
				required: true,
			}),
			f("--srt-file", "string", "SRT file with the words to clean", {
				short: "-s",
				required: true,
			}),
			f("--output", "string", "Output directory", { short: "-o" }),
			f("--remove-fillers", "boolean", "Remove filler words (default: true)", {
				default: true,
			}),
			f(
				"--remove-silences",
				"boolean",
				"Remove long silences (default: true)",
				{ default: true }
			),
			f("--no-remove-fillers", "boolean", "Keep filler words", {
				default: false,
			}),
			f("--no-remove-silences", "boolean", "Keep long silences", {
				default: false,
			}),
			f(
				"--silence-threshold",
				"number",
				"Silence duration threshold in seconds (default: 1.0)"
			),
			f(
				"--keep-padding",
				"number",
				"Seconds of padding to keep around cuts (default: 0.15)"
			),
			f("--dry-run", "boolean", "Analyze only, skip re-encoding", {
				default: false,
			}),
		],
		examples: [
			"offcut-pipeline clean-audio -i video.mp4",
			"offcut-pipeline clean-audio -i video.mp4 --remove-silences --silence-threshold 1.5",
			"offcut-pipeline clean-audio -i video.mp4 --dry-run",
			"offcut-pipeline clean-audio -i video.mp4 -s transcript.srt -o /tmp/clean",
		],
	},

	"portrait-filter": {
		name: "portrait-filter",
		description:
			"Apply Offcut portrait color presets and local skin smoothing to a video",
		category: "analysis",
		flags: [
			f("--input", "string", "Input video file path", { short: "-i" }),
			f("--output", "string", "Filtered MP4 output path"),
			f("--output-dir", "string", "Output directory", { short: "-o" }),
			f("--preset", "string", "Portrait preset ID", {
				default: "soft-skin",
			}),
			f("--filter-intensity", "number", "Filter intensity from 0 to 100"),
			f("--beauty", "number", "Skin smoothing amount from 0 to 100", {
				default: 25,
			}),
			f("--list-presets", "boolean", "List available portrait presets", {
				default: false,
			}),
			f("--force", "boolean", "Replace an existing output", {
				default: false,
			}),
		],
		examples: [
			"offcut edit portrait-filter --list-presets --json",
			"offcut edit portrait-filter -i talking-head.mp4 --preset soft-skin --beauty 25 --output filtered.mp4",
		],
	},

	// ── Standalone screen recording (Phase 1 of dual-mode CLI recording) ──
	record: {
		name: "record",
		description: "Record the screen standalone (spawns a headless Offcut)",
		category: "recording",
		flags: [
			f(
				"--source",
				"string",
				"Capture source ID (from editor:screen-recording:sources)"
			),
			f(
				"--record-duration",
				"number",
				"Auto-stop after N seconds (omit to wait for Ctrl-C)"
			),
			f("--output", "string", "Output file name", { short: "-o" }),
			f("--cursor-sway", "number", "Cursor wobble intensity (0-2)"),
			f("--cursor-loop", "boolean", "Smooth loop return for cursor path"),
			f("--zoom-blur", "number", "Motion blur during zoom (0-1)"),
			f("--mic", "boolean", "Capture microphone audio"),
			f("--system-audio", "boolean", "Capture system audio", { default: true }),
			f("--recording-quality", "string", "Recording output quality", {
				default: "native",
				enum: ["native", "1080p", "1440p", "2k", "2160p", "4k"],
			}),
			f(
				"--no-auto-launch",
				"boolean",
				"Fail if no headless recorder can be spawned"
			),
		],
		examples: [
			"offcut record --record-duration 10 -o demo.mp4",
			"offcut record --source screen:0:0 --cursor-sway 1.0 -o polished.mp4",
			"offcut record -o long.mp4  # press Ctrl-C to stop",
		],
	},

	// ── Headless daemon management (Phase 2 of dual-mode CLI recording) ──
	"record-daemon": {
		name: "record-daemon",
		description: "Manage the headless recorder daemon",
		category: "recording",
		flags: [
			f("--status", "boolean", "Show daemon pid and port (default)"),
			f("--stop", "boolean", "Send SIGTERM to the running daemon"),
			f("--start", "boolean", "Spawn a new daemon in the background"),
		],
		examples: [
			"offcut record-daemon",
			"offcut record-daemon --stop",
			"offcut record-daemon --start",
		],
	},

	// ── Diagnostics ──
	"system-doctor": {
		name: "system-doctor",
		description:
			"Report environment health (bun/ffmpeg) as JSON. Used by the Daytona/E2B spawn probe.",
		category: "diagnostics",
		flags: [],
		examples: [
			"offcut system doctor --json --skip-health",
			"offcut system doctor",
		],
	},

	// ── Project Setup ──
	"init-project": {
		name: "init-project",
		description: "Initialize project directory structure",
		category: "project",
		flags: [f("--directory", "string", "Project directory", { default: "." })],
		examples: ["offcut-pipeline init-project --directory ./my-project"],
	},
	"organize-project": {
		name: "organize-project",
		description: "Organize media files into categories",
		category: "project",
		flags: [
			f("--directory", "string", "Project directory", { default: "." }),
			f("--dry-run", "boolean", "Preview without moving files", {
				default: false,
			}),
			f("--recursive", "boolean", "Recurse into subdirectories", {
				default: false,
			}),
		],
		examples: ["offcut-pipeline organize-project --directory . --dry-run"],
	},
	"structure-info": {
		name: "structure-info",
		description: "Show project structure and file counts",
		category: "project",
		flags: [
			f("--directory", "string", "Project directory", { default: "." }),
			f("--include-output", "boolean", "Include output directory", {
				default: false,
			}),
		],
		examples: ["offcut-pipeline structure-info --json"],
	},

	// ── Subtitle ──
	"subtitle-style": {
		name: "subtitle-style",
		description: "Apply style to subtitles and output ASS file",
		category: "subtitle",
		flags: [
			f("--input", "string", "Input subtitle file (SRT/VTT/ASS)", {
				short: "-i",
				required: true,
			}),
			f("--preset", "string", "Style preset name", {
				enum: ["default", "cinematic", "bold", "minimal", "karaoke", "news"],
			}),
			f(
				"--style",
				"string",
				'JSON style overrides (e.g. \'{"fontSize":64,"fontColor":"#ffff00"}\')'
			),
			f("--output", "string", "Output ASS file path", { short: "-o" }),
		],
		examples: [
			"offcut-pipeline subtitle-style -i subs.srt --preset bold",
			"offcut-pipeline subtitle-style -i subs.srt --style '{\"fontSize\":64}' -o styled.ass",
			"offcut-pipeline subtitle-style -i subs.srt --preset cinematic --style '{\"fontSize\":72}' --json",
		],
	},
	"subtitle-export": {
		name: "subtitle-export",
		description: "Burn styled subtitles into video (video + SRT/VTT/ASS → MP4)",
		category: "subtitle",
		flags: [
			f("--input", "string", "Input video file path", {
				short: "-i",
				required: true,
			}),
			f(
				"--srt-file",
				"string",
				"Subtitle file (auto-detects .srt/.vtt/.ass next to video if omitted)",
				{ short: "-s" }
			),
			f("--preset", "string", "Style preset name", {
				enum: ["default", "cinematic", "bold", "minimal", "karaoke", "news"],
			}),
			f("--style", "string", "JSON style overrides (e.g. '{\"fontSize\":64}')"),
			f("--resolution", "string", "Override video resolution (e.g. 1920x1080)"),
			f("--output", "string", "Output video file path"),
		],
		examples: [
			"offcut-pipeline subtitle-export -i video.mp4 --srt-file subs.srt --preset bold",
			"offcut-pipeline subtitle-export -i video.mp4 --preset cinematic --json",
			'offcut-pipeline subtitle-export -i video.mp4 -s subs.srt --style \'{"fontColor":"#ffff00"}\'',
		],
	},
	"sticker-overlay": {
		name: "sticker-overlay",
		description:
			"Render timed stickers and optional sound effects from a JSON plan",
		category: "editing",
		flags: [
			f("--input", "string", "Input video file path", {
				short: "-i",
				required: true,
			}),
			f("--plan", "string", "Sticker overlay plan JSON path", {
				required: true,
			}),
			f("--output", "string", "Output MP4 path"),
			f(
				"--save-intermediates",
				"boolean",
				"Keep downloaded and rasterized sticker assets"
			),
			f("--force", "boolean", "Replace an existing output"),
		],
		examples: [
			"offcut edit sticker-overlay -i video.mp4 --plan stickers.json --output video-stickers.mp4",
		],
	},
};

// ─── Merged Registry ─────────────────────────────────────────────────

/** Complete registry of all CLI commands. */
export const COMMANDS_REGISTRY: Record<string, CommandDef> = {
	...CORE_COMMANDS,
	...EFFECT_LAB_COMMANDS,
	...STICKER_LAB_COMMANDS,
	...TEXT_LAB_COMMANDS,
	...EDITOR_COMMANDS,
};

// Populate editor category commands list from EDITOR_COMMANDS keys
const editorCategory = CATEGORIES.find((c) => c.name === "editor");
if (editorCategory) {
	editorCategory.commands = Object.keys(EDITOR_COMMANDS);
}

// ─── Lookup Helpers ──────────────────────────────────────────────────

/** Get a command definition by name, or undefined if not found. */
export function getCommand(name: string): CommandDef | undefined {
	return COMMANDS_REGISTRY[name];
}

/** Get a specific flag definition from a command. */
export function getCommandFlag(
	commandName: string,
	flagName: string
): FlagDef | undefined {
	const cmd = COMMANDS_REGISTRY[commandName];
	if (!cmd) return undefined;

	// Support short flags (e.g. "-m") and bare names (e.g. "model")
	const isShort = flagName.startsWith("-") && !flagName.startsWith("--");
	const normalized = flagName.startsWith("--")
		? flagName
		: isShort
			? flagName
			: `--${flagName}`;

	if (isShort) {
		return (
			cmd.flags.find((fl) => fl.short === normalized) ??
			GLOBAL_FLAGS.find((fl) => fl.short === normalized)
		);
	}
	return (
		cmd.flags.find((fl) => fl.name === normalized) ??
		GLOBAL_FLAGS.find((fl) => fl.name === normalized)
	);
}
