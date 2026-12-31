import {
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
	JianyingFilterLabFilterSummary,
	JianyingFilterLabListResult,
	JianyingFilterLocalRuntimeStatus,
} from "@/types/electron";
import { useAssetLibraryStore } from "@/stores/asset-library-store";
import { JianyingFilterLab } from "../jianying-filter-lab";

vi.mock("sonner", () => ({
	toast: {
		success: vi.fn(),
		info: vi.fn(),
		error: vi.fn(),
	},
}));

const cachedSummer: JianyingFilterLabFilterSummary = {
	resourceId: "cached-1",
	title: "蜜桃乌龙",
	version: "0123456789abcdef",
	categories: ["Summer"],
	cacheStatus: "cached",
	implementation: "single-lut",
	available: true,
	hasThumbnail: false,
	downloadable: false,
	verification: { status: "unverified" },
	luts: [
		{
			lutId: "cached-1/0123456789abcdef/filter.cube.vf",
			resourceId: "cached-1",
			version: "0123456789abcdef",
			fileName: "filter.cube.vf",
			role: "single",
			size: 2,
			title: "蜜桃乌龙",
			categories: ["Summer"],
		},
	],
};

const dualPortrait: JianyingFilterLabFilterSummary = {
	resourceId: "dual-1",
	title: "Bright Skin",
	version: "dual-version",
	categories: ["Portrait"],
	cacheStatus: "cached",
	implementation: "dual-lut",
	available: true,
	hasThumbnail: false,
	downloadable: false,
	verification: { status: "unverified" },
	luts: [
		{
			lutId: "dual-1/dual-version/filter_bg.3dl.vf",
			resourceId: "dual-1",
			version: "dual-version",
			fileName: "filter_bg.3dl.vf",
			role: "background",
			size: 17,
		},
		{
			lutId: "dual-1/dual-version/filter_skin.3dl.vf",
			resourceId: "dual-1",
			version: "dual-version",
			fileName: "filter_skin.3dl.vf",
			role: "skin",
			size: 64,
		},
	],
};

const uncachedSummer: JianyingFilterLabFilterSummary = {
	resourceId: "uncached-1",
	title: "汽水冰摇",
	version: "remote-version",
	categories: ["Summer"],
	cacheStatus: "uncached",
	implementation: "unknown",
	available: false,
	hasThumbnail: false,
	downloadable: true,
	verification: { status: "unverified" },
	luts: [],
};

const shaderFood: JianyingFilterLabFilterSummary = {
	resourceId: "shader-food",
	title: "清透美食",
	version: "shader-version",
	categories: ["美食"],
	cacheStatus: "cached",
	implementation: "shader",
	available: true,
	hasThumbnail: false,
	downloadable: false,
	verification: { status: "unverified" },
	luts: [],
	renderer: {
		kind: "sharpen-lut",
		passCount: 2,
		fidelity: "structural",
	},
};

const faceRegionLips: JianyingFilterLabFilterSummary = {
	resourceId: "7127674287238008078",
	title: "Skin Renewal",
	version: "a7157c69db22c874fe86e736a02e12b2",
	categories: ["Portrait"],
	cacheStatus: "cached",
	implementation: "face-region-lut",
	available: true,
	hasThumbnail: false,
	downloadable: false,
	verification: { status: "unverified" },
	luts: [],
};

const nativeSwingDual: JianyingFilterLabFilterSummary = {
	resourceId: "7451897248885099795",
	title: "智能光线",
	version: "5e99c97612aaee8e1e0b3567beb8567c",
	categories: ["Portrait"],
	cacheStatus: "cached",
	implementation: "dual-lut",
	available: true,
	hasThumbnail: false,
	downloadable: false,
	verification: { status: "unverified" },
	luts: [],
	renderer: {
		kind: "native-swing-effect",
		passCount: 38,
		fidelity: "native-local",
	},
};

