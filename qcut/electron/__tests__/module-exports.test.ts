// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SKIPPED = new Set(["node_modules", "__tests__", "resources"]);

function sources({ folder }: { folder: string }): string[] {
	return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
		const file = join(folder, entry.name);
		if (SKIPPED.has(entry.name)) return [];
		if (entry.isDirectory()) return sources({ folder: file });
		return entry.name.endsWith(".ts") ? [file] : [];
	});
}

describe("module.exports lists", () => {
	// Assigning module.exports hides every export it leaves out, and only in
	// the built app: the tests load the sources as modules and never notice.
	it("leave out no export", () => {
		const hidden = sources({ folder: join(process.cwd(), "electron") }).flatMap(
			(file) => {
				const source = readFileSync(file, "utf8");
				const list = /module\.exports\s*=\s*\{([\s\S]*?)\}/.exec(source)?.[1];
				if (list === undefined) return [];
				const listed = new Set(list.match(/\w+/g));
				return [
					...source.matchAll(
						/^export (?:async )?(?:function|const|class|let) (\w+)/gm
					),
				]
					.filter(([, name]) => !listed.has(name))
					.map(([, name]) => `${file}: ${name}`);
			}
		);
		expect(hidden).toEqual([]);
	});
});
