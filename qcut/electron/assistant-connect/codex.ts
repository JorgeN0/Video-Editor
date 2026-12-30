/**
 * Adds the connector to the ChatGPT desktop app and Codex, which share one
 * settings file (config.toml).
 *
 * The file is edited as text, so the user's own comments and order survive.
 * The connector sits between two marker lines and only that part is ever
 * replaced.
 */

import * as path from "node:path";
import {
	thisComputer,
	type Computer,
	type ConnectorCommand,
} from "./claude-desktop.js";
import { readTextFile, replaceTextFile } from "./safe-file.js";

const BLOCK_START = "# >>> Offcut connector (added by Offcut)";
const BLOCK_END = "# <<< Offcut connector";
const STARTUP_TIMEOUT_SECONDS = 20;
const TOOL_TIMEOUT_SECONDS = 180;

export class ManualChangeNeeded extends Error {}

export function codexSettingsFile({
	computer = thisComputer(),
}: {
	computer?: Computer;
} = {}): string {
	const folder =
		computer.env.CODEX_HOME?.trim() || path.join(computer.home, ".codex");
	return path.join(folder, "config.toml");
}

/**
 * A TOML string. Windows paths go in single quotes, where a backslash is just
 * a backslash: in double quotes, `\d` or `\U` makes the whole file unreadable
 * and the app hangs at startup.
 */
export function tomlString({ value }: { value: string }): string {
	// biome-ignore lint/suspicious/noControlCharactersInRegex: TOML literals cannot hold them.
	if (!/['\u0000-\u0008\u000a-\u001f\u007f]/.test(value)) return `'${value}'`;
	return JSON.stringify(value).replace(/\u007f/g, "\\u007F");
}

function connectorBlock({
	name,
	connector,
	newline,
}: {
	name: string;
	connector: ConnectorCommand;
	newline: string;
}): string {
	const env = Object.entries(connector.env)
		.map(([key, value]) => `${key} = ${tomlString({ value })}`)
		.join(", ");
	return [
		BLOCK_START,
		`[mcp_servers.${name}]`,
		`command = ${tomlString({ value: connector.command })}`,
		`args = [${connector.args.map((value) => tomlString({ value })).join(", ")}]`,
		`env = { ${env} }`,
		`startup_timeout_sec = ${STARTUP_TIMEOUT_SECONDS}`,
		`tool_timeout_sec = ${TOOL_TIMEOUT_SECONDS}`,
		BLOCK_END,
	].join(newline);
}

function escapeForRegExp({ text }: { text: string }): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function addConnectorToCodexSettings({
	settings,
	name,
	connector,
}: {
	settings: string | null;
	name: string;
	connector: ConnectorCommand;
}): string {
	if (!/^[A-Za-z0-9_-]+$/.test(name)) {
		throw new Error(`"${name}" cannot be used as a connector name.`);
	}
	const text = settings ?? "";
	const newline = text.includes("\r\n") ? "\r\n" : "\n";
	const block = connectorBlock({ name, connector, newline });

	const start = text.indexOf(BLOCK_START);
	const end = text.indexOf(BLOCK_END, start);
	if (start !== -1 && end !== -1) {
		return text.slice(0, start) + block + text.slice(end + BLOCK_END.length);
	}

	const ownTable = new RegExp(
		`^[ \\t]*\\[[ \\t]*mcp_servers[ \\t]*\\.[ \\t]*["']?${escapeForRegExp({ text: name })}["']?[ \\t]*[\\].]`,
		"m"
	);
	// Both would make the file invalid if a second definition were added.
	if (ownTable.test(text) || /^[ \t]*mcp_servers[ \t]*[.=]/m.test(text)) {
		throw new ManualChangeNeeded(
			"The settings already define connectors in a way that cannot be changed safely."
		);
	}

	const body = text.replace(/\s+$/, "");
	return `${body ? `${body}${newline}${newline}` : ""}${block}${newline}`;
}

/** The apps read this file only when they start. */
export async function connectThroughCodexSettings({
	name,
	connector,
	computer = thisComputer(),
}: {
	name: string;
	connector: ConnectorCommand;
	computer?: Computer;
}): Promise<{ files: string[] }> {
	const filePath = codexSettingsFile({ computer });
	const before = await readTextFile({ filePath });
	const after = addConnectorToCodexSettings({
		settings: before,
		name,
		connector,
	});
	await replaceTextFile({ filePath, before, after });
	return { files: [filePath] };
}
