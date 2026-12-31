import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import type { JianyingEffectCoverResult } from "./jianying-effect-contract.js";
import { findJianyingEffectCatalogItem } from "./catalog.js";

/**
 * Official covers that were cached on disk earlier are handed to the renderer
 * as data URLs.
 */

const nodeRequire = createRequire(__filename);

const inFlight = new Map<string, Promise<JianyingEffectCoverResult>>();

function coverCacheDirectory(): string {
	try {
		const electron = nodeRequire("electron") as
			| string
			| { app?: { getPath: (name: string) => string } };
		if (typeof electron !== "string" && electron.app) {
			return path.join(
				electron.app.getPath("userData"),
				"Cache",
				"jianying-effect-covers",
				"v1"
			);
		}
	} catch {
		// plain-node callers (tests, scripts) fall through to tmp
	}
	return path.join(os.tmpdir(), "qcut-jianying-effect-covers");
}

async function loadCover({
	effectId,
}: {
	effectId: string;
}): Promise<JianyingEffectCoverResult> {
	const item = await findJianyingEffectCatalogItem({ effectId });
	if (!item || item.coverUrl.length === 0) {
		throw new Error(`This effect has no cover: ${effectId}`);
	}

	const directory = coverCacheDirectory();
	// Keyed by the un-signed part of the URL, so a re-signed catalog row still
	// hits the same cached file.
	const stableUrl = item.coverUrl.split("?")[0];
	const key = createHash("sha256").update(stableUrl).digest("hex");
	const dataPath = path.join(directory, `${key}.bin`);
	const typePath = path.join(directory, `${key}.type`);

	const cached = await readFile(dataPath).catch(() => null);
	if (!cached) {
		throw new Error(`This effect has no local cover: ${effectId}`);
	}
	const type = await readFile(typePath, "utf8").catch(() => "image/gif");
	return {
		effectId,
		dataUrl: `data:${type};base64,${cached.toString("base64")}`,
		cached: true,
	};
}

export function getJianyingEffectCover({
	effectId,
}: {
	effectId: string;
}): Promise<JianyingEffectCoverResult> {
	const pending = inFlight.get(effectId);
	if (pending) return pending;
	const task = loadCover({ effectId }).finally(() => {
		inFlight.delete(effectId);
	});
	inFlight.set(effectId, task);
	return task;
}
