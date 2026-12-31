/**
 * What an assistant can do in the editor.
 *
 * Every tool works on the project that is open, so an assistant never has to
 * carry project ids around. There is no tool that deletes a project or a media
 * file: the worst an assistant can do to a timeline can be undone.
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";
import { z } from "zod";
import { EditorError, type EditorConnection } from "./editor-connection.js";

const MAX_IMPORT_FILES = 50;
const MAX_DELETE_ELEMENTS = 100;
const IMPORT_TIMEOUT_MS = 120_000;
const OPEN_PROJECT_TIMEOUT_MS = 40_000;

export interface ToolText {
	type: "text";
	text: string;
}

export interface ToolImage {
	type: "image";
	data: string;
	mimeType: string;
}

export interface ToolResult {
	[key: string]: unknown;
	content: (ToolText | ToolImage)[];
	isError?: boolean;
}

export interface ConnectorTool {
	name: string;
	title: string;
	description: string;
	inputSchema: z.ZodRawShape;
	/** Shown by assistants that ask before a tool changes something. */
	readOnly: boolean;
	destructive?: boolean;
	run: (input: Record<string, unknown>) => Promise<ToolResult>;
}

function asText({ value }: { value: unknown }): ToolResult {
	return {
		content: [
			{
				type: "text",
				text: typeof value === "string" ? value : JSON.stringify(value),
			},
		],
	};
}

function defineTool<Shape extends z.ZodRawShape>({
	run,
	inputSchema,
	...rest
}: Omit<ConnectorTool, "run" | "inputSchema"> & {
	inputSchema: Shape;
	run: (input: z.infer<z.ZodObject<Shape>>) => Promise<ToolResult>;
}): ConnectorTool {
	const parser = z.object(inputSchema);
	return {
		...rest,
		inputSchema,
		run: async (input) => {
			try {
				return await run(parser.parse(input) as z.infer<z.ZodObject<Shape>>);
			} catch (error) {
				return {
					...asText({
						value: error instanceof Error ? error.message : String(error),
					}),
					isError: true,
				};
			}
		},
	};
}

function requireAbsolutePath({ filePath }: { filePath: string }): string {
	if (!path.isAbsolute(filePath)) {
		throw new EditorError({
			message: `Give the full path of the file, not "${filePath}".`,
		});
	}
	return path.normalize(filePath);
}

const startTime = z
	.union([z.number().min(0), z.literal("end")])
	.describe('Where it starts, in seconds, or "end" for after the last clip');

const textStyle = {
	fontSize: z.number().positive().optional(),
	fontFamily: z.string().optional(),
	color: z.string().optional().describe("CSS colour, for example #ffffff"),
	backgroundColor: z.string().optional(),
	fontWeight: z.enum(["normal", "bold"]).optional(),
	fontStyle: z.enum(["normal", "italic"]).optional(),
	textAlign: z.enum(["left", "center", "right"]).optional(),
	x: z.number().optional().describe("Distance from the centre of the picture"),
	y: z.number().optional().describe("Distance from the centre of the picture"),
	strokeColor: z.string().optional(),
	strokeWidth: z.number().min(0).optional(),
};

