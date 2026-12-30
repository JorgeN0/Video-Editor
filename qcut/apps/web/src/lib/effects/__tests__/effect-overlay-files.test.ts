import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { EFFECT_OVERLAY_RESOURCE_REFERENCES } from "../effect-overlay-resource-definitions";
import { resolveEffectOverlayPreviewUrl } from "../effect-overlay-resources";

const PUBLIC_FOLDER = resolve(process.cwd(), "apps/web/public");

describe("effect overlay images", () => {
	it.each(Object.keys(EFFECT_OVERLAY_RESOURCE_REFERENCES))(
		"%s ships with the app",
		(resourceId) => {
			const url = resolveEffectOverlayPreviewUrl({ resourceId });
			expect(url).not.toMatch(/^https?:/);
			expect(existsSync(resolve(PUBLIC_FOLDER, `.${url}`))).toBe(true);
		}
	);
});
