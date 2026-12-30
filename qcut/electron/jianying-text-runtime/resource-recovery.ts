import path from "node:path";
import type { JianyingTextRuntimeDependencyRole } from "./jianying-text-runtime-contract.js";
import { getQCutJianyingTextPrivateArchiveRoot } from "../jianying-text/jianying-text-private-archive.js";
import { findJianyingCachedFontPackageHashes } from "./font-alias-index.js";
import { findJianyingLocalPackagesByHash } from "./local-package-index.js";
import {
	findJianyingTextResourceCatalogCandidates,
	type JianyingTextResourceCatalogCandidate,
} from "./resource-catalog.js";
import {
	installJianyingTextCatalogCandidate,
	type JianyingTextResourceRecoveryResult,
} from "./resource-recovery-installer.js";

export type { JianyingTextResourceRecoveryResult };

export interface JianyingTextResourceRecoveryRequest {
	resourceId: string;
	role: JianyingTextRuntimeDependencyRole;
	expectedPackageHash?: string;
}

const pendingRecoveries = new Map<
	string,
	Promise<JianyingTextResourceRecoveryResult>
>();

export function getJianyingTextRecoveryCacheRoot() {
	return (
		process.env.QCUT_JIANYING_TEXT_RECOVERY_ROOT ??
		path.join(
			getQCutJianyingTextPrivateArchiveRoot(),
			"Cache",
			"recovered-resources"
		)
	);
}

async function recoverResourceFromCatalog({
	candidates,
	recoveryRoot,
	request,
	sourceCacheRoots,
}: {
	candidates: JianyingTextResourceCatalogCandidate[];
	recoveryRoot: string;
	request: JianyingTextResourceRecoveryRequest;
	sourceCacheRoots: string[];
}) {
	const matchingCandidates = candidates.filter(
		({ packageHash }) =>
			!request.expectedPackageHash ||
			packageHash === request.expectedPackageHash.toLowerCase()
	);
	const localFontHashes =
		request.role === "font"
			? await findJianyingCachedFontPackageHashes({
					cacheRoots: sourceCacheRoots,
					resourceId: request.resourceId,
				})
			: [];
	const candidateHashes = new Set(
		matchingCandidates.map(({ packageHash }) => packageHash)
	);
	const localFontCandidates = localFontHashes.flatMap((packageHash) =>
		candidateHashes.has(packageHash) ||
		(request.expectedPackageHash &&
			packageHash !== request.expectedPackageHash.toLowerCase())
			? []
			: [
					{
						resourceId: request.resourceId,
						packageHash,
						timestamp: "local-cache-metadata",
					} satisfies JianyingTextResourceCatalogCandidate,
				]
	);
	const recoveryCandidates = [...matchingCandidates, ...localFontCandidates];
	if (recoveryCandidates.length === 0) {
		return {
			resourceId: request.resourceId,
			state: "unavailable",
			reason:
				candidates.length > 0 && request.expectedPackageHash
					? "hash-mismatch"
					: "catalog-missing",
		} satisfies JianyingTextResourceRecoveryResult;
	}
	for (const candidate of recoveryCandidates) {
		const sourcePackagePaths = await localCatalogPackagePaths({
			candidate,
			role: request.role,
			sourceCacheRoots,
		});
		const result = await installJianyingTextCatalogCandidate({
			candidate,
			recoveryRoot,
			role: request.role,
			sourcePackagePaths,
		});
		if (result.state !== "unavailable") return result;
	}
	return {
		resourceId: request.resourceId,
		state: "unavailable",
		reason: "not-local",
	} satisfies JianyingTextResourceRecoveryResult;
}

async function localCatalogPackagePaths({
	candidate,
	role,
	sourceCacheRoots,
}: {
	candidate: JianyingTextResourceCatalogCandidate;
	role: JianyingTextRuntimeDependencyRole;
	sourceCacheRoots: string[];
}) {
	const resourceIds = Array.from(
		new Set([candidate.catalogResourceId, candidate.resourceId].filter(Boolean))
	) as string[];
	const containers =
		role === "animation"
			? ["effect"]
			: role === "effect-style"
				? ["artistEffect", "effect"]
				: role === "font"
					? ["artistEffect", "effect"]
					: ["effect", "artistEffect"];
	const directPaths = sourceCacheRoots.flatMap((cacheRoot) =>
		containers.flatMap((container) =>
			resourceIds.map((resourceId) =>
				path.join(cacheRoot, container, resourceId, candidate.packageHash)
			)
		)
	);
	const aliasedPaths = await findJianyingLocalPackagesByHash({
		cacheRoots: sourceCacheRoots,
		containers,
		packageHash: candidate.packageHash,
	});
	return Array.from(new Set([...directPaths, ...aliasedPaths]));
}

function recoveryKey({
	recoveryRoot,
	request,
	sourceCacheRoots,
}: {
	recoveryRoot: string;
	request: JianyingTextResourceRecoveryRequest;
	sourceCacheRoots: string[];
}) {
	return [
		recoveryRoot,
		...sourceCacheRoots.slice().sort(),
		request.role,
		request.resourceId,
		request.expectedPackageHash?.toLowerCase() ?? "latest",
	].join("\0");
}

export async function recoverJianyingTextResources({
	databaseRoot,
	recoveryRoot = getJianyingTextRecoveryCacheRoot(),
	requests,
	sourceCacheRoots = [],
}: {
	databaseRoot: string;
	recoveryRoot?: string;
	requests: JianyingTextResourceRecoveryRequest[];
	sourceCacheRoots?: string[];
}) {
	if (requests.length === 0) return [];
	const requestsNeedingCatalog = requests.filter(
		(request) =>
			!pendingRecoveries.has(
				recoveryKey({ recoveryRoot, request, sourceCacheRoots })
			)
	);
	const catalog = await findJianyingTextResourceCatalogCandidates({
		resourceIds: requestsNeedingCatalog.map(({ resourceId }) => resourceId),
		databaseRoot,
	});
	return Promise.all(
		requests.map((request) => {
			const key = recoveryKey({ recoveryRoot, request, sourceCacheRoots });
			const pending = pendingRecoveries.get(key);
			if (pending) return pending;
			const recovery = recoverResourceFromCatalog({
				candidates: catalog.get(request.resourceId) ?? [],
				recoveryRoot,
				request,
				sourceCacheRoots,
			}).finally(() => pendingRecoveries.delete(key));
			pendingRecoveries.set(key, recovery);
			return recovery;
		})
	);
}

export function recoverJianyingTextResource({
	databaseRoot,
	expectedPackageHash,
	recoveryRoot = getJianyingTextRecoveryCacheRoot(),
	resourceId,
	role,
	sourceCacheRoots = [],
}: {
	databaseRoot: string;
	expectedPackageHash?: string;
	recoveryRoot?: string;
	resourceId: string;
	role: JianyingTextRuntimeDependencyRole;
	sourceCacheRoots?: string[];
}) {
	return recoverJianyingTextResources({
		databaseRoot,
		recoveryRoot,
		requests: [{ resourceId, role, expectedPackageHash }],
		sourceCacheRoots,
	}).then(([result]) => {
		if (!result) {
			throw new Error("Jianying resource recovery returned no result");
		}
		return result;
	});
}
