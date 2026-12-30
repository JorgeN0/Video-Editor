/**
 * Gives the editor's own terminal the connector: a `claude` command started
 * there gets the editing tools without the user connecting anything.
 */

import * as fs from "node:fs";
import * as path from "node:path";

export const CONNECTOR_NAME = "offcut";

/** The editor's program file and the folder that holds its connector. */
export function connectorLocation({
	isPackaged,
	resourcesPath,
	appPath,
	execPath,
	appImage,
}: {
	isPackaged: boolean;
	resourcesPath: string;
	appPath: string;
	execPath: string;
	appImage?: string;
}): { program: string; connectorFolder: string } {
	return {
		// An AppImage unpacks to a new folder every time; its own file stays put.
		program: appImage ?? execPath,
		connectorFolder: isPackaged
			? path.join(resourcesPath, "assistant-connector")
			: path.join(appPath, "dist", "assistant-connector"),
	};
}

/** Returns the written file, or null when the connector is not there. */
export function writeTerminalConnectorConfig({
	folder,
	program,
	serverFile,
}: {
	folder: string;
	program: string;
	serverFile: string;
}): string | null {
	if (!fs.existsSync(serverFile)) return null;
	const file = path.join(folder, "assistant-connector.json");
	const server = {
		command: program,
		args: [serverFile],
		env: { ELECTRON_RUN_AS_NODE: "1" },
	};
	fs.writeFileSync(
		file,
		JSON.stringify({ mcpServers: { [CONNECTOR_NAME]: server } })
	);
	return file;
}

/**
 * The command with each quoted part cut down to its quote mark, so what is left
 * is what the shell itself acts on. Null when a quote is never closed.
 */
function unquotedText({ command }: { command: string }): string | null {
	let quote = "";
	let text = "";
	for (const char of command) {
		if (quote) {
			if (char === quote) quote = "";
			continue;
		}
		if (char === '"' || char === "'") quote = char;
		text += char;
	}
	return quote ? null : text;
}

/**
 * Only for `claude` alone, with flags or with a quoted prompt: a subcommand
 * such as `claude mcp list` does not take the connector. `--mcp-config` takes
 * every word after it that is not a flag as another file, so it has to go last,
 * and after a bare `--` it would be read as prompt text.
 */
export function addConnectorToClaudeCommand({
	command,
	configFile,
}: {
	command: string;
	configFile: string;
}): string {
	const text = unquotedText({ command });
	if (
		text === null ||
		!/^\s*claude(\.cmd|\.exe)?(\s+[-"']|\s*$)/.test(text) ||
		/[|&;<>\r\n]|\s--(\s|$)/.test(text) ||
		command.includes("--mcp-config")
	) {
		return command;
	}
	return `${command} --mcp-config "${configFile}"`;
}
