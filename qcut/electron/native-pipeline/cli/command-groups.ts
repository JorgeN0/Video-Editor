/**
 * Command Group Router — hierarchical `<group> <action>` dispatch.
 *
 * Maps resource-first groups (e.g. `edit stamp`) to internal
 * command names (e.g. `stamp-image`). The resolver runs before
 * flat command lookup, falling through if no group matches.
 *
 * @module electron/native-pipeline/cli/command-groups
 */

export interface CommandGroup {
	/** Short group name used on CLI (e.g. "edit") */
	name: string;
	/** Human-readable label for help output */
	label: string;
	/** One-line description for help output */
	description: string;
	/** Maps action name → internal command name */
	actions: Record<string, string>;
}

export const COMMAND_GROUPS: CommandGroup[] = [
	{
		name: "editor",
		label: "Offcut Editor",
		description:
			"Control the open editor, timeline, tracks, pointer, and export",
		actions: {},
	},
	{
		name: "draft",
		label: "Jianying Draft Interop",
		description:
			"Inspect, import, and verify Jianying Professional draft round trips",
		actions: {
			inspect: "editor:jianying-import:inspect",
			plan: "editor:jianying-import:plan",
			import: "editor:jianying-import:import",
			commit: "editor:jianying-import:commit",
			export: "editor:interop:jianying-export",
			"verify-roundtrip": "editor:jianying-import:verify-roundtrip",
		},
	},
	{
		name: "cli",
		label: "Command Line Tool",
		description:
			"Install the app's bundled offcut command and check which one runs",
		actions: {
			install: "cli-install",
			status: "cli-status",
		},
	},
	{
		name: "instances",
		label: "Offcut Instances",
		description: "Discover running Offcut apps and select the CLI target",
		actions: {
			list: "instances-list",
			use: "instances-use",
		},
	},
	{
		name: "analyze",
		label: "Analysis",
		description: "Index, inspect, and split media into shots",
		actions: {
			index: "analyze-index",
			inspect: "analyze-inspect",
			shots: "analyze-shots",
		},
	},
	{
		name: "edit",
		label: "Editing & Production",
		description: "Edit planning, subtitles, audio cleanup, and compositing",
		actions: {
			plan: "edit-plan",
			verify: "edit-verify",
			stamp: "stamp-image",
			subtitle: "subtitle-style",
			"subtitle-export": "subtitle-export",
			"clean-audio": "clean-audio",
			"portrait-filter": "portrait-filter",
			beautify: "portrait-filter",
			deflicker: "video-lab-deflicker",
			"sticker-overlay": "sticker-overlay",
		},
	},
	{
		name: "compose",
		label: "Timeline Composition",
		description: "Validate, render, and package multi-resource edits",
		actions: {
			snapshot: "compose-snapshot",
			plan: "compose-plan",
			validate: "compose-validate",
			apply: "compose-apply",
			render: "compose-render",
			project: "compose-project",
			schema: "compose-schema",
		},
	},
	{
		name: "transition",
		label: "Local Transitions",
		description:
			"Inspect and render local Jianying or independent research transitions",
		actions: {
			list: "transition-list",
			doctor: "transition-doctor",
			render: "transition-render",
		},
	},
	{
		name: "filter-lab",
		label: "Filter Lab",
		description: "Browse, render, and verify locally cached Jianying filters",
		actions: {
			list: "filter-lab-list",
			catalog: "filter-lab-catalog",
			render: "filter-lab-render",
			"render-independent": "filter-lab-render-independent",
			"catalog-independent": "filter-lab-catalog-independent",
			apply: "filter-lab-render",
			pipeline: "filter-lab-pipeline",
			compare: "filter-lab-compare",
			match: "filter-lab-match",
			verify: "filter-lab-verify",
			"verify-batch": "filter-lab-verify-batch",
			coverage: "filter-lab-coverage",
		},
	},
	{
		name: "text-lab",
		label: "Text Lab",
		description:
			"Manage private fonts and browse or render cached flower text and animations",
		actions: {
			fonts: "text-lab-fonts",
			list: "text-lab-list",
			animations: "text-lab-animations",
			render: "text-lab-render",
		},
	},
	{
		name: "sticker-lab",
		label: "Sticker Lab",
		description: "Browse private local sticker reference batches",
		actions: {
			root: "sticker-lab-root",
			"set-root": "sticker-lab-set-root",
			"reset-root": "sticker-lab-reset-root",
			catalogs: "sticker-lab-catalogs",
			categories: "sticker-lab-categories",
			items: "sticker-lab-items",
			search: "sticker-lab-search",
		},
	},
	{
		name: "effect-lab",
		label: "Effect Lab",
		description: "Search and render Offcut's locally cached video effects",
		actions: {
			list: "effect-lab-list",
			"list-independent": "effect-lab-list-independent",
			search: "effect-lab-search",
			doctor: "effect-lab-doctor",
			render: "effect-lab-render",
			"render-independent": "effect-lab-render-independent",
		},
	},
	{
		name: "system",
		label: "System & Configuration",
		description: "Project setup and diagnostics",
		actions: {
			doctor: "system-doctor",
			"project-init": "init-project",
			"project-organize": "organize-project",
			"project-info": "structure-info",
		},
	},
];

/** Set of group names for fast lookup. */
const GROUP_NAMES = new Set(COMMAND_GROUPS.map((g) => g.name));

/**
 * Resolve a group+action pair to an internal command name.
 *
 * @returns The internal command name and remaining args, or null
 *          if argv doesn't match any group pattern.
 *
 * @example
 *   resolveCommandGroup(["edit", "stamp", "--input", "a.png"])
 *   // → { command: "stamp-image", remainingArgs: ["--input", "a.png"] }
 */
export function resolveCommandGroup(argv: string[]): {
	command: string;
	remainingArgs: string[];
} | null {
	if (argv.length < 1) return null;

	const [groupName, actionName, ...rest] = argv;

	// If first arg isn't a known group, bail early
	if (!GROUP_NAMES.has(groupName)) return null;

	const group = COMMAND_GROUPS.find((g) => g.name === groupName);
	if (!group) return null;

	// "offcut edit --help" — no action, show group help (handled by caller)
	if (!actionName || actionName.startsWith("-")) return null;

	// Editor commands are naturally three-level (`editor track create`) while
	// their internal registry keys remain colon-delimited (`editor:track:create`).
	if (groupName === "editor") {
		const nestedAction = rest[0];
		if (nestedAction && !nestedAction.startsWith("-")) {
			return {
				command: `editor:${actionName}:${nestedAction}`,
				remainingArgs: rest.slice(1),
			};
		}
		return { command: `editor:${actionName}`, remainingArgs: rest };
	}

	const command = group.actions[actionName];
	if (!command) return null;

	return { command, remainingArgs: rest };
}

/**
 * Check if a string is a known command group name.
 * Used by the CLI entry point to show group-level help.
 */
export function isCommandGroup(name: string): boolean {
	return GROUP_NAMES.has(name);
}

/**
 * Get a command group by name.
 */
export function getCommandGroup(name: string): CommandGroup | undefined {
	return COMMAND_GROUPS.find((g) => g.name === name);
}
