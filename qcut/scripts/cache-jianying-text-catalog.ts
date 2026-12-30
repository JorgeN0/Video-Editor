import { verifyQCutJianyingTextCatalogCache } from "../electron/jianying-text/jianying-text-private-catalog-cache.js";
import { ensureQCutJianyingTextPrivateArchive } from "../electron/jianying-text/jianying-text-private-archive.js";

async function main() {
	const archive = await ensureQCutJianyingTextPrivateArchive();
	const verification = await verifyQCutJianyingTextCatalogCache({ archive });
	process.stdout.write(`${JSON.stringify(verification, null, 2)}\n`);
	if (!verification.complete) process.exitCode = 1;
}

void main().catch((cause: unknown) => {
	process.stderr.write(
		`${cause instanceof Error ? cause.stack : String(cause)}\n`
	);
	process.exitCode = 1;
});
