import { lstat } from "node:fs/promises";
import path from "node:path";
import { mapWithConcurrency } from "../lib/map-with-concurrency.js";
import { listJianyingTextAnimationCatalogCandidates } from "./jianying-text-animation-lab-catalog.js";
import { listJianyingFlowerCatalogPackageReferences } from "./jianying-flower-resource-metadata.js";
import type { QCutJianyingTextPrivateArchive } from "./jianying-text-private-archive.js";
import { JIANYING_PRIVATE_CATALOG_ARCHIVE_FILE_NAME } from "../jianying-text-runtime/resource-recovery-installer.js";
import { calculateJianyingResourceArchiveMd5 } from "../jianying-text-runtime/resource-recovery-archive.js";

interface CatalogPackageReference {
	resourceId: string;
	packageHash: string;
}

export interface JianyingPrivateCatalogVerificationTarget {
	catalogEntries: number;
	exactDirectories: number;
	extractedPackages: number;
	rawArchives: number;
	missing: number;
	invalid: number;
	hashMismatches: number;
}

export interface JianyingPrivateCatalogVerification {
	verifiedAt: string;
	archiveRoot: string;
	styles: JianyingPrivateCatalogVerificationTarget;
	animations: JianyingPrivateCatalogVerificationTarget;
	complete: boolean;
}

function deduplicateReferences<Reference extends CatalogPackageReference>({
	references,
}: {
	references: Reference[];
}) {
	const seen = new Set<string>();
	return references.filter(({ packageHash, resourceId }) => {
		const key = `${resourceId}/${packageHash}`;
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}

async function isCachedDirectory({ directory }: { directory: string }) {
	try {
		return (await lstat(directory)).isDirectory();
	} catch {
		return false;
	}
}

async function isCachedFile({ filePath }: { filePath: string }) {
	try {
		const metadata = await lstat(filePath);
		return metadata.isFile() && metadata.size > 0;
	} catch {
		return false;
	}
}

async function verifyCatalogReference({
	archive,
	container,
	reference,
}: {
	archive: QCutJianyingTextPrivateArchive;
	container: "artistEffect" | "effect";
	reference: CatalogPackageReference;
}) {
	const packagePath = path.join(
		archive.cacheRoot,
		container,
		reference.resourceId,
		reference.packageHash
	);
	if (!(await isCachedDirectory({ directory: packagePath }))) {
		return { kind: "missing" as const };
	}
	if (await isCachedFile({ filePath: path.join(packagePath, "config.json") })) {
		return { kind: "extracted" as const };
	}
	if (
		container === "artistEffect" &&
		(await isCachedFile({
			filePath: path.join(packagePath, "effectStyle.json"),
		}))
	) {
		return { kind: "extracted" as const };
	}
	const rawArchivePath = path.join(
		packagePath,
		JIANYING_PRIVATE_CATALOG_ARCHIVE_FILE_NAME
	);
	if (!(await isCachedFile({ filePath: rawArchivePath }))) {
		return { kind: "invalid" as const };
	}
	const archiveHash = await calculateJianyingResourceArchiveMd5({
		filePath: rawArchivePath,
	});
	return archiveHash === reference.packageHash
		? { kind: "raw" as const }
		: { kind: "hash-mismatch" as const };
}

async function verifyTarget({
	archive,
	container,
	references,
}: {
	archive: QCutJianyingTextPrivateArchive;
	container: "artistEffect" | "effect";
	references: CatalogPackageReference[];
}): Promise<JianyingPrivateCatalogVerificationTarget> {
	const uniqueReferences = deduplicateReferences({ references });
	const results = await mapWithConcurrency({
		items: uniqueReferences,
		limit: 16,
		task: ({ item: reference }) =>
			verifyCatalogReference({ archive, container, reference }),
	});
	return {
		catalogEntries: uniqueReferences.length,
		exactDirectories: results.filter(({ kind }) => kind !== "missing").length,
		extractedPackages: results.filter(({ kind }) => kind === "extracted")
			.length,
		rawArchives: results.filter(({ kind }) => kind === "raw").length,
		missing: results.filter(({ kind }) => kind === "missing").length,
		invalid: results.filter(({ kind }) => kind === "invalid").length,
		hashMismatches: results.filter(({ kind }) => kind === "hash-mismatch")
			.length,
	};
}

export async function verifyQCutJianyingTextCatalogCache({
	archive,
}: {
	archive: QCutJianyingTextPrivateArchive;
}): Promise<JianyingPrivateCatalogVerification> {
	const [styleReferences, animationReferences] = await Promise.all([
		listJianyingFlowerCatalogPackageReferences({
			databaseRoot: archive.databaseRoot,
		}),
		listJianyingTextAnimationCatalogCandidates({
			databaseRoot: archive.databaseRoot,
		}),
	]);
	const [styles, animations] = await Promise.all([
		verifyTarget({
			archive,
			container: "artistEffect",
			references: styleReferences,
		}),
		verifyTarget({
			archive,
			container: "effect",
			references: animationReferences,
		}),
	]);
	const complete = [styles, animations].every(
		({ hashMismatches, invalid, missing }) =>
			hashMismatches === 0 && invalid === 0 && missing === 0
	);
	return {
		verifiedAt: new Date().toISOString(),
		archiveRoot: archive.archiveRoot,
		styles,
		animations,
		complete,
	};
}
