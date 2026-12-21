// Which AI answers the picker, and whether it is on. Everything comes from env vars,
// so switching provider or model, or turning the picker off, needs no code change.

export const DEFAULT_NEBIUS_MODEL = "deepseek-ai/DeepSeek-V4.1-Flash-1017-fast";
/** A small model: picking three dishes from a list is a simple job. */
export const DEFAULT_ANTHROPIC_MODEL = "claude-haiku-5-5";
export const DEFAULT_NEBIUS_BASE_URL = "https://api.tokenfactory.nebius.com/v1";

export const PROVIDERS = ["nebius", "anthropic"] as const;
export type ProviderName = (typeof PROVIDERS)[number];
export type Env = Record<string, string | undefined>;

export interface AiConfig {
  provider: ProviderName;
  model: string;
  apiKey: string;
  /** Nebius only */
  baseUrl: string;
}

export type DisabledReason = "switched_off" | "no_key" | "bad_provider";
export type AiConfigResult = { enabled: true; config: AiConfig } | { enabled: false; reason: DisabledReason };

const OFF_VALUES = new Set(["false", "0", "off", "no"]);

const isProvider = (value: string): value is ProviderName => (PROVIDERS as readonly string[]).includes(value);

/**
 * AI_PROVIDER decides. Without it, the key that is set decides, and Nebius wins when both are set.
 * AI_ENABLED=false is the kill switch.
 */
export function readAiConfig(env: Env): AiConfigResult {
  if (OFF_VALUES.has((env.AI_ENABLED ?? "").trim().toLowerCase())) return { enabled: false, reason: "switched_off" };

  const nebiusKey = env.NEBIUS_API_KEY?.trim();
  const anthropicKey = env.ANTHROPIC_API_KEY?.trim();
  const wanted = env.AI_PROVIDER?.trim().toLowerCase() || (anthropicKey && !nebiusKey ? "anthropic" : "nebius");
  if (!isProvider(wanted)) return { enabled: false, reason: "bad_provider" };

  const apiKey = wanted === "nebius" ? nebiusKey : anthropicKey;
  if (!apiKey) return { enabled: false, reason: "no_key" };

  return {
    enabled: true,
    config: {
      provider: wanted,
      model: (wanted === "nebius" ? env.NEBIUS_MODEL : env.ANTHROPIC_MODEL)?.trim() || (wanted === "nebius" ? DEFAULT_NEBIUS_MODEL : DEFAULT_ANTHROPIC_MODEL),
      apiKey,
      baseUrl: env.NEBIUS_BASE_URL?.trim() || DEFAULT_NEBIUS_BASE_URL,
    },
  };
}
