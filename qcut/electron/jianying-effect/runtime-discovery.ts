import { resolveJianyingTransitionBridge } from "../jianying-transition/bridge-resolver.js";
import { inspectJianyingTransitionRuntime } from "../jianying-transition/runtime-discovery.js";
import type {
	JianyingEffectDefinition,
	JianyingEffectRuntimeState,
	JianyingEffectRuntimeStatus,
} from "./jianying-effect-contract.js";
import { discoverJianyingEffectLibrary } from "./catalog.js";

export interface JianyingEffectRuntimeInspection {
	status: JianyingEffectRuntimeStatus;
	appBundlePath: string | null;
	runtimeRootPath: string | null;
	bridgePath: string | null;
	effects: JianyingEffectDefinition[];
}

function describe({
	state,
	availableCount,
}: {
	state: JianyingEffectRuntimeState;
	availableCount: number;
}): string {
	switch (state) {
		case "ready":
			return `Found ${availableCount} available local JianYing effects.`;
		case "unsupported-platform":
			return "Local JianYing effects are supported only on macOS.";
		case "app-missing":
			return "JianYing Pro was not detected, so local effect rendering is unavailable.";
		case "bridge-missing":
			return "The JianYing runtime bridge is not compiled, so local effects cannot be rendered.";
		case "runtime-incompatible":
			return "The local JianYing version does not match the verified runtime.";
		case "packages-missing":
			return "No effect folders found yet. Open the effects panel once in JianYing, then try again.";
		default:
			return "Error reading local JianYing effects.";
	}
}

/**
 * Effects reuse the transition runtime: same libraries, same bridge binary,
 * same private-runtime discovery. Only the catalog differs, so this defers the
 * hard parts and layers the effect inventory on top.
 */
export async function inspectJianyingEffectRuntime(): Promise<JianyingEffectRuntimeInspection> {
	const transitionInspection = await inspectJianyingTransitionRuntime();
	const { appBundlePath, runtimeRootPath } = transitionInspection;
	// A bridge built before the effect modes existed would fail every render, so
	// discovery insists on one that advertises effect-video.
	const bridgePath =
		process.platform === "darwin"
			? await resolveJianyingTransitionBridge({
					requiredMode: "effect-video",
				}).catch(() => null)
			: null;

	const { effects, categories } =
		transitionInspection.status.state === "unsupported-platform"
			? { effects: [], categories: [] }
			: await discoverJianyingEffectLibrary();
	// "Available" = renderable right now; downloadable-only entries still count
	// toward readiness because one click installs them.
	const availableCount = effects.filter(
		(effect) => effect.supported && effect.installed
	).length;

	const state: JianyingEffectRuntimeState = (() => {
		if (transitionInspection.status.state === "unsupported-platform") {
			return "unsupported-platform";
		}
		if (!bridgePath) return "bridge-missing";
		if (!runtimeRootPath) return "app-missing";
		if (transitionInspection.status.state === "runtime-incompatible") {
			return "runtime-incompatible";
		}
		return effects.length > 0 ? "ready" : "packages-missing";
	})();

	return {
		status: {
			state,
			platform: transitionInspection.status.platform,
			bridgeReady: Boolean(bridgePath),
			availableCount,
			effects,
			categories,
			message: describe({ state, availableCount }),
		},
		appBundlePath,
		runtimeRootPath,
		bridgePath,
		effects,
	};
}