export function createConnectorTools({
	editor,
}: {
	editor: EditorConnection;
}): ConnectorTool[] {
	const timelinePath = async ({ rest = "" }: { rest?: string } = {}) =>
		`/api/claude/timeline/${encodeURIComponent(await editor.openProjectId())}${rest}`;
	const elementPath = ({
		elementId,
		action = "",
	}: {
		elementId: string;
		action?: string;
	}) =>
		timelinePath({
			rest: `/elements/${encodeURIComponent(elementId)}${action}`,
		});

	return [
		defineTool({
			name: "list_projects",
			title: "List projects",
			description: "List the projects saved in the editor.",
			inputSchema: {},
			readOnly: true,
			run: async () =>
				asText({
					value: await editor.request({
						method: "GET",
						path: "/api/claude/navigator/projects",
					}),
				}),
		}),
		defineTool({
			name: "open_project",
			title: "Open a project",
			description: "Open a project in the editor, by its id.",
			inputSchema: { projectId: z.string().min(1) },
			readOnly: false,
			run: async ({ projectId }) =>
				asText({
					value: await editor.request({
						method: "POST",
						path: "/api/claude/navigator/open",
						body: { projectId },
						timeoutMs: OPEN_PROJECT_TIMEOUT_MS,
					}),
				}),
		}),
		defineTool({
			name: "create_project",
			title: "Create a project",
			description:
				"Create a new, empty project. Open it with open_project before editing.",
			inputSchema: { name: z.string().min(1) },
			readOnly: false,
			run: async ({ name }) =>
				asText({
					value: await editor.request({
						method: "POST",
						path: "/api/claude/project/create",
						body: { name },
					}),
				}),
		}),
		defineTool({
			name: "get_timeline",
			title: "Read the timeline",
			description:
				"Read the open project: tracks, clips, text, their ids and times in seconds. Call this before editing and after changes.",
			inputSchema: {},
			readOnly: true,
			run: async () =>
				asText({
					value: await editor.request({
						method: "GET",
						path: await timelinePath({ rest: "?format=json" }),
					}),
				}),
		}),
		defineTool({
			name: "list_media",
			title: "List media",
			description:
				"List the video, audio and image files in the open project, with their ids and lengths.",
			inputSchema: {},
			readOnly: true,
			run: async () =>
				asText({
					value: await editor.request({
						method: "GET",
						path: `/api/claude/media/${encodeURIComponent(await editor.openProjectId())}`,
					}),
				}),
		}),
		defineTool({
			name: "import_media",
			title: "Import files",
			description:
				"Add files from this computer to the open project. This does not put them on the timeline; use add_clip for that.",
			inputSchema: {
				filePaths: z
					.array(z.string().min(1))
					.min(1)
					.max(MAX_IMPORT_FILES)
					.describe("Full paths of the files"),
			},
			readOnly: false,
			run: async ({ filePaths }) => {
				const sources = filePaths.map((filePath) =>
					requireAbsolutePath({ filePath })
				);
				const mediaPath = `/api/claude/media/${encodeURIComponent(await editor.openProjectId())}/import`;
				const results: { filePath: string; media?: unknown; error?: string }[] =
					[];
				// One at a time: the editor copies each file into the project.
				for (const filePath of sources) {
					try {
						const media = await editor.request({
							method: "POST",
							path: mediaPath,
							body: { source: filePath },
							timeoutMs: IMPORT_TIMEOUT_MS,
						});
						results.push(
							media
								? { filePath, media }
								: { filePath, error: "The editor could not import this file." }
						);
					} catch (error) {
						results.push({
							filePath,
							error: error instanceof Error ? error.message : String(error),
						});
					}
				}
				return {
					...asText({ value: results }),
					isError: results.every((result) => result.error !== undefined),
				};
			},
		}),
		defineTool({
			name: "add_clip",
			title: "Add a clip",
			description:
				"Put a video, audio or image file of the project on the timeline.",
			inputSchema: {
				mediaId: z.string().min(1).describe("Id from list_media"),
				startTime,
				duration: z
					.number()
					.positive()
					.optional()
					.describe("Seconds; video and audio use their full length if empty"),
				trimStart: z
					.number()
					.min(0)
					.optional()
					.describe("Seconds cut off the beginning of the file"),
				trimEnd: z
					.number()
					.min(0)
					.optional()
					.describe("Seconds cut off the end of the file"),
				trackId: z.string().optional(),
			},
			readOnly: false,
			run: async (clip) =>
				asText({
					value: await editor.request({
						method: "POST",
						path: await timelinePath({ rest: "/elements" }),
						body: { type: "media", ...clip },
						timeoutMs: IMPORT_TIMEOUT_MS,
					}),
				}),
		}),
		defineTool({
			name: "add_text",
			title: "Add text",
			description: "Put a title or other text on the timeline.",
			inputSchema: {
				content: z.string().min(1),
				startTime,
				duration: z.number().positive().default(5).describe("Seconds"),
				trackId: z.string().optional(),
				...textStyle,
			},
			readOnly: false,
			run: async (text) =>
				asText({
					value: await editor.request({
						method: "POST",
						path: await timelinePath({ rest: "/elements" }),
						body: { type: "text", ...text },
					}),
				}),
		}),
		defineTool({
			name: "edit_element",
			title: "Change a clip or text",
			description:
				"Change one element. Any element: startTime, trimStart, trimEnd, duration. Video and images: x, y, scaleX, scaleY, rotation, opacity, playbackRate (speed), reverse, crop, flipHorizontal, flipVertical, blendMode, audio. Text: content, fontSize, fontFamily, color, backgroundColor, fontWeight, textAlign, x, y, opacity.",
			inputSchema: {
				elementId: z.string().min(1).describe("Id from get_timeline"),
				changes: z
					.record(z.string(), z.unknown())
					.describe("Only the fields to change"),
			},
			readOnly: false,
			run: async ({ elementId, changes }) =>
				asText({
					value: await editor.request({
						method: "PATCH",
						path: await elementPath({ elementId }),
						body: { changes },
					}),
				}),
		}),
		defineTool({
			name: "move_element",
			title: "Move a clip or text",
			description: "Move an element to another time, another track, or both.",
			inputSchema: {
				elementId: z.string().min(1),
				newStartTime: z.number().min(0).optional().describe("Seconds"),
				toTrackId: z.string().optional(),
			},
			readOnly: false,
			run: async ({ elementId, ...target }) =>
				asText({
					value: await editor.request({
						method: "POST",
						path: await elementPath({ elementId, action: "/move" }),
						body: target,
					}),
				}),
		}),
		defineTool({
			name: "split_element",
			title: "Cut a clip",
			description:
				"Cut an element in two at a time on the timeline, or keep only the part before or after it.",
			inputSchema: {
				elementId: z.string().min(1),
				splitTime: z.number().min(0).describe("Seconds on the timeline"),
				keep: z.enum(["both", "left", "right"]).default("both"),
			},
			readOnly: false,
			run: async ({ elementId, splitTime, keep }) =>
				asText({
					value: await editor.request({
						method: "POST",
						path: await elementPath({ elementId, action: "/split" }),
						body: {
							splitTime,
							mode: { both: "split", left: "keepLeft", right: "keepRight" }[
								keep
							],
						},
					}),
				}),
		}),
		defineTool({
			name: "delete_elements",
			title: "Delete from the timeline",
			description:
				"Remove elements from the timeline. The media files stay in the project, and undo brings the elements back.",
			inputSchema: {
				elementIds: z.array(z.string().min(1)).min(1).max(MAX_DELETE_ELEMENTS),
			},
			readOnly: false,
			destructive: true,
			run: async ({ elementIds }) => {
				const deleted: unknown[] = [];
				for (const elementId of elementIds) {
					deleted.push(
						await editor.request({
							method: "DELETE",
							path: await elementPath({ elementId }),
						})
					);
				}
				return asText({ value: deleted });
			},
		}),
		defineTool({
			name: "undo",
			title: "Undo",
			description: "Undo the last change in the editor.",
			inputSchema: {},
			readOnly: false,
			run: async () =>
				asText({
					value: await editor.request({
						method: "POST",
						path: "/api/claude/undo",
					}),
				}),
		}),
		defineTool({
			name: "redo",
			title: "Redo",
			description: "Redo the change that was undone last.",
			inputSchema: {},
			readOnly: false,
			run: async () =>
				asText({
					value: await editor.request({
						method: "POST",
						path: "/api/claude/redo",
					}),
				}),
		}),
		defineTool({
			name: "playback",
			title: "Play or jump",
			description: "Play, pause, or jump to a time in the preview.",
			inputSchema: {
				action: z.enum(["play", "pause", "seek"]),
				time: z.number().min(0).optional().describe("Seconds, for seek"),
			},
			readOnly: false,
			run: async ({ action, time }) => {
				if (action === "seek" && time === undefined) {
					throw new EditorError({ message: "Give the time to jump to." });
				}
				return asText({
					value: await editor.request({
						method: "POST",
						path: await timelinePath({ rest: "/playback" }),
						body: { action, time },
					}),
				});
			},
		}),
		defineTool({
			name: "look_at_editor",
			title: "Look at the editor",
			description:
				"Take a picture of the editor window, to check how the video looks at the current time.",
			inputSchema: {},
			readOnly: true,
			run: async () => {
				const shot = (await editor.request({
					method: "POST",
					path: "/api/claude/screenshot/capture",
					body: {},
				})) as { filePath?: string; path?: string } | null;
				const filePath = shot?.filePath ?? shot?.path;
				if (!filePath) {
					throw new EditorError({ message: "The editor took no picture." });
				}
				const data = await fs.readFile(filePath);
				return {
					content: [
						{
							type: "image",
							data: data.toString("base64"),
							mimeType: "image/png",
						},
					],
				};
			},
		}),
		defineTool({
			name: "export_video",
			title: "Export the video",
			description:
				"Start exporting the open project to a video file. Answers with a job id; follow it with export_status.",
			inputSchema: {
				outputPath: z
					.string()
					.optional()
					.describe("Full path of the new file; the editor picks one if empty"),
				width: z.number().int().positive().optional(),
				height: z.number().int().positive().optional(),
				fps: z.number().positive().optional(),
			},
			readOnly: false,
			run: async ({ outputPath, ...settings }) => {
				const target =
					outputPath === undefined
						? undefined
						: requireAbsolutePath({ filePath: outputPath });
				if (target !== undefined && (await fileExists({ filePath: target }))) {
					throw new EditorError({
						message: `${target} already exists. Choose another name so nothing is overwritten.`,
					});
				}
				return asText({
					value: await editor.request({
						method: "POST",
						path: `/api/claude/export/${encodeURIComponent(await editor.openProjectId())}/start`,
						body: {
							...(target === undefined ? {} : { outputPath: target }),
							...(Object.values(settings).some((value) => value !== undefined)
								? { settings }
								: {}),
						},
						timeoutMs: IMPORT_TIMEOUT_MS,
					}),
				});
			},
		}),
		defineTool({
			name: "export_status",
			title: "Check an export",
			description: "See how far an export is and where the file was saved.",
			inputSchema: { jobId: z.string().min(1) },
			readOnly: true,
			run: async ({ jobId }) =>
				asText({
					value: await editor.request({
						method: "GET",
						path: `/api/claude/export/${encodeURIComponent(await editor.openProjectId())}/jobs/${encodeURIComponent(jobId)}`,
					}),
				}),
		}),
	];
}

async function fileExists({
	filePath,
}: {
	filePath: string;
}): Promise<boolean> {
	try {
		await fs.access(filePath);
		return true;
	} catch {
		return false;
	}
}
