import { statSync } from "node:fs";
import * as path from "node:path";

/**
 * Finds the file a request asks for. Returns null for anything outside `root`:
 * every website open in a browser can reach this server, so it must never hand
 * out other files of this computer.
 */
export function resolveStaticFile({
	root,
	requestUrl,
}: {
	root: string;
	requestUrl: string;
}): string | null {
	try {
		const { pathname } = new URL(requestUrl, "http://localhost");
		const base = path.resolve(root);
		const file = path.resolve(
			base,
			`.${path.sep}${decodeURIComponent(pathname)}`
		);
		if (!file.startsWith(base + path.sep)) return null;
		return statSync(file).isFile() ? file : null;
	} catch {
		return null;
	}
}
