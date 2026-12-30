/**
 * Builds the connector for desktop assistants into dist/assistant-connector:
 *
 *   server.cjs             the connector as one file, no node_modules needed
 *   offcut.mcpb      the same file packed as a Claude Desktop extension
 *
 * The archive is stored without compression on purpose: some versions of
 * Claude Desktop hang on a compressed file larger than 16 KB.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { crc32 } from "node:zlib";
import { build } from "esbuild";

const ROOT = path.resolve(__dirname, "..");
const OUTPUT = path.join(ROOT, "dist", "assistant-connector");
// 1 January 1980, the earliest date a zip can hold: the same input always
// gives the same file.
const ZIP_DATE = 0x0021;
const UTF8_NAMES = 0x0800;

export interface ArchiveEntry {
	name: string;
	data: Buffer;
}

export function createStoredZip({
	entries,
}: {
	entries: ArchiveEntry[];
}): Buffer {
	const files: Buffer[] = [];
	const directory: Buffer[] = [];
	let offset = 0;
	for (const { name, data } of entries) {
		const nameBytes = Buffer.from(name, "utf8");
		const common = Buffer.alloc(26);
		common.writeUInt16LE(20, 0);
		common.writeUInt16LE(UTF8_NAMES, 2);
		common.writeUInt16LE(0, 4);
		common.writeUInt16LE(0, 6);
		common.writeUInt16LE(ZIP_DATE, 8);
		common.writeUInt32LE(crc32(data), 10);
		common.writeUInt32LE(data.length, 14);
		common.writeUInt32LE(data.length, 18);
		common.writeUInt16LE(nameBytes.length, 22);
		common.writeUInt16LE(0, 24);

		files.push(Buffer.from([0x50, 0x4b, 0x03, 0x04]), common, nameBytes, data);

		const rest = Buffer.alloc(14);
		rest.writeUInt32LE(offset, 10);
		directory.push(
			Buffer.from([0x50, 0x4b, 0x01, 0x02, 20, 0]),
			common,
			rest,
			nameBytes
		);
		offset += 30 + nameBytes.length + data.length;
	}
	const directoryBytes = Buffer.concat(directory);
	const end = Buffer.alloc(22);
	end.writeUInt32LE(0x06054b50, 0);
	end.writeUInt16LE(entries.length, 8);
	end.writeUInt16LE(entries.length, 10);
	end.writeUInt32LE(directoryBytes.length, 12);
	end.writeUInt32LE(offset, 16);
	return Buffer.concat([...files, directoryBytes, end]);
}

export function createManifest({
	version,
	tools,
}: {
	version: string;
	tools: { name: string; description: string }[];
}) {
	return {
		manifest_version: "0.3",
		name: "offcut",
		display_name: "Offcut",
		version,
		description:
			"Edit the project that is open in Offcut on this computer.",
		author: { name: "Offcut contributors" },
		icon: "icon.png",
		server: {
			type: "node",
			entry_point: "server/index.js",
			mcp_config: {
				command: "node",
				// biome-ignore lint/suspicious/noTemplateCurlyInString: filled in by Claude Desktop.
				args: ["${__dirname}/server/index.js"],
				env: {},
			},
		},
		tools,
		compatibility: { platforms: ["win32", "darwin"] },
		license: "MIT",
	};
}

async function main(): Promise<void> {
	fs.mkdirSync(OUTPUT, { recursive: true });
	const serverFile = path.join(OUTPUT, "server.cjs");
	await build({
		entryPoints: [path.join(ROOT, "electron", "mcp", "connector", "server.ts")],
		outfile: serverFile,
		bundle: true,
		platform: "node",
		format: "cjs",
		target: "node20",
		minify: true,
		legalComments: "eof",
	});

	const { createConnectorTools } = await import(
		"../electron/mcp/connector/tools"
	);
	const { createEditorConnection } = await import(
		"../electron/mcp/connector/editor-connection"
	);
	const { version } = JSON.parse(
		fs.readFileSync(path.join(ROOT, "package.json"), "utf8")
	) as { version: string };
	const manifest = createManifest({
		version,
		tools: createConnectorTools({ editor: createEditorConnection() }).map(
			({ name, description }) => ({ name, description })
		),
	});
	const extensionFile = path.join(OUTPUT, "offcut.mcpb");
	fs.writeFileSync(
		extensionFile,
		createStoredZip({
			entries: [
				{
					name: "manifest.json",
					data: Buffer.from(JSON.stringify(manifest, null, 2)),
				},
				{ name: "server/index.js", data: fs.readFileSync(serverFile) },
				{
					name: "icon.png",
					data: fs.readFileSync(path.join(ROOT, "build", "icon.png")),
				},
			],
		})
	);
	console.log(
		`Connector: ${fs.statSync(serverFile).size} bytes, extension: ${fs.statSync(extensionFile).size} bytes`
	);
}

if (require.main === module) {
	main().catch((error: unknown) => {
		console.error(error);
		process.exit(1);
	});
}
