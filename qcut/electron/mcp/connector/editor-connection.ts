/**
 * Talks to the editor that is running on this computer.
 *
 * The editor picks a random key at every launch and publishes it, with its
 * port, in a file only the current user can read. Reading that file on every
 * request means the connector keeps working after the editor restarts or
 * moves to another port, and nobody has to copy a key.
 */

import { request as httpRequest } from "node:http";
import {
	listClaudeInstancePorts,
	readClaudeInstanceInfo,
	type ClaudeInstanceInfo,
} from "../../claude/http/claude-api-token.js";

const DEFAULT_TIMEOUT_MS = 30_000;
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

export const EDITOR_NOT_RUNNING_MESSAGE =
	"Offcut, the video editor, is not running. Ask the user to open it, then try again.";
export const NO_PROJECT_OPEN_MESSAGE =
	"No project is open in the editor. Use list_projects and open_project, or create_project.";

/** A failure the assistant can read and act on. */
export class EditorError extends Error {
	readonly status?: number;

	constructor({ message, status }: { message: string; status?: number }) {
		super(message);
		this.name = "EditorError";
		this.status = status;
	}
}

export interface EditorRequest {
	method: "GET" | "POST" | "PATCH" | "DELETE";
	path: string;
	body?: unknown;
	timeoutMs?: number;
}

export interface EditorConnection {
	request: (request: EditorRequest) => Promise<unknown>;
	/** The id of the project that is open, or an EditorError saying there is none. */
	openProjectId: () => Promise<string>;
}

/** The editor started last, when several are open. */
export function findRunningEditor({
	stateDir,
}: {
	stateDir?: string;
} = {}): ClaudeInstanceInfo | null {
	const running = listClaudeInstancePorts({ stateDir })
		.map((port) => readClaudeInstanceInfo({ port, stateDir }))
		.filter((info): info is ClaudeInstanceInfo => info !== null)
		// The key must never leave this computer, whatever the file says.
		.filter((info) => LOOPBACK_HOSTS.has(info.host))
		.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
	return running[0] ?? null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readErrorMessage({
	body,
	status,
}: {
	body: unknown;
	status: number;
}): string {
	if (isRecord(body)) {
		if (typeof body.error === "string") return body.error;
		if (isRecord(body.error) && typeof body.error.message === "string") {
			return body.error.message;
		}
		if (typeof body.message === "string") return body.message;
	}
	return `The editor answered with status ${status}.`;
}

function send({
	editor,
	request,
	clientName,
}: {
	editor: ClaudeInstanceInfo;
	request: EditorRequest;
	clientName: string;
}): Promise<{ status: number; body: unknown }> {
	const payload =
		request.body === undefined ? undefined : JSON.stringify(request.body);
	return new Promise((resolve, reject) => {
		const outgoing = httpRequest(
			{
				host: editor.host,
				port: editor.port,
				path: request.path,
				method: request.method,
				timeout: request.timeoutMs ?? DEFAULT_TIMEOUT_MS,
				headers: {
					Authorization: `Bearer ${editor.token}`,
					"X-Assistant-Client": clientName,
					...(payload === undefined
						? {}
						: {
								"Content-Type": "application/json",
								"Content-Length": Buffer.byteLength(payload),
							}),
				},
			},
			(response) => {
				const chunks: Buffer[] = [];
				response.on("data", (chunk: Buffer) => chunks.push(chunk));
				response.on("error", reject);
				response.on("end", () => {
					const text = Buffer.concat(chunks).toString("utf8");
					let body: unknown = text;
					try {
						body = text ? JSON.parse(text) : null;
					} catch {
						// Plain text answers are passed on as they are.
					}
					resolve({ status: response.statusCode ?? 0, body });
				});
			}
		);
		outgoing.on("timeout", () =>
			outgoing.destroy(
				new EditorError({
					message: "The editor took too long to answer. It may be busy.",
				})
			)
		);
		outgoing.on("error", reject);
		if (payload !== undefined) outgoing.write(payload);
		outgoing.end();
	});
}

function readOpenProjectId({ state }: { state: unknown }): string | null {
	const inner = isRecord(state) && isRecord(state.state) ? state.state : state;
	if (!isRecord(inner) || !isRecord(inner.project)) return null;
	const { activeProject } = inner.project;
	return isRecord(activeProject) && typeof activeProject.id === "string"
		? activeProject.id
		: null;
}

export function createEditorConnection({
	getClientName = () => "assistant",
	stateDir,
}: {
	getClientName?: () => string;
	stateDir?: string;
} = {}): EditorConnection {
	const request = async (editorRequest: EditorRequest): Promise<unknown> => {
		const editor = findRunningEditor({ stateDir });
		if (!editor) throw new EditorError({ message: EDITOR_NOT_RUNNING_MESSAGE });

		let answer: { status: number; body: unknown };
		try {
			answer = await send({
				editor,
				request: editorRequest,
				clientName: getClientName()
					.replace(/[^\w .-]/g, "")
					.slice(0, 60),
			});
		} catch (error) {
			if (error instanceof EditorError) throw error;
			const code = (error as NodeJS.ErrnoException).code;
			throw new EditorError({
				message:
					code === "ECONNREFUSED" || code === "ECONNRESET"
						? EDITOR_NOT_RUNNING_MESSAGE
						: `Could not reach the editor: ${error instanceof Error ? error.message : String(error)}`,
			});
		}

		const { status, body } = answer;
		if (
			status < 200 ||
			status >= 300 ||
			(isRecord(body) && body.success === false)
		) {
			throw new EditorError({
				message: readErrorMessage({ body, status }),
				status,
			});
		}
		return isRecord(body) && "data" in body ? body.data : body;
	};

	return {
		request,
		openProjectId: async () => {
			const state = await request({
				method: "GET",
				path: "/api/claude/state?include=project",
			});
			const projectId = readOpenProjectId({ state });
			if (!projectId) {
				throw new EditorError({ message: NO_PROJECT_OPEN_MESSAGE });
			}
			return projectId;
		},
	};
}
