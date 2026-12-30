/**
 * Command Alias & Deprecation System.
 *
 * Maps old flat command names to their new group-based equivalents.
 * Emits deprecation warnings to stderr when old names are used directly.
 *
 * @module electron/native-pipeline/cli/aliases
 */

/**
 * Maps old flat command names to their suggested group-based form.
 * Only includes commands that have a group equivalent.
 */
export const COMMAND_ALIASES: Record<string, string> = {
	"analyze-shots": "analyze shots",
	"stamp-image": "edit stamp",
	"subtitle-style": "edit subtitle",
	"subtitle-export": "edit subtitle-export",
	"clean-audio": "edit clean-audio",
	"portrait-filter": "edit portrait-filter",
	"sticker-overlay": "edit sticker-overlay",
	"init-project": "system project-init",
	"organize-project": "system project-organize",
	"structure-info": "system project-info",
};

/**
 * Emit a deprecation warning to stderr if the command was invoked
 * via an old flat name (not through the group router).
 *
 * @param commandName - The internal command name
 * @param wasGroupResolved - True if resolved via `edit stamp` style
 * @param quiet - Suppress warnings (--json or --quiet mode)
 */
export function warnIfDeprecated(
	commandName: string,
	wasGroupResolved: boolean,
	quiet = false
): void {
	if (wasGroupResolved || quiet) return;

	const suggestion = COMMAND_ALIASES[commandName];
	if (!suggestion) return;

	console.error(
		`\x1b[33m\u26A0 DEPRECATED:\x1b[0m "${commandName}" \u2192 use "qcut ${suggestion}" instead.`
	);
}
