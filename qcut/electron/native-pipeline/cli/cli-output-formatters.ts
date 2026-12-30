/**
 * CLI Output Formatters
 *
 * Command-specific TTY output formatting for non-JSON mode.
 * Extracted from cli.ts to keep it under 800 lines.
 *
 * @module electron/native-pipeline/cli-output-formatters
 */

import { stringifyJsonForReading } from "../../claude/utils/oversized-json.js";
import type { CLIResult } from "./cli-runner/types.js";

/**
 * Format and print command-specific output for TTY mode.
 * Called after a successful command when not in --json mode.
 */
export function formatCommandOutput(command: string, result: CLIResult): void {
	if (!result.data) return;

	if (
		[
			"effect-lab-list-independent",
			"effect-lab-list",
			"effect-lab-search",
		].includes(command)
	) {
		const { effects, matching } = result.data as {
			effects: Array<{
				name: string;
				effectId: string;
				supported: boolean | null;
				adjustParameters: { key: string }[];
			}>;
			matching: number;
		};
		console.log(`Effects (${effects.length}/${matching})`);
		for (const effect of effects) {
			const controls = effect.adjustParameters.map(({ key }) => key).join(", ");
			console.log(
				[
					`  ${effect.effectId}`,
					effect.name,
					effect.supported === false ? "[unavailable]" : "",
					effect.supported === null ? "[unchecked]" : "",
					controls,
				]
					.filter(Boolean)
					.join("  ")
			);
		}
		return;
	}
	if (command === "transition-list") {
		const { backend, transitions } = result.data as {
			backend: string;
			transitions: Array<{ id: string; localizedName: string }>;
		};
		console.log(`${backend} (${transitions.length})`);
		for (const preset of transitions)
			console.log(`  ${preset.id}  ${preset.localizedName}`);
		return;
	}
	if (command === "transition-doctor") {
		const data = result.data as {
			state: string;
			message?: string;
			backend?: string;
			presetId?: string;
			verifiedFrames?: number;
		};
		console.log(
			data.backend === "independent"
				? `independent / ${data.presetId}  ${data.state} (${data.verifiedFrames} frames verified)`
				: (data.message ?? data.state)
		);
		return;
	}

	if (command === "analyze-shots") {
		const data = result.data as {
			available?: boolean;
			comparison?: {
				agreement: number;
				bridge_elapsed_ms: number;
				bridge_only_frames: number[];
				matched_count: number;
				max_frame_delta: number;
				torch_elapsed_ms: number;
				torch_only_frames: number[];
			};
			cut_points?: number[];
			duration_seconds?: number;
			engine?: string;
			fps?: number;
			frame_count?: number;
			message?: string;
			shots?: unknown[];
			torch?: { cut_points: number[]; shots: unknown[] };
			torch_available?: boolean;
			torch_message?: string | null;
		};
		if (!data.cut_points) {
			console.log(
				`\n${data.available ? "Ready" : "Unavailable"}: ${data.message ?? ""}`
			);
			if (data.torch_message) {
				console.log(
					`Torch engine ${data.torch_available ? "ready" : "unavailable"}: ${data.torch_message}`
				);
			}
			return;
		}
		const label =
			data.engine === "both"
				? " [bridge]"
				: data.engine
					? ` [${data.engine}]`
					: "";
		console.log(
			`\nShots${label}: ${data.shots?.length ?? 0} (${data.frame_count} frames at ${data.fps} fps, ${data.duration_seconds}s)`
		);
		console.log(
			`Cut points (s): ${data.cut_points.length ? data.cut_points.join(", ") : "none"}`
		);
		if (data.torch && data.comparison) {
			const c = data.comparison;
			console.log(`Shots [torch]: ${data.torch.shots.length}`);
			console.log(
				`Cut points [torch] (s): ${data.torch.cut_points.length ? data.torch.cut_points.join(", ") : "none"}`
			);
			console.log(
				`Agreement: ${Math.round(c.agreement * 100)}% (${c.matched_count} matched, bridge-only ${c.bridge_only_frames.length}, torch-only ${c.torch_only_frames.length}, max delta ${c.max_frame_delta} frame${c.max_frame_delta === 1 ? "" : "s"}; bridge ${c.bridge_elapsed_ms} ms vs torch ${c.torch_elapsed_ms} ms)`
			);
		}
		return;
	}

	if (command === "init-project") {
		const data = result.data as {
			projectDir: string;
			created: string[];
			message: string;
		};
		console.log(`\n${data.message}`);
		if (data.created.length > 0) {
			console.log(`  Project: ${data.projectDir}`);
			for (const dir of data.created) {
				console.log(`  + ${dir}`);
			}
		}
		return;
	}

	if (command === "organize-project") {
		const data = result.data as {
			moved: number;
			message: string;
			files?: { from: string; to: string; category: string }[];
		};
		console.log(`\n${data.message}`);
		if (data.files && data.files.length > 0) {
			for (const f of data.files) {
				console.log(`  ${f.from} → ${f.category}/`);
			}
		}
		return;
	}

	if (command === "structure-info") {
		const data = result.data as {
			projectDir: string;
			directories: { path: string; fileCount: number; exists: boolean }[];
			totalFiles: number;
		};
		console.log(`\nProject: ${data.projectDir}`);
		console.log(`Total files: ${data.totalFiles}\n`);
		for (const dir of data.directories) {
			const status = dir.exists
				? `${String(dir.fileCount).padStart(4)} files`
				: "  (missing)";
			console.log(`  ${dir.path.padEnd(25)} ${status}`);
		}
		return;
	}

	if (command === "compose-schema") {
		const data = result.data as {
			fields: Array<{
				path: string;
				type: string;
				required?: boolean;
				default?: unknown;
				description: string;
			}>;
			example: unknown;
		};
		console.log("\nCompose manifest fields (schemaVersion 1):\n");
		for (const field of data.fields) {
			const presence = field.required
				? "required"
				: field.default === undefined
					? "optional"
					: `default ${JSON.stringify(field.default)}`;
			console.log(`  ${field.path}  (${field.type}; ${presence})`);
			console.log(`      ${field.description}`);
		}
		console.log("\nExample:\n");
		console.log(JSON.stringify(data.example, null, 2));
		return;
	}

	// Editor commands: print data as formatted JSON or raw markdown
	if (command.startsWith("editor:")) {
		if (
			command === "editor:project:summary" &&
			typeof (result.data as { markdown?: string }).markdown === "string"
		) {
			console.log((result.data as { markdown: string }).markdown);
		} else {
			// One line when the indented text would be too long for a string.
			console.log(
				stringifyJsonForReading({
					value: result.data,
					what: "This command's result",
				}).text
			);
			// Array payloads keep their shape, so the view rides alongside them.
			if (result.view) {
				console.log(JSON.stringify({ view: result.view }, null, 2));
			}
		}
		return;
	}
}
