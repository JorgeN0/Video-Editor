/**
 * Keeps the editor offline. Its windows may load what is on this computer and
 * nothing else, so a forgotten link, a pasted web page or a project from
 * somebody else cannot send anything out.
 */

import type { Session } from "electron";

const NETWORK_PROTOCOLS = new Set(["http:", "https:", "ws:", "wss:", "ftp:"]);
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

const LOOPBACK_SOURCES = ["http", "ws"]
	.flatMap((scheme) => [
		`${scheme}://localhost:*`,
		`${scheme}://127.0.0.1:*`,
	])
	.join(" ");

/** The same rule stands in apps/web/index.html; the browser applies both. */
export const EDITOR_CSP = [
	"default-src 'self' blob: data: app:",
	"script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: app:",
	"worker-src 'self' blob: app:",
	"style-src 'self' 'unsafe-inline'",
	"font-src 'self' data: app:",
	`connect-src 'self' blob: data: app: ${LOOPBACK_SOURCES}`,
	"media-src 'self' blob: data: app: qcut-hyperframes:",
	"img-src 'self' blob: data: app: qcut-hyperframes:",
	"child-src 'self' blob: app: qcut-hyperframes:",
	"frame-src 'self' blob: app: qcut-hyperframes:",
].join("; ");

/** Addresses inside the app (app:, blob:, file:) never reach a network. */
export function isAllowedRequest({ url }: { url: string }): boolean {
	let address: URL;
	try {
		address = new URL(url);
	} catch {
		return false;
	}
	return (
		!NETWORK_PROTOCOLS.has(address.protocol) ||
		LOOPBACK_HOSTS.has(address.hostname)
	);
}

/** Only web and mail links are handed to the system, never files or programs. */
export function isSafeExternalLink({ url }: { url: string }): boolean {
	try {
		return LINK_PROTOCOLS.has(new URL(url).protocol);
	} catch {
		return false;
	}
}

export function keepSessionOffline({
	session,
	onBlocked = () => {},
}: {
	session: Pick<Session, "webRequest">;
	onBlocked?: (request: { host: string }) => void;
}): void {
	session.webRequest.onBeforeRequest((details, callback) => {
		const allowed = isAllowedRequest({ url: details.url });
		if (!allowed) {
			onBlocked({
				host: URL.canParse(details.url) ? new URL(details.url).host : "?",
			});
		}
		callback({ cancel: !allowed });
	});
}
