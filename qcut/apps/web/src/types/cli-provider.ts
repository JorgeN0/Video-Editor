/**
 * CLI Provider Types for Offcut Multi-Provider CLI Support
 *
 * Supports multiple AI coding agents:
 * - Gemini CLI: Free with Google account, uses OAuth
 * - OpenAI Codex CLI: Official OpenAI coding agent, uses ChatGPT login
 * - Claude Code: Direct Anthropic access, requires claude CLI installed
 */

/**
 * Supported CLI providers for AI coding agents.
 */
export type CliProvider = "gemini" | "codex" | "claude" | "shell";

/**
 * Configuration for each CLI provider.
 */
export interface CliProviderConfig {
	/** Provider identifier */
	id: CliProvider;
	/** Human-readable provider name */
	name: string;
	/** Description of the provider */
	description: string;
	/** Command to spawn the CLI */
	command: string;
	/** Whether the provider requires an API key */
	requiresApiKey: boolean;
	/** Environment variable name for API key (if applicable) */
	apiKeyEnvVar?: string;
	/** Whether the provider supports skill injection via command flag */
	supportsSkillFlag: boolean;
	/** Format for skill flag (e.g., "--system-prompt" or "--full-context") */
	skillFlagFormat?: string;
}

/**
 * Provider configurations.
 */
export const CLI_PROVIDERS: Record<CliProvider, CliProviderConfig> = {
	gemini: {
		id: "gemini",
		name: "Gemini CLI",
		description: "Google's Gemini AI assistant",
		command: "npx @google/gemini-cli@latest",
		requiresApiKey: false, // Uses OAuth
		supportsSkillFlag: false, // Uses prompt injection
	},
	codex: {
		id: "codex",
		name: "OpenAI Codex CLI",
		description: "Official OpenAI coding agent (uses ChatGPT login)",
		command: "codex",
		requiresApiKey: false,
		supportsSkillFlag: false, // Uses prompt injection
	},
	claude: {
		id: "claude",
		name: "Claude Code",
		description: "Anthropic's Claude AI (uses login, API key optional)",
		command: "claude",
		requiresApiKey: false, // Uses Claude Pro/Max subscription by default, API key optional
		apiKeyEnvVar: "ANTHROPIC_API_KEY",
		supportsSkillFlag: true,
		skillFlagFormat: "--append-system-prompt", // Append skill content to system prompt
	},
	shell: {
		id: "shell",
		name: "Shell",
		description: "Standard terminal shell",
		command: "", // Uses default shell
		requiresApiKey: false,
		supportsSkillFlag: false,
	},
};

/**
 * Available models for Claude Code CLI.
 */
export interface ClaudeModel {
	/** Model alias (e.g., "sonnet", "opus", "haiku") */
	id: string;
	/** Human-readable model name */
	name: string;
	/** Description of the model's strengths */
	description: string;
	/** Maximum context length in tokens */
	contextLength: number;
}

/**
 * Default models for Claude Code CLI.
 * These use Anthropic's simple aliases rather than full model names.
 */
export const CLAUDE_MODELS: ClaudeModel[] = [
	{
		id: "sonnet",
		name: "Claude Sonnet 4",
		description: "Balanced quality and speed",
		contextLength: 200_000,
	},
	{
		id: "opus",
		name: "Claude Opus 4.6",
		description: "Maximum quality",
		contextLength: 200_000,
	},
	{
		id: "haiku",
		name: "Claude Haiku 4",
		description: "Fast and efficient",
		contextLength: 200_000,
	},
];

/**
 * Get provider configuration by ID.
 */
export function getProviderConfig(provider: CliProvider): CliProviderConfig {
	return CLI_PROVIDERS[provider];
}

/**
 * Check if a provider requires API key configuration.
 */
export function providerRequiresApiKey(provider: CliProvider): boolean {
	return CLI_PROVIDERS[provider].requiresApiKey;
}

/** Default model ID for Claude (explicit to avoid array order dependency) */
const DEFAULT_CLAUDE_MODEL_ID = "opus";

/**
 * Get default model for Claude provider.
 */
export function getDefaultClaudeModel(): string {
	return DEFAULT_CLAUDE_MODEL_ID;
}
