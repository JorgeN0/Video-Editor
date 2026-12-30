/**
 * CLI Project Command Handlers: project setup and structure info.
 *
 * @module electron/native-pipeline/cli-handlers-project
 */

import type { CLIRunOptions, CLIResult } from "./cli-runner/types.js";
import {
	initProject,
	organizeProject,
	getStructureInfo,
} from "../editor/project-commands.js";

export function handleInitProject(options: CLIRunOptions): CLIResult {
	const directory = options.directory || options.outputDir || ".";
	try {
		const result = initProject(directory, options.dryRun);
		return {
			success: true,
			data: {
				projectDir: result.projectDir,
				created: result.created,
				skipped: result.skipped,
				message: result.created.length
					? `Created ${result.created.length} directories`
					: "Project structure already exists",
			},
		};
	} catch (err) {
		return {
			success: false,
			error: `Init project failed: ${err instanceof Error ? err.message : String(err)}`,
		};
	}
}

export function handleOrganizeProject(options: CLIRunOptions): CLIResult {
	const directory = options.directory || options.outputDir || ".";
	const result = organizeProject(directory, {
		sourceDir: options.source,
		dryRun: options.dryRun,
		recursive: options.recursive,
		includeOutput: options.includeOutput,
	});
	if (result.errors.length > 0) {
		return {
			success: false,
			error: result.errors.join("; "),
			data: { moved: result.moved.length, skipped: result.skipped.length },
		};
	}
	return {
		success: true,
		data: {
			moved: result.moved.length,
			skipped: result.skipped.length,
			files: result.moved,
			message: `Organized ${result.moved.length} files`,
		},
	};
}

export function handleStructureInfo(options: CLIRunOptions): CLIResult {
	const directory = options.directory || options.outputDir || ".";
	try {
		const info = getStructureInfo(directory);
		return {
			success: true,
			data: {
				projectDir: info.projectDir,
				exists: info.exists,
				directories: info.directories,
				totalFiles: info.totalFiles,
			},
		};
	} catch (err) {
		return {
			success: false,
			error: `Structure info failed: ${err instanceof Error ? err.message : String(err)}`,
		};
	}
}
