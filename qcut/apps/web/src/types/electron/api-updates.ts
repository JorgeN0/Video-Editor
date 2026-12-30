/**
 * The `qcut` command installer sub-interface for ElectronAPI.
 */

import type { PlatformUpdatesAPI } from "@qcut/platform-core";

export interface ElectronUpdateOps {
	updates?: PlatformUpdatesAPI;
}
