/**
 * Uses a packaged Offcut the way a person would: start it, make a project,
 * import, cut, add text, record a voice-over and export. Works on Windows,
 * macOS and Linux.
 *
 *   node scripts/smoke-packaged-app.cjs <path to the Offcut program>
 *
 * SMOKE_REAL_MIC=1 records from the real microphone instead of a test tone.
 */
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { _electron } = require("@playwright/test");

const APP = path.resolve(process.argv[2] ?? "");
if (!process.argv[2] || !fs.existsSync(APP)) {
	console.error(`Offcut program not found: ${process.argv[2] ?? "(none)"}`);
	process.exit(2);
}
const REAL_MIC = process.env.SMOKE_REAL_MIC === "1";
const RESOURCES =
	process.platform === "darwin"
		? path.resolve(path.dirname(APP), "../Resources")
		: path.join(path.dirname(APP), "resources");
const EXE = process.platform === "win32" ? ".exe" : "";
const HAN = /[\u3400-\u9fff]/;
const ANSI = /\u001b\[[0-9;]*m/g;
const work = fs.mkdtempSync(path.join(os.tmpdir(), "offcut-smoke-"));
const shots = path.resolve(process.env.SMOKE_OUTPUT ?? path.join(work, "out"));
fs.mkdirSync(shots, { recursive: true });

const results = [];
function check({ name, ok, detail = "" }) {
	const line = `${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`;
	results.push({ ok, line });
	console.log(line);
}

function bundledTool(name) {
	const file = path.join(
		RESOURCES,
		"ffmpeg",
		`${process.platform}-${process.arch}`,
		name + EXE
	);
	if (!fs.existsSync(file)) throw new Error(`Missing in the app: ${file}`);
	return file;
}

function run(tool, args) {
	const result = spawnSync(tool, args, { encoding: "utf8", windowsHide: true });
	if (result.status !== 0) {
		throw new Error(
			`${path.basename(tool)} failed: ${result.stderr?.slice(-600)}`
		);
	}
	return result.stdout;
}

function probe(file) {
	return JSON.parse(
		run(bundledTool("ffprobe"), [
			"-v",
			"error",
			"-show_entries",
			"format=duration:stream=codec_type,width,height",
			"-of",
			"json",
			file,
		])
	);
}

/** Talks to the running app through the connector that Claude and Codex use. */
function connect({ env }) {
	const child = spawn(
		APP,
		[path.join(RESOURCES, "assistant-connector", "server.cjs")],
		{
			env: { ...env, ELECTRON_RUN_AS_NODE: "1" },
			stdio: ["pipe", "pipe", "inherit"],
			windowsHide: true,
		}
	);
	const waiting = new Map();
	let buffer = "";
	let lastId = 0;
	child.stdout.on("data", (chunk) => {
		buffer += chunk;
		for (let end = buffer.indexOf("\n"); end >= 0; end = buffer.indexOf("\n")) {
			const message = JSON.parse(buffer.slice(0, end));
			buffer = buffer.slice(end + 1);
			waiting.get(message.id)?.(message);
			waiting.delete(message.id);
		}
	});
	const send = (message) =>
		child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
	const request = (method, params) =>
		new Promise((resolve, reject) => {
			lastId += 1;
			const id = lastId;
			const timer = setTimeout(
				() => reject(new Error(`${method} got no answer in 60 s`)),
				60_000
			);
			waiting.set(id, (message) => {
				clearTimeout(timer);
				resolve(message);
			});
			send({ id, method, params });
		});
	return {
		async start() {
			const hello = await request("initialize", {
				protocolVersion: "2025-06-18",
				capabilities: {},
				clientInfo: { name: "offcut-smoke", version: "1" },
			});
			send({ method: "notifications/initialized" });
			return hello.result.serverInfo;
		},
		async call(name, args = {}) {
			const answer = await request("tools/call", { name, arguments: args });
			const text = (answer.result?.content ?? [])
				.filter((part) => part.type === "text")
				.map((part) => part.text)
				.join("\n");
			if (!answer.result || answer.result.isError) {
				throw new Error(`${name}: ${text || JSON.stringify(answer.error)}`);
			}
			try {
				return JSON.parse(text);
			} catch {
				return text;
			}
		},
		stop: () => child.kill(),
	};
}

/** First value stored under `key`, however deep it is. */
function find(value, key) {
	if (!value || typeof value !== "object") return;
	if (value[key] !== undefined) return value[key];
	for (const child of Object.values(value)) {
		const found = find(child, key);
		if (found !== undefined) return found;
	}
}

const clipsOf = (timeline) =>
	(timeline.tracks ?? find(timeline, "tracks") ?? []).flatMap(
		(track) => track.elements ?? []
	);

/** Chinese text a person can see, or a screen reader would read out. */
const visibleChinese = (window) =>
	window.evaluate(() => {
		const han = /[\u3400-\u9fff]/;
		const found = new Set();
		for (const element of document.querySelectorAll("body *")) {
			if (/^(SCRIPT|STYLE)$/.test(element.tagName)) continue;
			for (const node of element.childNodes) {
				if (node.nodeType === 3 && han.test(node.data)) found.add(node.data);
			}
			for (const name of ["aria-label", "title", "placeholder", "alt"]) {
				const value = element.getAttribute(name);
				if (value && han.test(value)) found.add(value);
			}
		}
		return [...found];
	});

/** GitHub shows notes to everyone, but its logs only to people signed in. */
function note({ kind, title, text }) {
	if (!process.env.GITHUB_ACTIONS) {
		console.log(`${title}: ${text}`);
		return;
	}
	const plain = text.replace(ANSI, "").slice(0, 3500);
	const body = plain.replace(/%/g, "%25").replace(/\r?\n/g, "%0A");
	console.log(`::${kind} title=${title}::${body}`);
}

async function launch({ env }) {
	const began = Date.now();
	const app = await _electron.launch({
		executablePath: APP,
		args: [
			`--user-data-dir=${path.join(work, "profile")}`,
			"--lang=en-US",
			"--use-fake-ui-for-media-stream",
			"--disable-renderer-backgrounding",
			"--disable-backgrounding-occluded-windows",
			...(REAL_MIC ? [] : ["--use-fake-device-for-media-stream"]),
			...(process.env.SMOKE_ARGS?.split(" ").filter(Boolean) ?? []),
		],
		env,
		timeout: 120_000,
	});
	await app.firstWindow({ timeout: 120_000 });
	return { app, seconds: Math.round((Date.now() - began) / 100) / 10 };
}

/**
 * Starts the app, with one more try. Playwright's own handshake with Electron
 * hangs now and then on GitHub's machines; an app that does not open fails
 * twice. The note keeps the first failure visible either way.
 */
async function start({ env, what }) {
	try {
		return await launch({ env });
	} catch (error) {
		note({ kind: "warning", title: `${what} failed`, text: error.message });
		return await launch({ env });
	}
}

/** People close the app and open it again, so that has to work every time. */
async function reopen({ env, times }) {
	const took = [];
	for (let i = 0; i < times; i += 1) {
		const { app, seconds } = await start({ env, what: `Reopening ${i + 1}` });
		took.push(seconds);
		const window = await app.firstWindow();
		await window.waitForLoadState("domcontentloaded");
		await app.close();
	}
	return took;
}

async function main() {
	const env = {
		...process.env,
		XDG_STATE_HOME: path.join(work, "state"),
		QCUT_E2E_OFFSCREEN: "1",
		NODE_ENV: "production",
	};
	delete env.ELECTRON_RUN_AS_NODE;

	const clip = path.join(work, "test clip.mp4");
	run(bundledTool("ffmpeg"), [
		..."-v error -y -f lavfi -i testsrc2=size=640x360:rate=30:duration=6".split(
			" "
		),
		..."-f lavfi -i sine=frequency=440:duration=6 -pix_fmt yuv420p -shortest".split(
			" "
		),
		clip,
	]);

	const { app, seconds: startSeconds } = await start({
		env,
		what: "First start",
	});
	const log = [];
	app.process().stdout.on("data", (chunk) => log.push(String(chunk)));
	app.process().stderr.on("data", (chunk) => log.push(String(chunk)));
	const errors = [];
	const connector = connect({ env });
	let window;
	let projectFolder;
	try {
		window = await app.firstWindow({ timeout: 120_000 });
		window.on("pageerror", (error) =>
			errors.push(String(error.stack ?? error))
		);
		await window.waitForLoadState("domcontentloaded");
		await window.waitForTimeout(4000);
		check({
			name: "app starts",
			ok: true,
			detail: `${await window.title()}, ${startSeconds} s`,
		});
		check({
			name: "nothing asks for an account",
			ok: !/\b(sign in|log in|sign up)\b/i.test(
				await window.locator("body").innerText()
			),
		});

		const server = await connector.start();
		check({ name: "connector answers", ok: server.name.length > 0 });
		const created = await connector.call("create_project", { name: "Smoke" });
		const projectId = find(created, "projectId") ?? find(created, "id");
		await connector.call("open_project", { projectId });
		await window.waitForTimeout(4000);
		check({ name: "project opens", ok: Boolean(projectId) });

		await connector.call("import_media", { filePaths: [clip] });
		const media = await connector.call("list_media");
		projectFolder = path.dirname(path.dirname(find(media, "path") ?? ""));
		await connector.call("add_clip", {
			mediaId: find(media, "id"),
			startTime: 0,
		});
		const before = clipsOf(await connector.call("get_timeline"));
		await connector.call("split_element", {
			elementId: before[0].id,
			splitTime: 3,
		});
		const after = clipsOf(await connector.call("get_timeline"));
		check({
			name: "import and cut",
			ok: after.length > before.length,
			detail: `${before.length} -> ${after.length} clips`,
		});
		await connector.call("add_text", {
			content: "Smoke test",
			startTime: 0,
			duration: 3,
			fontSize: 60,
			color: "#ffffff",
		});
		await window.screenshot({ path: path.join(shots, "editor.png") });

		const voice = window.getByTestId("voiceover-button");
		const clipCount = clipsOf(await connector.call("get_timeline")).length;
		await voice.click();
		await window
			.getByRole("dialog")
			.getByRole("button", { name: /record/i })
			.click();
		// Three seconds of countdown, then about three of sound.
		await window.waitForTimeout(6500);
		await voice.click();
		let recorded;
		for (let i = 0; i < 20 && !recorded; i += 1) {
			await window.waitForTimeout(1000);
			const clips = clipsOf(await connector.call("get_timeline"));
			if (clips.length > clipCount) recorded = true;
		}
		check({ name: "voice-over becomes a clip", ok: Boolean(recorded) });

		const output = path.join(shots, `export-${Date.now()}.mp4`);
		const job = await connector.call("export_video", {
			outputPath: output,
			width: 1280,
			height: 720,
			fps: 30,
		});
		let status;
		for (let i = 0; i < 90; i += 1) {
			await window.waitForTimeout(2000);
			status = await connector.call("export_status", {
				jobId: find(job, "jobId"),
			});
			if (/complete|fail|error|cancel/i.test(find(status, "status"))) break;
		}
		const video = fs.existsSync(output) ? probe(output) : null;
		check({
			name: "export makes a playable video",
			ok:
				Number(video?.format.duration) > 5 &&
				video.streams.some((stream) => stream.width === 1280) &&
				video.streams.some((stream) => stream.codec_type === "audio"),
			detail: video
				? `${Number(video.format.duration).toFixed(1)} s`
				: JSON.stringify(status),
		});

		if (recorded) {
			const saved = await connector.call("list_media");
			const voiceFile = (
				Array.isArray(saved) ? saved : find(saved, "media")
			).find((item) => item.type === "audio")?.path;
			const level = voiceFile
				? spawnSync(
						bundledTool("ffmpeg"),
						["-i", voiceFile, "-af", "volumedetect", "-f", "null", "-"],
						{ encoding: "utf8", windowsHide: true }
					).stderr.match(/max_volume: (-?[\d.]+) dB/)?.[1]
				: undefined;
			check({
				name: "voice-over has sound",
				ok: Number(level) > -80,
				detail: `peak ${level ?? "unknown"} dB`,
			});
			// A real recording is of a real person: do not leave it behind.
			if (REAL_MIC && voiceFile) fs.rmSync(voiceFile, { force: true });
		}

		const chinese = (await visibleChinese(window)).filter((t) => HAN.test(t));
		check({
			name: "the editor is in English",
			ok: chinese.length === 0,
			detail: chinese.slice(0, 5).join(" | "),
		});
		check({
			name: "no errors in the window",
			ok: errors.length === 0,
			detail: errors.slice(0, 3).join(" | ").slice(0, 900),
		});
	} catch (error) {
		check({
			name: "run finishes",
			ok: false,
			detail: String(error.stack ?? error),
		});
		await window
			?.screenshot({ path: path.join(shots, "failure.png") })
			.catch(() => {});
	} finally {
		connector.stop();
		await app.close().catch(() => {});
		fs.writeFileSync(path.join(shots, "app.log"), log.join(""));
		if (
			projectFolder &&
			path.basename(path.dirname(projectFolder)) === "Projects"
		) {
			// A sync program such as OneDrive can hold the folder for a moment.
			fs.rmSync(projectFolder, {
				recursive: true,
				force: true,
				maxRetries: 10,
				retryDelay: 500,
			});
		}
	}
	try {
		const took = await reopen({ env, times: 5 });
		check({
			name: "opens again after closing",
			ok: true,
			detail: `5 times, ${Math.min(...took)} to ${Math.max(...took)} s`,
		});
	} catch (error) {
		check({
			name: "opens again after closing",
			ok: false,
			detail: error.message,
		});
	}
	const failed = results.filter((result) => !result.ok);
	console.log(`${results.length - failed.length} of ${results.length} passed`);
	if (failed.length > 0) console.log(log.join("").slice(-3000));
	note({
		kind: failed.length > 0 ? "error" : "notice",
		title: `App test on ${process.platform}`,
		text: results.map((result) => result.line).join("\n"),
	});
	process.exit(failed.length > 0 ? 1 : 0);
}

main().catch((error) => {
	console.error(error);
	note({
		kind: "error",
		title: `App test on ${process.platform} did not finish`,
		text: String(error.stack ?? error),
	});
	process.exit(1);
});