const nativeSwingShader: JianyingFilterLabFilterSummary = {
	resourceId: "7468943213143821587",
	title: "璀璨",
	version: "da0d70b6d9194b356f971b8fcdaad992",
	categories: ["Portrait"],
	cacheStatus: "cached",
	implementation: "shader",
	available: true,
	hasThumbnail: false,
	downloadable: false,
	verification: { status: "unverified" },
	luts: [],
	renderer: {
		kind: "native-swing-effect",
		passCount: 30,
		fidelity: "native-local",
	},
};

const nativeSwingFaceAi: JianyingFilterLabFilterSummary = {
	resourceId: "7495673180904885516",
	title: "丝滑皮肤",
	version: "c88f3eddf7620d4e0644075efcafd101",
	categories: ["Portrait"],
	cacheStatus: "cached",
	implementation: "face-ai",
	available: true,
	hasThumbnail: false,
	downloadable: false,
	verification: { status: "unverified" },
	luts: [],
	renderer: {
		kind: "native-swing-effect",
		passCount: 7,
		fidelity: "native-local",
	},
};

const catalogResult: JianyingFilterLabListResult = {
	count: 3,
	cachedCount: 2,
	availableCount: 2,
	filters: [cachedSummer, dualPortrait, uncachedSummer],
	categories: [
		{ name: "Summer", total: 2, cached: 1, available: 1 },
		{ name: "Portrait", total: 1, cached: 1, available: 1 },
	],
};

const runtimeStatus: JianyingFilterLocalRuntimeStatus = {
	state: "ready",
	message: "Offcut private runtime ready",
	provider: "jianying-local-effect-v1",
	platform: "darwin",
	bridgeReady: true,
	runtimeReady: true,
	modelReady: true,
	runtimeSource: "qcut-private",
	modelSource: "qcut-private",
	snapshotReady: true,
	offlineReady: true,
};

function installFilterLabApi({
	result,
}: {
	result: JianyingFilterLabListResult;
}) {
	const list = vi.fn(async () => result);
	const load = vi.fn(async ({ lutId }: { lutId: string }) => {
		const entry = [...cachedSummer.luts, ...dualPortrait.luts].find(
			(candidate) => candidate.lutId === lutId
		);
		if (!entry) throw new Error("Missing fixture LUT");
		return {
			...entry,
			kind: "colour" as const,
			cube: {
				size: 2,
				domainMin: [0, 0, 0] as [number, number, number],
				domainMax: [1, 1, 1] as [number, number, number],
				values: Array.from({ length: 24 }, () => 0),
			},
		};
	});
	const thumbnail = vi.fn();
	const loadRenderer = vi.fn(async ({ resourceId }: { resourceId: string }) => {
		const nativeSwingFilter = [
			nativeSwingDual,
			nativeSwingShader,
			nativeSwingFaceAi,
		].find((filter) => filter.resourceId === resourceId);
		if (nativeSwingFilter) {
			return {
				resourceId,
				version: nativeSwingFilter.version!,
				name: nativeSwingFilter.title,
				enabled: true as const,
				presetId: `jianying:${resourceId}:${nativeSwingFilter.version}`,
				intensity: 100,
				fidelity: "native-local" as const,
				nativeEffect: {
					provider: "jianying-local-effect-v1" as const,
					resourceId,
					version: nativeSwingFilter.version!,
				},
				passes: [],
			};
		}
		return {
			resourceId,
			version: "shader-version",
			name: "清透美食",
			enabled: true as const,
			presetId: `jianying:${resourceId}:shader-version`,
			intensity: 100,
			fidelity: "structural" as const,
			passes: [
				{ kind: "sharpen" as const, amount: 1 },
				{
					kind: "lut" as const,
					intensity: 100,
					cube: {
						size: 2,
						domainMin: [0, 0, 0] as [number, number, number],
						domainMax: [1, 1, 1] as [number, number, number],
						values: Array.from({ length: 24 }, () => 0),
					},
				},
			],
		};
	});
	const inspectLocalRuntime = vi.fn(async () => runtimeStatus);
	const backupLocalRuntime = vi.fn(async () => ({
		created: false,
		coreUuid: "D6342ECD-5432-33F0-A2AD-0C28F5699994",
		fileCount: 1,
		runtimeLibraryCount: 1,
		modelCount: 1,
		packageCount: 1,
		databaseFileCount: 1,
		totalBytes: 1,
		createdAt: "2026-08-22T00:00:00.000Z",
		status: runtimeStatus,
	}));
	const onCatalogChanged = vi.fn(() => vi.fn());
	Object.defineProperty(window, "electronAPI", {
		configurable: true,
		value: {
			...(window.electronAPI ?? {}),
			jianyingFilterLab: {
				list,
				load,
				loadRenderer,
				thumbnail,
				inspectLocalRuntime,
				backupLocalRuntime,
				onCatalogChanged,
			},
		},
	});
	return { list, load, loadRenderer, thumbnail, onCatalogChanged };
}

