import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { JIANYING_TRANSITIONS } from "../jianying-transition/jianying-transition-catalog.js";
import { buildJianyingRuntimeStatus } from "../jianying-transition/runtime-discovery.js";
import { resolveComposeTransitionReference } from "../native-pipeline/compose/compose-lab-resource-resolver.js";
import { TRANSITION_LAB_RECIPES } from "../native-pipeline/transitions/transition-lab-catalog.js";

let directory = "";

beforeAll(() => {
	directory = fs.mkdtempSync(path.join(os.tmpdir(), "qcut-compose-lab-"));
});

afterAll(() => {
	fs.rmSync(directory, { recursive: true, force: true });
});

describe("transition runtime admission", () => {
	it("resolves every Offcut clean-room transition recipe", async () => {
		const cleanRoom = TRANSITION_LAB_RECIPES.filter(
			(recipe) => recipe.shader.origin === "qcut-clean-room"
		);
		const resolutions = await Promise.all(
			cleanRoom.map(({ id }) =>
				resolveComposeTransitionReference({ assetId: id })
			)
		);
		expect(resolutions).toHaveLength(6);
		expect(resolutions).toEqual(
			expect.arrayContaining(
				cleanRoom.map((recipe) =>
					expect.objectContaining({
						status: "ready",
						backend: "transition-lab",
						presetId: recipe.id,
					})
				)
			)
		);
	});

	// The compose runtime is FFmpeg; GLSL recipes only run on the canvas engines.
	it("refuses every GLSL shader recipe instead of admitting it to FFmpeg", async () => {
		const shaders = TRANSITION_LAB_RECIPES.filter(
			(recipe) => recipe.clip.type === "shader"
		);
		expect(shaders.length).toBeGreaterThan(100);
		for (const recipe of shaders) {
			await expect(
				resolveComposeTransitionReference({ assetId: recipe.id })
			).resolves.toEqual(
				expect.objectContaining({
					status: "unsupported",
					backend: "transition-lab",
					detail: expect.stringContaining("GLSL shader transition"),
				})
			);
		}
	});

	it("admits an exact Jianying package without exposing its path", async () => {
		const definition = JIANYING_TRANSITIONS.find(
			(transition) => transition.runtimeKind === "transition-segment"
		);
		if (!definition) throw new Error("expected a Jianying transition");
		const packagePath = path.join(directory, definition.metadataMd5);
		const packagePaths = new Map([[definition.id, packagePath]]);
		const inspection = {
			status: buildJianyingRuntimeStatus({
				appBundlePath: "/Applications/VideoFusion-macOS.app",
				runtimeRootPath: "/runtime",
				bridgePath: "/bridge",
				packagePaths,
			}),
			appBundlePath: "/Applications/VideoFusion-macOS.app",
			runtimeRootPath: "/runtime",
			bridgePath: "/bridge",
			packagePaths,
		};
		const resolution = await resolveComposeTransitionReference({
			assetId: definition.id,
			dependencies: {
				inspectJianyingTransitions: async () => inspection,
			},
		});
		expect(resolution).toMatchObject({
			status: "ready",
			backend: "jianying-local",
			presetId: definition.id,
			packageHash: definition.metadataMd5,
		});
		expect(JSON.stringify(resolution)).not.toContain(directory);
	});

	it("rejects a mismatched Jianying package directory", async () => {
		const definition = JIANYING_TRANSITIONS.find(
			(transition) => transition.runtimeKind === "transition-segment"
		);
		if (!definition) throw new Error("expected a Jianying transition");
		const packagePaths = new Map([
			[definition.id, path.join(directory, "wrong-package-hash")],
		]);
		const inspection = {
			status: buildJianyingRuntimeStatus({
				appBundlePath: "/Applications/VideoFusion-macOS.app",
				runtimeRootPath: "/runtime",
				bridgePath: "/bridge",
				packagePaths,
			}),
			appBundlePath: "/Applications/VideoFusion-macOS.app",
			runtimeRootPath: "/runtime",
			bridgePath: "/bridge",
			packagePaths,
		};
		await expect(
			resolveComposeTransitionReference({
				assetId: definition.id,
				dependencies: {
					inspectJianyingTransitions: async () => inspection,
				},
			})
		).resolves.toMatchObject({
			status: "unsupported",
			backend: "jianying-local",
		});
	});
});
