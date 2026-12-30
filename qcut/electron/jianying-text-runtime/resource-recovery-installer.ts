import { randomUUID } from "node:crypto";
import {
	type FileHandle,
	cp,
	lstat,
	mkdir,
	open,
	realpath,
	rename,
	rm,
	unlink,
} from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import type {
	JianyingTextResourceRecoveryFailureReason,
	JianyingTextRuntimeDependencyRole,
} from "./jianying-text-runtime-contract.js";
import {
	asJianyingRecord,
	readBoundedJianyingTextJson,
} from "../jianying-text/jianying-text-package-metadata.js";
import type { JianyingTextResourceCatalogCandidate } from "./resource-catalog.js";
import { findJianyingPackageFontFile } from "./package-font-files.js";

const INSTALL_LOCK_TIMEOUT_MS = 180_000;
const INSTALL_LOCK_STALE_MS = 10 * 60_000;
const INSTALL_LOCK_RETRY_MS = 50;
export const JIANYING_PRIVATE_CATALOG_ARCHIVE_FILE_NAME = "catalog-package.zip";

interface ResourceInstallLock {
	device: string;
	handle: FileHandle;
	inode: string;
	lockPath: string;
}

export interface JianyingTextResourceRecoveryResult {
	resourceId: string;
	state: "already-ready" | "recovered" | "unavailable";
	packageHash?: string;
	packagePath?: string;
	reason?: Exclude<
		JianyingTextResourceRecoveryFailureReason,
		"recovery-disabled"
	>;
}

function packageSupportsRole({
	config,
	role,
}: {
	config: unknown;
	role: JianyingTextRuntimeDependencyRole;
}) {
	const links = asJianyingRecord(asJianyingRecord(config)?.effect)?.Link;
	if (!Array.isArray(links)) return false;
	const linkTypes = new Set(
		links.flatMap((link) => {
			const type = asJianyingRecord(link)?.type;
			return typeof type === "string" ? [type] : [];
		})
	);
	if (role === "animation") {
		return linkTypes.has("InfoSticker") || linkTypes.has("TextAnimation");
	}
	if (role === "effect-style") return linkTypes.has("TextStyle");
	if (role === "font") return false;
	return linkTypes.has("InfoSticker") || linkTypes.has("ScriptInfoSticker");
}

async function isReadyPackage({
	packagePath,
	role,
}: {
	packagePath: string;
	role: JianyingTextRuntimeDependencyRole;
}) {
	try {
		const metadata = await lstat(packagePath);
		if (!metadata.isDirectory()) return false;
		if (role === "font") {
			return Boolean(await findJianyingPackageFontFile({ packagePath }));
		}
		const config = await readBoundedJianyingTextJson({
			filePath: path.join(packagePath, "config.json"),
		});
		return packageSupportsRole({ config, role });
	} catch {
		return false;
	}
}

function nodeErrorCode({ error }: { error: unknown }) {
	return error && typeof error === "object" && "code" in error
		? String(error.code)
		: undefined;
}

async function discardStaleInstallLock({ lockPath }: { lockPath: string }) {
	try {
		const existing = await lstat(lockPath, { bigint: true });
		if (Date.now() - Number(existing.mtimeMs) < INSTALL_LOCK_STALE_MS) {
			return false;
		}
		const current = await lstat(lockPath, { bigint: true });
		if (current.dev !== existing.dev || current.ino !== existing.ino)
			return false;
		await unlink(lockPath);
		return true;
	} catch (error) {
		if (nodeErrorCode({ error }) === "ENOENT") return true;
		throw error;
	}
}

async function acquireInstallLock({
	deadline,
	lockPath,
}: {
	deadline: number;
	lockPath: string;
}): Promise<ResourceInstallLock> {
	let handle: FileHandle;
	try {
		handle = await open(lockPath, "wx", 0o600);
	} catch (error) {
		if (nodeErrorCode({ error }) !== "EEXIST") throw error;
		if (await discardStaleInstallLock({ lockPath })) {
			return acquireInstallLock({ deadline, lockPath });
		}
		if (Date.now() >= deadline) {
			throw new Error(`Timed out acquiring Jianying install lock: ${lockPath}`);
		}
		await delay(INSTALL_LOCK_RETRY_MS);
		return acquireInstallLock({ deadline, lockPath });
	}
	try {
		await handle.writeFile(
			JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() })
		);
		await handle.sync();
		const identity = await handle.stat({ bigint: true });
		return {
			device: identity.dev.toString(),
			handle,
			inode: identity.ino.toString(),
			lockPath,
		};
	} catch (error) {
		await handle.close().catch(() => undefined);
		await unlink(lockPath).catch(() => undefined);
		throw error;
	}
}

