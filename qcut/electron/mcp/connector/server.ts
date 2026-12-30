/**
 * The connector that lets a desktop assistant edit in this editor.
 *
 * The assistant's app starts this program and talks to it over standard input
 * and output, so nothing but protocol messages may be written to stdout.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
	createEditorConnection,
	type EditorConnection,
} from "./editor-connection.js";
import { createConnectorTools, type ToolResult } from "./tools.js";

const CONNECTOR_NAME = "offcut";
const CONNECTOR_VERSION = "1.0.0";
const INSTRUCTIONS =
	"Controls Offcut, the video editor open on this computer. Read the timeline before editing, work in small steps, and use look_at_editor to check the result. Times are in seconds. If something goes wrong, use undo.";

export function createConnectorServer({
	editor,
}: {
	editor?: EditorConnection;
} = {}): McpServer {
	const server = new McpServer(
		{ name: CONNECTOR_NAME, version: CONNECTOR_VERSION },
		{ instructions: INSTRUCTIONS }
	);
	const connection =
		editor ??
		createEditorConnection({
			getClientName: () =>
				server.server.getClientVersion()?.name ?? "assistant",
		});

	// The tools check their own input types; spelling them out here as well
	// is more than the compiler can follow.
	const register = server.registerTool.bind(server) as unknown as (
		name: string,
		config: Record<string, unknown>,
		run: (input: Record<string, unknown>) => Promise<ToolResult>
	) => void;
	for (const tool of createConnectorTools({ editor: connection })) {
		register(
			tool.name,
			{
				title: tool.title,
				description: tool.description,
				inputSchema: tool.inputSchema,
				annotations: {
					readOnlyHint: tool.readOnly,
					destructiveHint: tool.destructive ?? false,
					openWorldHint: false,
				},
			},
			(input: Record<string, unknown>) => tool.run(input)
		);
	}

	// Lets the editor show "connected" as soon as the assistant starts. When
	// the editor is closed there is nobody to tell, and that is fine.
	server.server.oninitialized = () => {
		connection
			.request({ method: "GET", path: "/api/claude/health", timeoutMs: 3000 })
			.catch(() => {});
	};
	return server;
}

export async function startConnector(): Promise<void> {
	const server = createConnectorServer();
	await server.connect(new StdioServerTransport());
}

if (require.main === module) {
	startConnector().catch((error: unknown) => {
		console.error("[offcut connector]", error);
		process.exit(1);
	});
}
