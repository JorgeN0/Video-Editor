// @vitest-environment node
import { homedir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const { getPath } = vi.hoisted(() => ({ getPath: vi.fn() }));
vi.mock("electron", () => ({ app: { getPath } }));

import {
	DOCUMENTS_FOLDER_ENV,
	getDocumentsPath,
	getProjectPath,
} from "../claude/utils/helpers";

afterEach(() => {
	getPath.mockReset();
	vi.unstubAllEnvs();
});

describe("the Documents folder", () => {
	it("asks the system in the main process", () => {
		getPath.mockReturnValue("/moved/Documents");
		vi.stubEnv(DOCUMENTS_FOLDER_ENV, "/other");
		expect(getDocumentsPath()).toBe("/moved/Documents");
	});

	it("uses the main process's answer in the processes it starts", () => {
		getPath.mockImplementation(() => {
			throw new Error("not available here");
		});
		const moved = join(homedir(), "OneDrive", "Documents");
		vi.stubEnv(DOCUMENTS_FOLDER_ENV, moved);
		expect(getDocumentsPath()).toBe(moved);
		expect(getProjectPath("p1").startsWith(join(moved, "Offcut"))).toBe(true);
	});

	it("falls back to the home folder", () => {
		getPath.mockImplementation(() => {
			throw new Error("not available here");
		});
		vi.stubEnv(DOCUMENTS_FOLDER_ENV, "");
		expect(getDocumentsPath()).toBe(join(homedir(), "Documents"));
	});
});
