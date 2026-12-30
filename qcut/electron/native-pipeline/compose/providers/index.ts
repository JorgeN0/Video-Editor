import type { ComposeProvider } from "../compose-protocol.js";
import { type ComposeProviderAdapter } from "./compose-provider.js";
import { createLocalComposeProvider } from "./local-compose-provider.js";

export {
	createComposeJobRecord,
	transitionComposeJob,
	type ComposeProviderAdapter,
} from "./compose-provider.js";
export { createLocalComposeProvider } from "./local-compose-provider.js";

export function createComposeProviderAdapter({
	provider,
}: {
	provider: ComposeProvider;
}): ComposeProviderAdapter {
	if (provider !== "local") {
		throw new Error(`Unknown compose provider: ${provider}`);
	}
	return createLocalComposeProvider();
}