describe("JianyingFilterLab catalog", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		const storage = new Map<string, string>();
		vi.mocked(window.localStorage.getItem).mockImplementation(
			(key) => storage.get(key) ?? null
		);
		vi.mocked(window.localStorage.setItem).mockImplementation((key, value) => {
			storage.set(key, value);
		});
		vi.mocked(window.localStorage.removeItem).mockImplementation((key) => {
			storage.delete(key);
		});
		vi.mocked(window.localStorage.clear).mockImplementation(() =>
			storage.clear()
		);
		useAssetLibraryStore.getState().resetLibrary();
	});

	it("shows available/total counts in Jianying category order", async () => {
		installFilterLabApi({ result: catalogResult });
		render(<JianyingFilterLab onApply={vi.fn()} />);

		expect(
			await screen.findByRole("tab", { name: "All 2/2" })
		).toBeInTheDocument();
		expect(screen.getByRole("tab", { name: "Summer 1/1" })).toBeInTheDocument();
		expect(
			screen.getByRole("tab", { name: "Portrait 1/1" })
		).toBeInTheDocument();
		expect(
			screen.getByText("Showing 2 · Available 2/2 · Cached 2")
		).toBeInTheDocument();
	});

	it("exposes measured verification details without claiming load parity", async () => {
		installFilterLabApi({
			result: {
				...catalogResult,
				filters: [
					{
						...cachedSummer,
						verification: {
							status: "close",
							version: cachedSummer.version,
							rgbRmse: 2.1,
							psnr: 41.2,
							ssim: 0.989,
							deltaE: 2.4,
						},
					},
					dualPortrait,
					uncachedSummer,
				],
			},
		});
		render(<JianyingFilterLab onApply={vi.fn()} />);
		const badge = await screen.findByText("Close");
		expect(badge).toHaveAttribute(
			"title",
			"Close · RGB RMSE 2.1 · PSNR 41.2 · SSIM 0.989 · DeltaE 2.4"
		);
	});

	it("renders one grouped row for a dual LUT instead of two file rows", async () => {
		const api = installFilterLabApi({ result: catalogResult });
		const onApply = vi.fn();
		render(<JianyingFilterLab onApply={onApply} />);

		const dualRow = await screen.findByRole("button", {
			name: "Apply Bright Skin",
		});
		expect(screen.getAllByText("Bright Skin")).toHaveLength(1);
		expect(within(dualRow).getByText("Dual LUT")).toBeInTheDocument();
		fireEvent.click(dualRow);
		await vi.waitFor(() => expect(api.load).toHaveBeenCalledTimes(2));
		expect(api.load).toHaveBeenCalledWith({
			lutId: "dual-1/dual-version/filter_bg.3dl.vf",
		});
		expect(api.load).toHaveBeenCalledWith({
			lutId: "dual-1/dual-version/filter_skin.3dl.vf",
		});
		await vi.waitFor(() =>
			expect(onApply).toHaveBeenCalledWith(
				expect.objectContaining({
					name: "Bright Skin",
					cube: expect.any(Object),
					skinCube: expect.any(Object),
				})
			)
		);
	});

	it("does not list filters that are not on this computer", async () => {
		installFilterLabApi({ result: catalogResult });
		render(<JianyingFilterLab onApply={vi.fn()} />);

		fireEvent.click(await screen.findByRole("tab", { name: "All catalogs" }));
		expect(screen.queryByText("汽水冰摇")).not.toBeInTheDocument();
	});

	it("loads the selected single LUT only when the grouped filter is available", async () => {
		const api = installFilterLabApi({ result: catalogResult });
		const onApply = vi.fn();
		render(<JianyingFilterLab onApply={onApply} />);

		fireEvent.click(
			await screen.findByRole("button", { name: "Apply 蜜桃乌龙" })
		);
		expect(api.load).toHaveBeenCalledWith({
			lutId: "cached-1/0123456789abcdef/filter.cube.vf",
		});
		await vi.waitFor(() => expect(onApply).toHaveBeenCalledTimes(1));
		expect(onApply.mock.calls[0]?.[0]).toMatchObject({ name: "蜜桃乌龙" });
	});

	it("loads an identified shader through the multi-pass renderer", async () => {
		const api = installFilterLabApi({
			result: {
				count: 1,
				cachedCount: 1,
				availableCount: 1,
				filters: [shaderFood],
				categories: [{ name: "美食", total: 1, cached: 1, available: 1 }],
			},
		});
		const onApplyMultiPass = vi.fn();
		render(
			<JianyingFilterLab
				onApply={vi.fn()}
				onApplyMultiPass={onApplyMultiPass}
			/>
		);

		const row = await screen.findByRole("button", { name: "Apply Clear Food" });
		expect(within(row).getByText("2 Pass")).toBeInTheDocument();
		fireEvent.click(row);

		await vi.waitFor(() =>
			expect(api.loadRenderer).toHaveBeenCalledWith({
				resourceId: "shader-food",
			})
		);
		expect(api.load).not.toHaveBeenCalled();
		expect(onApplyMultiPass).toHaveBeenCalledWith({
			settings: expect.objectContaining({
				name: "清透美食",
				passes: expect.arrayContaining([
					expect.objectContaining({ kind: "sharpen" }),
				]),
			}),
		});
	});

	it("applies a face-region package as a native local effect", async () => {
		const api = installFilterLabApi({
			result: {
				count: 1,
				cachedCount: 1,
				availableCount: 1,
				filters: [faceRegionLips],
				categories: [{ name: "Portrait", total: 1, cached: 1, available: 1 }],
			},
		});
		const onApplyMultiPass = vi.fn();
		render(
			<JianyingFilterLab
				onApply={vi.fn()}
				onApplyMultiPass={onApplyMultiPass}
			/>
		);

		const row = await screen.findByRole("button", {
			name: "Apply Skin Renewal",
		});
		expect(within(row).getByText("Face region LUT")).toBeInTheDocument();
		fireEvent.click(row);

		expect(api.load).not.toHaveBeenCalled();
		expect(api.loadRenderer).not.toHaveBeenCalled();
		expect(onApplyMultiPass).toHaveBeenCalledWith({
			settings: {
				enabled: true,
				presetId: "jianying-face-region-7127674287238008078",
				name: "Skin Renewal",
				intensity: 100,
				fidelity: "native-local",
				nativeEffect: {
					provider: "jianying-local-effect-v1",
					resourceId: "7127674287238008078",
					version: "a7157c69db22c874fe86e736a02e12b2",
				},
				passes: [],
			},
			layerName: "JianYing face region - Skin Renewal",
			successMessage: "Applied Skin Renewal local face-region filter",
		});
	});

	it("loads a complex dual LUT as a native Swing effect", async () => {
		const api = installFilterLabApi({
			result: {
				count: 1,
				cachedCount: 1,
				availableCount: 1,
				filters: [nativeSwingDual],
				categories: [{ name: "Portrait", total: 1, cached: 1, available: 1 }],
			},
		});
		const onApplyMultiPass = vi.fn();
		render(
			<JianyingFilterLab
				onApply={vi.fn()}
				onApplyMultiPass={onApplyMultiPass}
			/>
		);

		const row = await screen.findByRole("button", { name: "Apply 智能光线" });
		expect(within(row).getByText("38 Pass")).toBeInTheDocument();
		fireEvent.click(row);

		await vi.waitFor(() =>
			expect(api.loadRenderer).toHaveBeenCalledWith({
				resourceId: nativeSwingDual.resourceId,
			})
		);
		expect(api.load).not.toHaveBeenCalled();
		expect(onApplyMultiPass).toHaveBeenCalledWith({
			settings: expect.objectContaining({
				name: "智能光线",
				fidelity: "native-local",
				nativeEffect: {
					provider: "jianying-local-effect-v1",
					resourceId: nativeSwingDual.resourceId,
					version: nativeSwingDual.version,
				},
				passes: [],
			}),
		});
	});

	it.each([
		{ filter: nativeSwingShader, passLabel: "30 Pass" },
		{ filter: nativeSwingFaceAi, passLabel: "7 Pass" },
	])("loads $filter.title as a native Swing effect", async ({
		filter,
		passLabel,
	}) => {
		const api = installFilterLabApi({
			result: {
				count: 1,
				cachedCount: 1,
				availableCount: 1,
				filters: [filter],
				categories: [{ name: "Portrait", total: 1, cached: 1, available: 1 }],
			},
		});
		const onApplyMultiPass = vi.fn();
		render(
			<JianyingFilterLab
				onApply={vi.fn()}
				onApplyMultiPass={onApplyMultiPass}
			/>
		);

		const row = await screen.findByRole("button", {
			name: `Apply ${filter.title}`,
		});
		expect(within(row).getByText(passLabel)).toBeInTheDocument();
		fireEvent.click(row);

		await vi.waitFor(() =>
			expect(api.loadRenderer).toHaveBeenCalledWith({
				resourceId: filter.resourceId,
			})
		);
		expect(api.load).not.toHaveBeenCalled();
		expect(onApplyMultiPass).toHaveBeenCalledWith({
			settings: expect.objectContaining({
				name: filter.title,
				fidelity: "native-local",
				nativeEffect: {
					provider: "jianying-local-effect-v1",
					resourceId: filter.resourceId,
					version: filter.version,
				},
				passes: [],
			}),
		});
	});

	it("favorites a grouped filter and exposes it in the favorites view", async () => {
		installFilterLabApi({ result: catalogResult });
		render(<JianyingFilterLab onApply={vi.fn()} />);

		fireEvent.click(
			await screen.findByRole("button", { name: "Add 蜜桃乌龙 to favorites" })
		);
		fireEvent.click(screen.getByRole("tab", { name: "Favorites" }));

		expect(
			screen.getByRole("button", { name: "Apply 蜜桃乌龙" })
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Apply Bright Skin" })
		).not.toBeInTheDocument();
	});

	it("records successfully applied filters in recent order", async () => {
		installFilterLabApi({ result: catalogResult });
		render(<JianyingFilterLab onApply={vi.fn()} />);

		fireEvent.click(
			await screen.findByRole("button", { name: "Apply 蜜桃乌龙" })
		);
		await vi.waitFor(() =>
			expect(
				window.localStorage.getItem("qcut-jianying-filter-recents-v1")
			).toBe(JSON.stringify(["cached-1"]))
		);
		fireEvent.click(screen.getByRole("tab", { name: "Recent" }));

		expect(
			screen.getByRole("button", { name: "Apply 蜜桃乌龙" })
		).toBeInTheDocument();
	});
});
