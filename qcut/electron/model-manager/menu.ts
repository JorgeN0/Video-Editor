import { existsSync } from "node:fs";
import path from "node:path";
import { app, BrowserWindow, dialog } from "electron";
import { type ModelFeature, includesModelPack } from "./paths.js";

type Pack = {
	feature: ModelFeature | "beauty-runtime";
	name: string;
};

type Request = {
	packs: Pack[];
	checkOnly: boolean;
	zh: boolean;
};

type Result = {
	ok: boolean;
	text: string;
};

function beautyEngineRoot() {
	if (app.isPackaged)
		return path.join(process.resourcesPath, "independent-beauty");
	const development = path.resolve(
		__dirname,
		"../../research/independent-beauty"
	);
	return existsSync(path.join(development, "source-manifest.json"))
		? development
		: path.resolve(__dirname, "../../../research/independent-beauty");
}

async function preparePack({
	feature,
	checkOnly,
	includeSkeleton,
}: {
	feature: Pack["feature"];
	checkOnly: boolean;
	includeSkeleton: boolean;
}) {
	const options = { checkOnly };
	if (feature === "beauty-runtime") {
		const { ensureBeautyRuntime } = await import("./beauty-runtime.js");
		return ensureBeautyRuntime({
			...options,
			engineRoot: beautyEngineRoot(),
			includeSkeleton,
		});
	}
	const { ensureFeature } = await import("./manager.js");
	return ensureFeature({ feature, ...options });
}

function refreshBeautyWindows() {
	for (const win of BrowserWindow.getAllWindows()) {
		if (win.isDestroyed()) continue;
		void win.webContents
			.executeJavaScript(
				"window.dispatchEvent(new CustomEvent('qcut:beauty-runtime-installed'))"
			)
			.catch(() => {});
	}
}

async function prepare({ packs, checkOnly, zh }: Request) {
	const verified = zh ? "Verified locally" : "Verified locally";
	const installed = zh ? "Installed and verified" : "Installed and verified";
	const unavailable = zh ? "Model unavailable" : "Model unavailable";
	// Prepare one pack at a time, even when an earlier download failed.
	return packs.reduce<Promise<Result[]>>(async (prior, { feature, name }) => {
		const rows = await prior;
		try {
			const { cached } = await preparePack({
				feature,
				checkOnly,
				includeSkeleton: packs.length === 1,
			});
			const status = cached || checkOnly ? verified : installed;
			rows.push({
				ok: true,
				text: packs.length === 1 ? status : `${name} — ${status}`,
			});
		} catch (error) {
			const reason =
				error instanceof Error && error.message ? error.message : unavailable;
			rows.push({
				ok: false,
				text: packs.length === 1 ? reason : `${name} — ${reason}`,
			});
		}
		return rows;
	}, Promise.resolve([]));
}

function report({
	packs,
	rows,
	checkOnly,
	zh,
}: Request & { rows: Result[] }): Electron.MessageBoxOptions {
	const verified = rows.filter((row) => row.ok).length;
	const failed = verified !== rows.length;
	const notes: string[] = [];
	if (failed) {
		notes.push(
			zh
				? "Use local files only. Point QCUT_MODEL_ARCHIVES to the folder containing the model packages."
				: "Models come only from files on this computer. Point QCUT_MODEL_ARCHIVES at a folder that has the model packs."
		);
	}
	if (packs.some(({ feature }) => feature === "beauty-runtime")) {
		if (
			process.env.QCUT_INDEPENDENT_BEAUTY_RUNTIME ||
			process.env.QCUT_INDEPENDENT_BEAUTY_PYTHON
		) {
			notes.push(
				zh
					? "Your current custom runtime or Python path still takes priority."
					: "Your custom runtime or Python path still takes precedence."
			);
		}
		if (failed) {
			notes.push(
				zh
					? "Standalone face retouch requires Python 3.12, uv, Bun, and a Mac with Metal support. First-time installation also needs the local Python dependency packages."
					: "Independent Beauty requires Python 3.12, uv, Bun and a Metal-capable Mac. First setup also needs Python packages that are already on this computer."
			);
		}
	}
	if (packs.some(({ feature }) => feature === "body-photo")) {
		notes.push(
			zh
				? "Photos and video share the skeleton model. Photos need the V3 runtime environment; video needs the standalone face retouch runtime and a video tracking policy. CoreML still needs separate setup."
				: "Photos and CPU video share skeleton models. Photos need the V3 body runtime. Video needs the independent beauty runtime and tracking policy. CoreML is configured separately."
		);
	}
	if (packs.some(({ feature }) => feature === "filter-v51")) {
		notes.push(
			zh
				? "v5.1 uses the standalone face retouch runtime and Core ML. Custom paths or an explicitly specified filter backend still take priority."
				: "v5.1 uses the independent beauty runtime and Core ML. Custom paths and explicit filter backends take precedence."
		);
	}
	if (packs.some(({ feature }) => feature === "filter-v50")) {
		notes.push(
			zh
				? "Filter v5.0 requires Python. Explicitly setting QCUT_FILTER_SKIN_BACKEND=jianying-local will still prefer JianYing."
				: "Filter v5.0 requires Python. QCUT_FILTER_SKIN_BACKEND=jianying-local still takes precedence when set."
		);
	}
	if (verified && !checkOnly) {
		notes.push(
			zh
				? "No need to restart Offcut. If a tool still reports a missing model, reopen that tool."
				: "No restart needed. Reopen the tool if it still reports a missing model."
		);
	}
	const summary = zh
		? `Verified ${verified} / ${rows.length} model packages`
		: `${verified} of ${rows.length} model packs verified`;
	return {
		type: failed ? "warning" : "info",
		title: zh ? "Local models" : "Local Models",
		message: rows.length === 1 ? packs[0].name : summary,
		detail: [rows.map((row) => row.text).join("\n"), ...notes].join("\n\n"),
	};
}

