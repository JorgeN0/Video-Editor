import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** False on Windows without elevation or Developer Mode. */
export const canCreateFileSymlinks = (() => {
	const directory = mkdtempSync(join(tmpdir(), "qcut-symlink-probe-"));
	try {
		writeFileSync(join(directory, "target"), "");
		symlinkSync(join(directory, "target"), join(directory, "link"), "file");
		return true;
	} catch {
		return false;
	} finally {
		rmSync(directory, { recursive: true, force: true });
	}
})();
