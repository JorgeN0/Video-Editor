import { basename } from "node:path";
import {
	JIANYING_TRANSITIONS,
	type JianyingTransitionDefinition,
} from "../../jianying-transition/jianying-transition-catalog.js";
import {
	inspectJianyingTransitionRuntime,
	type JianyingRuntimeInspection,
} from "../../jianying-transition/runtime-discovery.js";
import {
	TRANSITION_LAB_RECIPES,
	type TransitionLabRecipe,
} from "../transitions/transition-lab-catalog.js";

const EDITOR_TRANSITION_PRESETS = new Set([
	"crossfade",
	"dissolve",
	"whip-pan-right",
]);

export interface ComposeLabResourceDependencies {
	inspectJianyingTransitions: typeof inspectJianyingTransitionRuntime;
}

const DEFAULT_DEPENDENCIES: ComposeLabResourceDependencies = {
	inspectJianyingTransitions: inspectJianyingTransitionRuntime,
};

export type ComposeTransitionResolution =
	| {
			status: "ready";
			backend: "editor-preset";
			presetId: string;
	  }
	| {
			status: "ready";
			backend: "transition-lab";
			presetId: string;
			recipe: TransitionLabRecipe;
	  }
	| {
			status: "ready";
			backend: "jianying-local";
			presetId: string;
			packageHash: string;
			definition: JianyingTransitionDefinition;
	  }
	| {
			status: "unsupported";
			backend: "editor-preset" | "transition-lab" | "jianying-local";
			detail: string;
	  };

function dependenciesWithDefaults({
	dependencies,
}: {
	dependencies?: Partial<ComposeLabResourceDependencies>;
}): ComposeLabResourceDependencies {
	return { ...DEFAULT_DEPENDENCIES, ...dependencies };
}

function findJianyingDefinition({
	assetId,
}: {
	assetId: string;
}): JianyingTransitionDefinition | undefined {
	return JIANYING_TRANSITIONS.find((transition) => transition.id === assetId);
}

function verifiedJianyingPackage({
	definition,
	inspection,
}: {
	definition: JianyingTransitionDefinition;
	inspection: JianyingRuntimeInspection;
}): boolean {
	const status = inspection.status.transitions.find(
		(transition) => transition.id === definition.id
	);
	const packagePath = inspection.packagePaths.get(definition.id);
	return Boolean(
		status?.available &&
			packagePath &&
			basename(packagePath).toLocaleLowerCase() ===
				definition.metadataMd5.toLocaleLowerCase()
	);
}

export async function resolveComposeTransitionReference({
	assetId,
	dependencies,
}: {
	assetId: string;
	dependencies?: Partial<ComposeLabResourceDependencies>;
}): Promise<ComposeTransitionResolution> {
	if (EDITOR_TRANSITION_PRESETS.has(assetId)) {
		return { status: "ready", backend: "editor-preset", presetId: assetId };
	}
	const recipe = TRANSITION_LAB_RECIPES.find((entry) => entry.id === assetId);
	if (recipe) {
		// The compose runtime renders transitions with FFmpeg; GLSL recipes only
		// run on the editor's canvas engines and must not be admitted here.
		if (recipe.clip.type === "shader") {
			return {
				status: "unsupported",
				backend: "transition-lab",
				detail: `${recipe.name} is a GLSL shader transition; the compose runtime cannot run it. Apply it in the editor and export with the canvas engine.`,
			};
		}
		return {
			status: "ready",
			backend: "transition-lab",
			presetId: recipe.id,
			recipe,
		};
	}
	const definition = findJianyingDefinition({ assetId });
	if (!definition) {
		return {
			status: "unsupported",
			backend: "editor-preset",
			detail: `Unknown transition preset: ${assetId}`,
		};
	}
	if (definition.runtimeKind !== "transition-segment") {
		return {
			status: "unsupported",
			backend: "jianying-local",
			detail: `${definition.localizedName} requires AI generation and is not a local two-input transition.`,
		};
	}
	const resolvedDependencies = dependenciesWithDefaults({ dependencies });
	const inspection = await resolvedDependencies.inspectJianyingTransitions();
	if (!verifiedJianyingPackage({ definition, inspection })) {
		return {
			status: "unsupported",
			backend: "jianying-local",
			detail: `Jianying transition ${definition.localizedName} is not available in the verified local runtime.`,
		};
	}
	return {
		status: "ready",
		backend: "jianying-local",
		presetId: definition.id,
		packageHash: definition.metadataMd5,
		definition,
	};
}
