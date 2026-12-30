import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";

export function calculateJianyingResourceArchiveMd5({
	filePath,
}: {
	filePath: string;
}) {
	return new Promise<string>((resolve, reject) => {
		const hash = createHash("md5");
		const stream = createReadStream(filePath);
		stream.on("error", reject);
		stream.on("data", (chunk) => hash.update(chunk));
		stream.on("end", () => resolve(hash.digest("hex")));
	});
}
