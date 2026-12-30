/**
 * Changes a settings file that belongs to another app without risking it: the
 * original is kept next to it once, and the new version replaces the old one
 * in a single step, so a crash can never leave half a file.
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";

const BACKUP_SUFFIX = ".before-offcut";

export async function readTextFile({
	filePath,
}: {
	filePath: string;
}): Promise<string | null> {
	try {
		const text = await fs.readFile(filePath, "utf8");
		return text.replace(/^\uFEFF/, "");
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
		throw error;
	}
}

export async function replaceTextFile({
	filePath,
	before,
	after,
}: {
	filePath: string;
	/** What the change was based on; null when the file did not exist. */
	before: string | null;
	after: string;
}): Promise<void> {
	if (after === before) return;
	await fs.mkdir(path.dirname(filePath), { recursive: true });
	// A linked settings file stays a link: the file it points to is changed.
	const target =
		before === null ? filePath : await fs.realpath(filePath);
	if ((await readTextFile({ filePath: target })) !== before) {
		throw new Error(
			"The settings file was changed by another program at the same moment. Try again."
		);
	}
	if (before !== null) {
		await fs
			.copyFile(target, `${target}${BACKUP_SUFFIX}`, fs.constants.COPYFILE_EXCL)
			.catch((error: NodeJS.ErrnoException) => {
				if (error.code !== "EEXIST") throw error;
			});
	}
	const mode =
		before === null ? 0o600 : (await fs.stat(target)).mode & 0o777;
	const temporary = `${target}.${process.pid}.tmp`;
	try {
		await fs.writeFile(temporary, after, { encoding: "utf8", mode });
		await fs.rename(temporary, target);
	} catch (error) {
		await fs.rm(temporary, { force: true });
		throw error;
	}
}