async function releaseInstallLock({ lock }: { lock: ResourceInstallLock }) {
	await lock.handle.close();
	try {
		const current = await lstat(lock.lockPath, { bigint: true });
		if (
			current.dev.toString() !== lock.device ||
			current.ino.toString() !== lock.inode
		) {
			return;
		}
		await unlink(lock.lockPath);
	} catch (error) {
		if (nodeErrorCode({ error }) !== "ENOENT") throw error;
	}
}

function recoveryContainer({
	role,
}: {
	role: JianyingTextRuntimeDependencyRole;
}) {
	return role === "animation" ? "effect" : "artistEffect";
}

async function installStagedPackage({
	destination,
	role,
	stagedPath,
}: {
	destination: string;
	role: JianyingTextRuntimeDependencyRole;
	stagedPath: string;
}) {
	try {
		await rename(stagedPath, destination);
	} catch (cause) {
		if (await isReadyPackage({ packagePath: destination, role })) return;
		await rm(destination, { recursive: true, force: true });
		await rename(stagedPath, destination).catch(() => {
			throw cause;
		});
	}
}

async function copyLocalPackage({
	destination,
	source,
}: {
	destination: string;
	source: string;
}) {
	const sourceRoot = await realpath(source);
	await cp(sourceRoot, destination, {
		errorOnExist: true,
		force: false,
		recursive: true,
		filter: async (sourcePath) => {
			const metadata = await lstat(sourcePath);
			if (metadata.isSymbolicLink()) {
				throw new Error("Jianying local package contains a symbolic link");
			}
			return true;
		},
	});
}

async function installLocalPackage({
	destination,
	resourceDirectory,
	role,
	sourcePackagePaths,
}: {
	destination: string;
	resourceDirectory: string;
	role: JianyingTextRuntimeDependencyRole;
	sourcePackagePaths: string[];
}) {
	const sourceChecks = await Promise.all(
		sourcePackagePaths.map(async (source) => ({
			ready: await isReadyPackage({ packagePath: source, role }),
			source,
		}))
	);
	const source = sourceChecks.find(({ ready }) => ready)?.source;
	if (!source) return false;
	const stagedPath = path.join(
		resourceDirectory,
		`.local-${path.basename(destination)}-${randomUUID()}`
	);
	try {
		await copyLocalPackage({ destination: stagedPath, source });
		await installStagedPackage({ destination, role, stagedPath });
		return await isReadyPackage({ packagePath: destination, role });
	} catch {
		return false;
	} finally {
		await rm(stagedPath, { recursive: true, force: true });
	}
}

export async function installJianyingTextCatalogCandidate({
	candidate,
	recoveryRoot,
	role,
	sourcePackagePaths = [],
}: {
	candidate: JianyingTextResourceCatalogCandidate;
	recoveryRoot: string;
	role: JianyingTextRuntimeDependencyRole;
	sourcePackagePaths?: string[];
}): Promise<JianyingTextResourceRecoveryResult> {
	const resourceDirectory = path.join(
		recoveryRoot,
		recoveryContainer({ role }),
		candidate.resourceId
	);
	const destination = path.join(resourceDirectory, candidate.packageHash);
	await mkdir(resourceDirectory, { recursive: true });
	const lock = await acquireInstallLock({
		deadline: Date.now() + INSTALL_LOCK_TIMEOUT_MS,
		lockPath: `${destination}.lock`,
	});
	try {
		if (await isReadyPackage({ packagePath: destination, role })) {
			return {
				resourceId: candidate.resourceId,
				state: "already-ready",
				packageHash: candidate.packageHash,
				packagePath: await realpath(destination),
			};
		}
		await rm(destination, { recursive: true, force: true });
		if (
			await installLocalPackage({
				destination,
				resourceDirectory,
				role,
				sourcePackagePaths,
			})
		) {
			return {
				resourceId: candidate.resourceId,
				state: "recovered",
				packageHash: candidate.packageHash,
				packagePath: await realpath(destination),
			};
		}
		return {
			resourceId: candidate.resourceId,
			state: "unavailable",
			reason: "not-local",
		};
	} finally {
		await releaseInstallLock({ lock });
	}
}
