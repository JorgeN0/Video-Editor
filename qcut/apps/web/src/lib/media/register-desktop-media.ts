import { platform } from "@qcut/platform-core";
import { debugError } from "@/lib/debug/debug-config";
import type { MediaItem } from "@/stores/media/media-store-types";

/**
 * Puts a copy of a sound or picture in the project folder, where the desktop
 * export and the assistants look for media. The editor plays its own copy, so
 * a failure here is reported but does not stop the import.
 */
async function saveProjectCopy({
	projectId,
	mediaItem,
}: {
	projectId: string;
	mediaItem: MediaItem;
}): Promise<void> {
	if (!mediaItem.file?.size) return;
	try {
		const desktop = platform();
		if (!desktop.isElectron || !desktop.claude) return;
		const existing = await desktop.claude.media.info(projectId, mediaItem.id);
		if (existing) return;
		const result = await desktop.mediaImport.save({
			projectId,
			mediaId: mediaItem.id,
			fileName: mediaItem.name,
			data: new Uint8Array(await mediaItem.file.arrayBuffer()),
		});
		if (!result.success) throw new Error(result.error);
	} catch (error) {
		debugError(`[Media] No project copy of ${mediaItem.name}`, error);
	}
}

export async function registerDesktopMedia({
	projectId,
	mediaItem,
}: {
	projectId: string;
	mediaItem: MediaItem;
}): Promise<MediaItem> {
	if (mediaItem.type !== "video") {
		await saveProjectCopy({ projectId, mediaItem });
		return mediaItem;
	}
	if (!mediaItem.localPath) return mediaItem;
	const desktop = platform();
	if (!desktop.isElectron) return mediaItem;
	const claude = desktop.claude;
	if (!claude) {
		// Without the media lookup we cannot tell whether localPath already is
		// the project's own copy, and importing that onto itself unlinks the
		// source first; refuse rather than risk deleting the only copy.
		throw new Error(
			"Cannot register video: the desktop media lookup bridge is unavailable"
		);
	}
	const existing = await claude.media.info(projectId, mediaItem.id);
	if (
		existing &&
		typeof existing === "object" &&
		"path" in existing &&
		existing.path === mediaItem.localPath
	) {
		// Reimporting the target itself would unlink the source in the IPC handler.
		return mediaItem;
	}
	const result = await desktop.mediaImport.import({
		projectId,
		mediaId: mediaItem.id,
		sourcePath: mediaItem.localPath,
		// saveTemp paths can disappear between sessions; the project owns this copy.
		preferSymlink: false,
	});
	if (!result?.success || !result.targetPath) {
		throw new Error(
			result?.error || "Could not register video in project media"
		);
	}
	return { ...mediaItem, localPath: result.targetPath, isLocalFile: true };
}
