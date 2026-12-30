// @vitest-environment node
import { createHash } from "node:crypto";
import {
	mkdtemp,
	mkdir,
	readdir,
	readFile,
	rename,
	rm,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { install } from "../model-manager/cache";

vi.mock("node:fs/promises", async (importOriginal) => {
	const fs = await importOriginal<typeof import("node:fs/promises")>();
	return { ...fs, rename: vi.fn(fs.rename) };
});

const data = Buffer.from("synthetic model");
const asset = {
	name: "fake.bin",
	tag: "test",
	sha256: createHash("sha256").update(data).digest("hex"),
	bytes: data.length,
};
let cache: string;
beforeEach(async () => {
	cache = await mkdtemp(path.join(tmpdir(), "model-cancel-"));
});
afterEach(async () => {
	vi.restoreAllMocks();
	vi.mocked(rename).mockClear();
	await rm(cache, { recursive: true, force: true });
});

function fixture() {
	const source = { cache, archives: path.join(cache, "local") };
	const root = path.join(cache, "packs", "demo");
	const entries = [{ ...asset, id: "demo", asset: asset.name, member: "" }];
	return { source, request: { root, entries, assets: [asset], source } };
}

async function writeArchive() {
	const release = path.join(cache, "local", asset.tag);
	await mkdir(release, { recursive: true });
	await writeFile(path.join(release, asset.name), data);
}

describe("cancelling managed filter setup", () => {
	it("restores the previous folder if cancelled during the final swap", async () => {
		const { request, source } = fixture();
		const controller = new AbortController();
		const file = path.join(request.root, asset.name);
		await writeArchive();
		await mkdir(request.root, { recursive: true });
		await writeFile(file, "previous");
		const fs =
			await vi.importActual<typeof import("node:fs/promises")>(
				"node:fs/promises"
			);
		vi.mocked(rename).mockImplementationOnce(async (from, to) => {
			await fs.rename(from, to);
			controller.abort();
		});
		await expect(
			install({
				...request,
				source: { ...source, signal: controller.signal },
			})
		).rejects.toMatchObject({ name: "AbortError" });
		expect(controller.signal.aborted).toBe(true);
		expect(await readFile(file, "utf8")).toBe("previous");
		expect(await readdir(path.dirname(request.root))).toEqual(["demo"]);
	});

	it("keeps a shared install alive for the other caller", async () => {
		const { request, source } = fixture();
		await writeArchive();
		const fs =
			await vi.importActual<typeof import("node:fs/promises")>(
				"node:fs/promises"
			);
		let release!: () => void;
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		vi.mocked(rename).mockImplementationOnce(async (from, to) => {
			await gate;
			await fs.rename(from, to);
		});
		const setup = ({ signal }: { signal: AbortSignal }) =>
			install({ ...request, source: { ...source, signal } });
		const owner = new AbortController();
		const waiter = new AbortController();
		const registered = vi.spyOn(waiter.signal, "addEventListener");
		const first = setup(owner);
		await vi.waitFor(() => expect(rename).toHaveBeenCalled(), {
			timeout: 3000,
		});
		const second = setup(waiter);
		await vi.waitFor(() => expect(registered).toHaveBeenCalled(), {
			timeout: 3000,
		});
		owner.abort();
		await expect(first).rejects.toBe(owner.signal.reason);
		release();
		await second;
		expect(await readFile(path.join(request.root, asset.name))).toEqual(data);
	});
});
