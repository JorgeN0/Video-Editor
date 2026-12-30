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
	const verified = zh ? "本地已验证" : "Verified locally";
	const installed = zh ? "已安装并验证" : "Installed and verified";
	const unavailable = zh ? "模型不可用" : "Model unavailable";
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
				? "仅使用本机文件。请将 QCUT_MODEL_ARCHIVES 指向包含模型包的文件夹。"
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
					? "当前的自定义运行时或 Python 路径仍然优先。"
					: "Your custom runtime or Python path still takes precedence."
			);
		}
		if (failed) {
			notes.push(
				zh
					? "独立美颜需要 Python 3.12、uv、Bun 和支持 Metal 的 Mac。首次安装还需本机的 Python 依赖包。"
					: "Independent Beauty requires Python 3.12, uv, Bun and a Metal-capable Mac. First setup also needs Python packages that are already on this computer."
			);
		}
	}
	if (packs.some(({ feature }) => feature === "body-photo")) {
		notes.push(
			zh
				? "照片和视频共用骨架模型。照片需 V3 运行环境，视频需独立美颜运行环境和视频跟踪策略。CoreML 仍需单独配置。"
				: "Photos and CPU video share skeleton models. Photos need the V3 body runtime. Video needs the independent beauty runtime and tracking policy. CoreML is configured separately."
		);
	}
	if (packs.some(({ feature }) => feature === "filter-v51")) {
		notes.push(
			zh
				? "v5.1 使用独立美颜运行时和 Core ML。自定义路径或显式指定的滤镜后端仍然优先。"
				: "v5.1 uses the independent beauty runtime and Core ML. Custom paths and explicit filter backends take precedence."
		);
	}
	if (packs.some(({ feature }) => feature === "filter-v50")) {
		notes.push(
			zh
				? "滤镜 v5.0 需要 Python。显式设置 QCUT_FILTER_SKIN_BACKEND=jianying-local 仍会优先使用剪映。"
				: "Filter v5.0 requires Python. QCUT_FILTER_SKIN_BACKEND=jianying-local still takes precedence when set."
		);
	}
	if (verified && !checkOnly) {
		notes.push(
			zh
				? "无需重启 Offcut。若工具仍显示缺少模型，请重新打开该工具。"
				: "No restart needed. Reopen the tool if it still reports a missing model."
		);
	}
	const summary = zh
		? `已验证 ${verified} / ${rows.length} 个模型包`
		: `${verified} of ${rows.length} model packs verified`;
	return {
		type: failed ? "warning" : "info",
		title: zh ? "本地模型" : "Local Models",
		message: rows.length === 1 ? packs[0].name : summary,
		detail: [rows.map((row) => row.text).join("\n"), ...notes].join("\n\n"),
	};
}

export function localModelsMenu(): Electron.MenuItemConstructorOptions {
	const zh = app.getLocale().startsWith("zh");
	const packs: Pack[] = [
		{ feature: "shot-split", name: zh ? "智能分镜" : "Shot Detection" },
		{
			feature: "body-photo",
			name: zh ? "照片与视频美体" : "Photo and Video Body Shaping",
		},
		{
			feature: "filter-v50",
			name: zh ? "滤镜肤区蒙版 v5.0" : "Filter Skin Masks v5.0",
		},
	];
	if (process.platform === "darwin") {
		packs.push(
			{
				feature: "filter-v51",
				name: zh
					? "滤镜肤区蒙版 v5.1（Core ML）"
					: "Filter Skin Masks v5.1 (Core ML)",
			},
			{
				feature: "filter-scenes",
				name: zh ? "滤镜人像抠图与天空分割" : "Portrait and Sky Masks",
			},
			{
				feature: "effect-face",
				name: zh ? "特效人脸定位与跟踪" : "Face Tracking for Effects",
			},
			{
				feature: "effect-body",
				name: zh ? "特效骨骼跟踪与遮挡" : "Body Tracking for Effects",
			},
			{
				feature: "effect-focus",
				name: zh ? "特效跟随运镜" : "Follow Camera for Effects",
			},
			{
				feature: "effect-detail",
				name: zh ? "特效视频人脸精修" : "Video Face Refinement for Effects",
			},
			{
				feature: "effect-liquify",
				name: zh ? "特效人脸形变" : "Face Liquify for Effects",
			},
			{
				feature: "effect-mesh",
				name: zh ? "特效人脸网格" : "Face Mesh for Effects",
			},
			{
				feature: "effect-fitting",
				name: zh ? "特效三维人脸拟合" : "3D Face Fitting for Effects",
			},
			{
				feature: "effect-expression",
				name: zh ? "特效人脸表情形变" : "Facial Expressions for Effects",
			},
			{
				feature: "effect-dense-fitting",
				name: zh
					? "特效高密度三维人脸拟合"
					: "Dense 3D Face Fitting for Effects",
			},
			{
				feature: "effect-avatar",
				name: zh ? "特效三维头像" : "3D Avatars for Effects",
			},
			{
				feature: "effect-head",
				name: zh ? "特效头部分割" : "Head Segmentation for Effects",
			},
			{
				feature: "effect-depth",
				name: zh ? "特效场景深度" : "Scene Depth for Effects",
			},
			{
				feature: "effect-portrait",
				name: zh
					? "特效人像分割 v16、人体分区和补光"
					: "Portrait Segmentation v16, Parsing and Relighting for Effects",
			},
			{
				feature: "effect-makeup",
				name: zh ? "特效跟踪妆容" : "Tracked Makeup for Effects",
			},
			{
				feature: "effect-baoman",
				name: zh ? "特效表情贴纸" : "Expression Stickers for Effects",
			},
			{
				feature: "effect-cartoon",
				name: zh ? "特效卡通脸" : "Cartoon Faces for Effects",
			},
			{
				feature: "effect-aged",
				name: zh ? "特效年龄变换" : "Age Effects",
			},
			{
				feature: "effect-matte",
				name: zh ? "特效视频人像抠图" : "Video Portrait Masks for Effects",
			},
			{
				feature: "beauty-runtime",
				name: zh ? "美颜运行时与视频跟踪" : "Beauty Runtime and Tracking",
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
					zh ? "本地模型" : "Local Models",
					zh
						? "无法打开模型管理器，请重试。"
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
		label: zh ? "本地模型" : "Local Models",
		submenu: [
			{
				label: zh ? "检查本地模型" : "Check Installed Models",
				click: action({ selected: packs, checkOnly: true }),
			},
			{
				label: zh ? "安装全部缺失模型" : "Install All Missing Models",
				click: action({ selected: packs }),
			},
			{ type: "separator" },
			...packs.map((pack) => ({
				label: zh ? `安装${pack.name}` : `Install ${pack.name}`,
				click: action({
					selected: packs.filter(({ feature }) =>
						includesModelPack({ selected: pack.feature, feature })
					),
				}),
			})),
		],
	};
}
