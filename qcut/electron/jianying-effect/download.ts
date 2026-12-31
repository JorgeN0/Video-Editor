import { rm } from "node:fs/promises";
import path from "node:path";
import type { JianyingEffectDownloadResult } from "./jianying-effect-contract.js";
import {
	findJianyingEffectCatalogItem,
	findJianyingEffectPackagePath,
	qcutManagedEffectPackageRoot,
} from "./catalog.js";
import {
	cacheQCutEffectPackage,
	isReadyQCutEffectPackage,
} from "./package-cache.js";
import { ensureQCutEffectOfflineRuntime } from "./offline-runtime.js";
import { isVerifiedAlgorithmPackage } from "./verified-algorithm-packages.js";

/** Live catalog rows are unvalidated; these bound the path we build below. */
const EFFECT_ID_PATTERN = /^\d{1,32}$/;
const PACKAGE_HASH_PATTERN = /^[a-f0-9]{32}$/i;

/** One install per effect at a time; repeat clicks join the same promise. */
const inFlight = new Map<string, Promise<JianyingEffectDownloadResult>>();

async function installPackage({
	effectId,
}: {
	effectId: string;
}): Promise<JianyingEffectDownloadResult> {
	const item = await findJianyingEffectCatalogItem({ effectId });
	if (!item) {
		throw new Error(`JianYing effect catalog entry not found: ${effectId}`);
	}
	const managedRoot = qcutManagedEffectPackageRoot();
	if (!managedRoot) {
		throw new Error(
			"Effect package caching is only available in the Offcut desktop app."
		);
	}
	if (!EFFECT_ID_PATTERN.test(item.effectId)) {
		throw new Error(`Invalid effect ID: ${item.effectId}`);
	}
	if (!PACKAGE_HASH_PATTERN.test(item.md5)) {
		throw new Error(`Invalid effect package checksum: ${item.md5}`);
	}
	// Digest comparison, cache lookups, and paths all expect lowercase hex.
	const packageHash = item.md5.toLowerCase();
	if (
		isVerifiedAlgorithmPackage({
			effectId: item.effectId,
			packageHash,
		})
	) {
		await ensureQCutEffectOfflineRuntime();
	}
	const finalDir = path.join(managedRoot, item.effectId, packageHash);
	if (await isReadyQCutEffectPackage({ packagePath: finalDir })) {
		return {
			effectId: item.effectId,
			packageHash,
			packagePath: finalDir,
		};
	}
	await rm(finalDir, { recursive: true, force: true });
	const localSource = await findJianyingEffectPackagePath({
		packageHash,
	});
	if (!localSource) {
		throw new Error(
			`This effect package was not found on this PC: ${item.title}`
		);
	}
	const packagePath = await cacheQCutEffectPackage({
		effectId: item.effectId,
		packageHash,
		sourcePath: localSource,
		managedRoot,
	});
	return {
		effectId: item.effectId,
		packageHash,
		packagePath,
	};
}

export function downloadJianyingEffectPackage({
	effectId,
}: {
	effectId: string;
}): Promise<JianyingEffectDownloadResult> {
	const pending = inFlight.get(effectId);
	if (pending) return pending;

	const task = installPackage({ effectId }).finally(() => {
		inFlight.delete(effectId);
	});
	inFlight.set(effectId, task);
	return task;
}

export const ensureQCutManagedEffectPackage = downloadJianyingEffectPackage;