export function localModelsMenu(): Electron.MenuItemConstructorOptions {
	const zh = app.getLocale().startsWith("zh");
	const packs: Pack[] = [
		{
			feature: "shot-split",
			name: zh ? "Smart scene split" : "Shot Detection",
		},
		{
			feature: "body-photo",
			name: zh
				? "Photo and video body shaping"
				: "Photo and Video Body Shaping",
		},
		{
			feature: "filter-v50",
			name: zh ? "Filter skin area mask v5.0" : "Filter Skin Masks v5.0",
		},
	];
	if (process.platform === "darwin") {
		packs.push(
			{
				feature: "filter-v51",
				name: zh
					? "Filter skin area mask v5.1 (Core ML)"
					: "Filter Skin Masks v5.1 (Core ML)",
			},
			{
				feature: "filter-scenes",
				name: zh
					? "Filter portrait cutout and sky segmentation"
					: "Portrait and Sky Masks",
			},
			{
				feature: "effect-face",
				name: zh
					? "Effect face localization and tracking"
					: "Face Tracking for Effects",
			},
			{
				feature: "effect-body",
				name: zh
					? "Effect skeleton tracking and occlusion"
					: "Body Tracking for Effects",
			},
			{
				feature: "effect-focus",
				name: zh ? "Effect follow camera" : "Follow Camera for Effects",
			},
			{
				feature: "effect-detail",
				name: zh
					? "Effect video face refinement"
					: "Video Face Refinement for Effects",
			},
			{
				feature: "effect-liquify",
				name: zh ? "Effect face warping" : "Face Liquify for Effects",
			},
			{
				feature: "effect-mesh",
				name: zh ? "Effect face mesh" : "Face Mesh for Effects",
			},
			{
				feature: "effect-fitting",
				name: zh ? "Effect 3D face fitting" : "3D Face Fitting for Effects",
			},
			{
				feature: "effect-expression",
				name: zh
					? "Effect facial expression warping"
					: "Facial Expressions for Effects",
			},
			{
				feature: "effect-dense-fitting",
				name: zh
					? "Effect high-density 3D face fitting"
					: "Dense 3D Face Fitting for Effects",
			},
			{
				feature: "effect-avatar",
				name: zh ? "Effect 3D avatar" : "3D Avatars for Effects",
			},
			{
				feature: "effect-head",
				name: zh ? "Effect head segmentation" : "Head Segmentation for Effects",
			},
			{
				feature: "effect-depth",
				name: zh ? "Effect scene depth" : "Scene Depth for Effects",
			},
			{
				feature: "effect-portrait",
				name: zh
					? "Effect portrait segmentation v16, body parsing, and fill light"
					: "Portrait Segmentation v16, Parsing and Relighting for Effects",
			},
			{
				feature: "effect-makeup",
				name: zh ? "Effect tracked makeup" : "Tracked Makeup for Effects",
			},
			{
				feature: "effect-baoman",
				name: zh
					? "Effect expression stickers"
					: "Expression Stickers for Effects",
			},
			{
				feature: "effect-cartoon",
				name: zh ? "Effect cartoon face" : "Cartoon Faces for Effects",
			},
			{
				feature: "effect-aged",
				name: zh ? "Effect age transformation" : "Age Effects",
			},
			{
				feature: "effect-matte",
				name: zh
					? "Effect video portrait cutout"
					: "Video Portrait Masks for Effects",
			},
			{
				feature: "beauty-runtime",
				name: zh
					? "Face retouch runtime and video tracking"
					: "Beauty Runtime and Tracking",
			}
		);
	}
	let busy = false;

	function action({
		selected,
		checkOnly = false,
	}: {
		selected: Pack[];
		checkOnly?: boolean;
	}) {
		return async (item: Electron.MenuItem) => {
			if (busy) return;
			busy = true;
			const win = BrowserWindow.getFocusedWindow();
			const actions = item.menu.items.filter(
				(entry) => entry.type === "normal"
			);
			try {
				for (const entry of actions) entry.enabled = false;
				win?.setProgressBar(2);
				const request = { packs: selected, checkOnly, zh };
				const rows = await prepare(request);
				if (
					selected.some(
						({ feature }, index) =>
							feature === "beauty-runtime" && rows[index].ok
					)
				)
					refreshBeautyWindows();
				const options = report({ ...request, rows });
				if (win && !win.isDestroyed())
					await dialog.showMessageBox(win, options);
				else await dialog.showMessageBox(options);
			} catch {
				dialog.showErrorBox(
					zh ? "Local models" : "Local Models",
					zh
						? "Could not open the model manager. Please try again."
						: "Could not open the model manager. Please retry."
				);
			} finally {
				busy = false;
				for (const entry of actions) entry.enabled = true;
				if (win && !win.isDestroyed()) win.setProgressBar(-1);
			}
		};
	}

	return {
		label: zh ? "Local models" : "Local Models",
		submenu: [
			{
				label: zh ? "Check local models" : "Check Installed Models",
				click: action({ selected: packs, checkOnly: true }),
			},
			{
				label: zh ? "Install all missing models" : "Install All Missing Models",
				click: action({ selected: packs }),
			},
			{ type: "separator" },
			...packs.map((pack) => ({
				label: zh ? `Install ${pack.name}` : `Install ${pack.name}`,
				click: action({
					selected: packs.filter(({ feature }) =>
						includesModelPack({ selected: pack.feature, feature })
					),
				}),
			})),
		],
	};
}
