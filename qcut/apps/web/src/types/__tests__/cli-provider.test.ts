/**
 * Tests for CLI Provider Type Definitions and Utilities
 *
 * @module types/__tests__/cli-provider.test
 */

import { describe, it, expect } from "vitest";
import {
	CLI_PROVIDERS,
	getProviderConfig,
	providerRequiresApiKey,
	type CliProvider,
	type CliProviderConfig,
} from "../cli-provider";

// ============================================================================
// CLI Provider Configuration Tests
// ============================================================================

describe("CLI_PROVIDERS", () => {
	it("should have all required providers defined", () => {
		expect(CLI_PROVIDERS).toHaveProperty("gemini");
		expect(CLI_PROVIDERS).toHaveProperty("codex");
		expect(CLI_PROVIDERS).toHaveProperty("claude");
		expect(CLI_PROVIDERS).toHaveProperty("shell");
	});

	describe("gemini provider", () => {
		const gemini = CLI_PROVIDERS.gemini;

		it("should have correct id and name", () => {
			expect(gemini.id).toBe("gemini");
			expect(gemini.name).toBe("Gemini CLI");
		});

		it("should not require API key (uses OAuth)", () => {
			expect(gemini.requiresApiKey).toBe(false);
		});

		it("should have a valid command", () => {
			expect(gemini.command).toBe("npx @google/gemini-cli@latest");
		});

		it("should not support skill flag (uses prompt injection)", () => {
			expect(gemini.supportsSkillFlag).toBe(false);
		});
	});

	describe("codex provider", () => {
		const codex = CLI_PROVIDERS.codex;

		it("should identify the official OpenAI CLI", () => {
			expect(codex.id).toBe("codex");
			expect(codex.name).toBe("OpenAI Codex CLI");
			expect(codex.command).toBe("codex");
		});

		it("should use the user's Codex login", () => {
			expect(codex.requiresApiKey).toBe(false);
			expect(codex.apiKeyEnvVar).toBeUndefined();
		});

		it("should inject skills through the TUI", () => {
			expect(codex.supportsSkillFlag).toBe(false);
			expect(codex.skillFlagFormat).toBeUndefined();
		});
	});

	describe("shell provider", () => {
		const shell = CLI_PROVIDERS.shell;

		it("should have correct id and name", () => {
			expect(shell.id).toBe("shell");
			expect(shell.name).toBe("Shell");
		});

		it("should not require API key", () => {
			expect(shell.requiresApiKey).toBe(false);
		});

		it("should have empty command (uses default shell)", () => {
			expect(shell.command).toBe("");
		});

		it("should not support skill flag", () => {
			expect(shell.supportsSkillFlag).toBe(false);
		});
	});

	it("should have all required fields in each provider config", () => {
		const requiredFields: (keyof CliProviderConfig)[] = [
			"id",
			"name",
			"description",
			"command",
			"requiresApiKey",
			"supportsSkillFlag",
		];

		for (const [providerId, config] of Object.entries(CLI_PROVIDERS)) {
			for (const field of requiredFields) {
				expect(config).toHaveProperty(field);
			}
			// Ensure id matches the key
			expect(config.id).toBe(providerId);
		}
	});
});

// ============================================================================
// Utility Function Tests
// ============================================================================

describe("getProviderConfig", () => {
	it("should return correct config for gemini", () => {
		const config = getProviderConfig("gemini");
		expect(config.id).toBe("gemini");
		expect(config.name).toBe("Gemini CLI");
	});

	it("should return correct config for codex", () => {
		const config = getProviderConfig("codex");
		expect(config.id).toBe("codex");
		expect(config.name).toBe("OpenAI Codex CLI");
	});

	it("should return correct config for shell", () => {
		const config = getProviderConfig("shell");
		expect(config.id).toBe("shell");
		expect(config.name).toBe("Shell");
	});

	it("should return same object as CLI_PROVIDERS", () => {
		expect(getProviderConfig("gemini")).toBe(CLI_PROVIDERS.gemini);
		expect(getProviderConfig("codex")).toBe(CLI_PROVIDERS.codex);
		expect(getProviderConfig("shell")).toBe(CLI_PROVIDERS.shell);
	});
});

describe("providerRequiresApiKey", () => {
	it("should return false for gemini", () => {
		expect(providerRequiresApiKey("gemini")).toBe(false);
	});

	it("should return false for official Codex CLI", () => {
		expect(providerRequiresApiKey("codex")).toBe(false);
	});

	it("should return false for shell", () => {
		expect(providerRequiresApiKey("shell")).toBe(false);
	});
});

// ============================================================================
// Type Safety Tests
// ============================================================================

describe("Type Safety", () => {
	it("should correctly type CliProvider", () => {
		// These should all be valid CliProvider values
		const validProviders: CliProvider[] = [
			"gemini",
			"codex",
			"claude",
			"shell",
		];

		for (const provider of validProviders) {
			expect(CLI_PROVIDERS[provider]).toBeDefined();
		}
	});

	it("should have matching provider IDs as keys and values", () => {
		const providers: CliProvider[] = [
			"gemini",
			"codex",
			"claude",
			"shell",
		];

		for (const provider of providers) {
			expect(CLI_PROVIDERS[provider].id).toBe(provider);
		}
	});
});
