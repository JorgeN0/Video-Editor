// @vitest-environment node
import { createHash } from "node:crypto";
import {
	mkdir,
	mkdtemp,
	readFile,
	realpath,
	rm,
	stat,
	writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import {
	recoverJianyingTextResource,
	recoverJianyingTextResources,
} from "../jianying-text-runtime/resource-recovery.js";

const temporaryDirectories: string[] = [];

async function createRecoveryFixture({
	archive,
	catalogResourceId = "6897084405781631496",
	resourceId = "6897084405781631496",
}: {
	archive: Buffer;
	catalogResourceId?: string;
	resourceId?: string;
}) {
	const root = await mkdtemp(
		path.join(os.tmpdir(), "qcut-jianying-resource-recovery-")
	);
	temporaryDirectories.push(root);
	const databaseRoot = path.join(root, "ressdk_db");
	const accountRoot = path.join(databaseRoot, "account");
	await mkdir(accountRoot, { recursive: true });
	const database = new DatabaseSync(path.join(accountRoot, "rp.db"));
	database.exec(`
		CREATE TABLE http_cache (
			url TEXT NOT NULL,
			response_body TEXT NOT NULL,
			timestamp TEXT NOT NULL
		)
	`);
	const packageHash = createHash("md5").update(archive).digest("hex");
	database
		.prepare(
			"INSERT INTO http_cache (url, response_body, timestamp) VALUES (?, ?, ?)"
		)
		.run(
			"/artist/panel",
			JSON.stringify({
				data: {
					effect_item_list: [
						{
							common_attr: {
								id: catalogResourceId,
								...(catalogResourceId !== resourceId
									? { third_resource_id_str: resourceId }
									: {}),
								md5: packageHash,
							},
						},
					],
				},
			}),
			"2026-08-12 12:00:00"
		);
	database.close();
	return {
		databaseRoot,
		packageHash,
		recoveryRoot: path.join(root, "qcut-recovery"),
		resourceId,
	};
}

afterEach(async () => {
	await Promise.all(
		temporaryDirectories
			.splice(0)
			.map((directory) => rm(directory, { recursive: true, force: true }))
	);
});

async function writeLocalPackage({
	cacheRoot,
	resourceId,
	packageHash,
}: {
	cacheRoot: string;
	resourceId: string;
	packageHash: string;
}) {
	const packagePath = path.join(cacheRoot, "effect", resourceId, packageHash);
	await mkdir(packagePath, { recursive: true });
	await writeFile(
		path.join(packagePath, "config.json"),
		JSON.stringify({ effect: { Link: [{ type: "TextAnimation" }] } }),
		"utf8"
	);
}

describe("Jianying text resource recovery", () => {
	it("reports a package that is not on this computer as unavailable", async () => {
		const fixture = await createRecoveryFixture({
			archive: Buffer.from("missing-package"),
		});
		const result = await recoverJianyingTextResource({
			resourceId: fixture.resourceId,
			role: "animation",
			databaseRoot: fixture.databaseRoot,
			recoveryRoot: fixture.recoveryRoot,
		});

		expect(result).toMatchObject({
			state: "unavailable",
			reason: "not-local",
		});
	});

	it("repairs an invalid package already occupying the recovery destination", async () => {
		const fixture = await createRecoveryFixture({
			archive: Buffer.from("replacement-jianying-package"),
		});
		const sourceCacheRoot = path.join(
			path.dirname(fixture.databaseRoot),
			"Cache"
		);
		await writeLocalPackage({ ...fixture, cacheRoot: sourceCacheRoot });
		const destination = path.join(
			fixture.recoveryRoot,
			"effect",
			fixture.resourceId,
			fixture.packageHash
		);
		await mkdir(destination, { recursive: true });
		await writeFile(
			path.join(destination, "config.json"),
			JSON.stringify({ effect: { Link: [{ type: "UnrelatedEffect" }] } }),
			"utf8"
		);

		const result = await recoverJianyingTextResource({
			resourceId: fixture.resourceId,
			role: "animation",
			databaseRoot: fixture.databaseRoot,
			recoveryRoot: fixture.recoveryRoot,
			sourceCacheRoots: [sourceCacheRoot],
		});

		expect(result.state).toBe("recovered");
		expect(
			JSON.parse(await readFile(path.join(destination, "config.json"), "utf8"))
		).toMatchObject({ effect: { Link: [{ type: "TextAnimation" }] } });
	});

	it("relocates an aliased local package so reopened projects survive cache cleanup", async () => {
		const archive = Buffer.from("locally-cached-aliased-package");
		const legacyResourceId = "7021831463867781662";
		const catalogResourceId = "7426685437122497827";
		const fixture = await createRecoveryFixture({
			archive,
			catalogResourceId,
			resourceId: legacyResourceId,
		});
		const sourceCacheRoot = path.join(
			path.dirname(fixture.databaseRoot),
			"Cache"
		);
		const sourcePackagePath = path.join(
			sourceCacheRoot,
			"effect",
			catalogResourceId,
			fixture.packageHash
		);
		await mkdir(sourcePackagePath, { recursive: true });
		await writeFile(
			path.join(sourcePackagePath, "config.json"),
			JSON.stringify({ effect: { Link: [{ type: "InfoSticker" }] } }),
			"utf8"
		);

		const recovered = await recoverJianyingTextResource({
			resourceId: legacyResourceId,
			role: "animation",
			databaseRoot: fixture.databaseRoot,
			recoveryRoot: fixture.recoveryRoot,
			sourceCacheRoots: [sourceCacheRoot],
		});

		expect(recovered).toMatchObject({
			resourceId: legacyResourceId,
			state: "recovered",
			packageHash: fixture.packageHash,
		});
		await rm(sourceCacheRoot, { recursive: true, force: true });

		const reopened = await recoverJianyingTextResource({
			resourceId: legacyResourceId,
			role: "animation",
			databaseRoot: fixture.databaseRoot,
			recoveryRoot: fixture.recoveryRoot,
			sourceCacheRoots: [sourceCacheRoot],
		});

		expect(reopened.state).toBe("already-ready");
		expect(reopened.packagePath).toBe(recovered.packagePath);
	});

	it("relocates a configless cached font by matching its package hash", async () => {
		const archive = Buffer.from("catalog-font-package");
		const currentResourceId = "7030677248797577765";
		const fixture = await createRecoveryFixture({
			archive,
			resourceId: currentResourceId,
		});
		const sourceCacheRoot = path.join(
			path.dirname(fixture.databaseRoot),
			"Cache"
		);
		const sourcePackagePath = path.join(
			sourceCacheRoot,
			"effect",
			"1441466",
			fixture.packageHash
		);
		await mkdir(sourcePackagePath, { recursive: true });
		await writeFile(
			path.join(sourcePackagePath, "GalleryModern.otf"),
			Buffer.from("OTTOsynthetic-font")
		);

		const recovered = await recoverJianyingTextResource({
			resourceId: currentResourceId,
			role: "font",
			databaseRoot: fixture.databaseRoot,
			recoveryRoot: fixture.recoveryRoot,
			sourceCacheRoots: [sourceCacheRoot],
		});

		expect(recovered).toMatchObject({
			resourceId: currentResourceId,
			state: "recovered",
			packageHash: fixture.packageHash,
		});
		if (!recovered.packagePath) {
			throw new Error("Recovered font package path is missing");
		}
		expect(
			await readFile(
				path.join(recovered.packagePath, "GalleryModern.otf"),
				"utf8"
			)
		).toBe("OTTOsynthetic-font");
	});

	it("recovers a legacy font from local draft metadata when the catalog card is gone", async () => {
		const fixture = await createRecoveryFixture({
			archive: Buffer.from("unrelated-catalog-package"),
			resourceId: "7999999999999999999",
		});
		const sourceCacheRoot = path.join(
			path.dirname(fixture.databaseRoot),
			"Cache"
		);
		const currentFontId = "7209944750529450553";
		const fontPackageHash = "b9b8c6fb5242b7d8920ad8795d926d5b";
		const fontPackagePath = path.join(
			sourceCacheRoot,
			"effect",
			"10608864",
			fontPackageHash
		);
		const metadataPackagePath = path.join(
			sourceCacheRoot,
			"artistEffect",
			"7212166583127379258",
			"176afb95160716dbb2b6497fa2afd5dd"
		);
		await Promise.all([
			mkdir(fontPackagePath, { recursive: true }),
			mkdir(metadataPackagePath, { recursive: true }),
		]);
		await Promise.all([
			writeFile(
				path.join(fontPackagePath, "config.json"),
				JSON.stringify({ effect: { Link: [{ type: "InfoSticker" }] } }),
				"utf8"
			),
			writeFile(
				path.join(fontPackagePath, "NewYork.otf"),
				Buffer.from("OTTOsynthetic-new-york")
			),
			writeFile(
				path.join(metadataPackagePath, "content.json"),
				JSON.stringify({
					materials: {
						text_templates: [
							{
								resources: [
									{
										panel: "fonts",
										path: `text/${fontPackageHash}/NewYork.otf`,
										resource_id: currentFontId,
									},
								],
							},
						],
					},
				}),
				"utf8"
			),
		]);

		const recovered = await recoverJianyingTextResource({
			resourceId: currentFontId,
			role: "font",
			databaseRoot: fixture.databaseRoot,
			recoveryRoot: fixture.recoveryRoot,
			sourceCacheRoots: [sourceCacheRoot],
		});

		expect(recovered).toMatchObject({
			resourceId: currentFontId,
			state: "recovered",
			packageHash: fontPackageHash,
		});
	});

	it("recovers a dependency batch and deduplicates repeated requests", async () => {
		const fixture = await createRecoveryFixture({
			archive: Buffer.from("batched-jianying-package"),
		});
		const sourceCacheRoot = path.join(
			path.dirname(fixture.databaseRoot),
			"Cache"
		);
		await writeLocalPackage({ ...fixture, cacheRoot: sourceCacheRoot });

		const results = await recoverJianyingTextResources({
			databaseRoot: fixture.databaseRoot,
			recoveryRoot: fixture.recoveryRoot,
			sourceCacheRoots: [sourceCacheRoot],
			requests: [
				{ resourceId: fixture.resourceId, role: "animation" },
				{ resourceId: fixture.resourceId, role: "animation" },
			],
		});

		expect(results.map(({ state }) => state)).toEqual([
			"recovered",
			"recovered",
		]);
		expect(results[0]?.packagePath).toBe(results[1]?.packagePath);
	});
});
