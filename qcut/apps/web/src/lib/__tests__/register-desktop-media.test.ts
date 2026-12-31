import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MediaItem } from "@/stores/media/media-store-types";
import { registerDesktopMedia } from "../media/register-desktop-media";

const mocks = vi.hoisted(() => ({
	isElectron: true,
	claudeAvailable: true,
	info: vi.fn(),
	importMedia: vi.fn(),
	saveMedia: vi.fn(),
}));

vi.mock("@qcut/platform-core", () => ({
	platform: () => ({
		isElectron: mocks.isElectron,
		...(mocks.claudeAvailable
			? { claude: { media: { info: mocks.info } } }
			: {}),
		mediaImport: { import: mocks.importMedia, save: mocks.saveMedia },
	}),
}));

const item: MediaItem = {
	id: "stable-video-id",
	name: "talk.mp4",
	type: "video",
	file: new File(["video"], "talk.mp4", { type: "video/mp4" }),
	localPath: "/tmp/talk.mp4",
	url: "blob:preview",
};

beforeEach(() => {
	mocks.saveMedia.mockReset().mockResolvedValue({ success: true });
	mocks.isElectron = true;
	mocks.claudeAvailable = true;
	mocks.info.mockReset().mockResolvedValue(null);
	mocks.importMedia.mockReset().mockResolvedValue({
		success: true,
		targetPath: "/project/media/imported/stable-video-id.mp4",
	});
});

describe("desktop video registration", () => {
	it("copies the temporary video under the same project/media identity", async () => {
		const result = await registerDesktopMedia({
			projectId: "project",
			mediaItem: item,
		});
		expect(mocks.info).toHaveBeenCalledWith("project", item.id);
		expect(mocks.importMedia).toHaveBeenCalledWith({
			projectId: "project",
			mediaId: item.id,
			sourcePath: item.localPath,
			preferSymlink: false,
		});
		expect(result).toEqual({
			...item,
			localPath: "/project/media/imported/stable-video-id.mp4",
			isLocalFile: true,
		});
		expect(item.localPath).toBe("/tmp/talk.mp4");
	});

	it("waits for registration before exposing a successful result", async () => {
		let finish:
			| ((value: { success: boolean; targetPath: string }) => void)
			| undefined;
		mocks.importMedia.mockImplementation(
			() =>
				new Promise((resolve) => {
					finish = resolve;
				})
		);
		let settled = false;
		const pending = registerDesktopMedia({
			projectId: "project",
			mediaItem: item,
		}).then((value) => {
			settled = true;
			return value;
		});
		await Promise.resolve();
		expect(settled).toBe(false);
		expect(finish).toBeDefined();
		finish?.({ success: true, targetPath: "/project/copy.mp4" });
		await expect(pending).resolves.toMatchObject({
			localPath: "/project/copy.mp4",
		});
	});

	it("fails closed when the media lookup bridge is unavailable", async () => {
		mocks.claudeAvailable = false;
		await expect(
			registerDesktopMedia({ projectId: "project", mediaItem: item })
		).rejects.toThrow("media lookup bridge is unavailable");
		expect(mocks.info).not.toHaveBeenCalled();
		expect(mocks.importMedia).not.toHaveBeenCalled();
	});

	it("does not reimport an already registered target onto itself", async () => {
		mocks.info.mockResolvedValue({ path: item.localPath });
		await expect(
			registerDesktopMedia({ projectId: "project", mediaItem: item })
		).resolves.toBe(item);
		expect(mocks.importMedia).not.toHaveBeenCalled();
	});

	it("queries the current project and preserves non-ASCII source paths", async () => {
		const localPath = "/tmp/中文 口播.mp4";
		await registerDesktopMedia({
			projectId: "second-project",
			mediaItem: { ...item, localPath },
		});
		expect(mocks.info).toHaveBeenCalledWith("second-project", item.id);
		expect(mocks.importMedia).toHaveBeenCalledWith(
			expect.objectContaining({
				projectId: "second-project",
				mediaId: item.id,
				sourcePath: localPath,
			})
		);
	});

	it.each([
		{ success: false, error: "Source file missing" },
		{ success: true, targetPath: "" },
	])("rejects incomplete imports %j", async (result) => {
		mocks.importMedia.mockResolvedValue(result);
		await expect(
			registerDesktopMedia({ projectId: "project", mediaItem: item })
		).rejects.toThrow();
	});

	it("propagates IPC failures without pretending the video is registered", async () => {
		mocks.importMedia.mockRejectedValue(new Error("Permission denied"));
		await expect(
			registerDesktopMedia({ projectId: "project", mediaItem: item })
		).rejects.toThrow("Permission denied");
	});

	it("leaves web imports alone", async () => {
		mocks.isElectron = false;
		await expect(
			registerDesktopMedia({ projectId: "project", mediaItem: item })
		).resolves.toBe(item);
		expect(mocks.info).not.toHaveBeenCalled();
		expect(mocks.importMedia).not.toHaveBeenCalled();
	});

	it.each([
		{ ...item, type: "image" as const },
		{ ...item, localPath: undefined },
	])("preserves imports outside the local-video path", async (mediaItem) => {
		await expect(
			registerDesktopMedia({ projectId: "project", mediaItem })
		).resolves.toBe(mediaItem);
		expect(mocks.importMedia).not.toHaveBeenCalled();
	});
});

describe("desktop copy of sounds and pictures", () => {
	const recording: MediaItem = {
		id: "take",
		name: "Voice-over 1.wav",
		type: "audio",
		file: new File(["sound"], "Voice-over 1.wav", { type: "audio/wav" }),
	};
	const register = () =>
		registerDesktopMedia({ projectId: "project", mediaItem: recording });

	it("writes a recording into the project folder", async () => {
		await expect(register()).resolves.toBe(recording);
		expect(mocks.saveMedia).toHaveBeenCalledWith({
			projectId: "project",
			mediaId: "take",
			fileName: "Voice-over 1.wav",
			data: expect.anything(),
		});
		const [{ data }] = mocks.saveMedia.mock.calls[0];
		expect(new TextDecoder().decode(data)).toBe("sound");
	});

	it("does not write a file the project already has", async () => {
		mocks.info.mockResolvedValue({ path: "/project/media/imported/take.wav" });
		await register();
		expect(mocks.saveMedia).not.toHaveBeenCalled();
	});

	it("still imports when the copy fails", async () => {
		mocks.saveMedia.mockResolvedValue({ success: false, error: "disk full" });
		await expect(register()).resolves.toBe(recording);
	});
});
