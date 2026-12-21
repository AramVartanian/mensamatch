// The two ways to reach a model: Nebius Token Factory (OpenAI chat format, plain fetch) and Claude (Anthropic SDK).
// Both take the same prompt parts and hand back the raw answer, which picks.ts then checks.
import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import type { AiConfig } from "./config.js";
import { InvalidModelOutputError, PICKS_JSON_SCHEMA, parseJsonReply } from "./picks.js";

/** Longest wait for a model before the visitor is told to try again. */
export const MODEL_TIMEOUT_MS = 15_000;
/** DeepSeek V4 thinks before it answers, and that thinking counts here; 1,200 was cut off on a real menu. */
const NEBIUS_MAX_TOKENS = 4_000;
const ANTHROPIC_MAX_TOKENS = 2_000;

export interface ModelRequest {
  instructions: string;
  menu: string;
  wish: string;
}

export interface ModelReply {
  /** "refusal": the model declined to answer. "truncated": it ran out of room. */
  status: "ok" | "refusal" | "truncated";
  /** the parsed JSON answer, unchecked; undefined unless status is "ok" */
  raw?: unknown;
  usage: { inputTokens: number; outputTokens: number; cachedInputTokens: number };
}

export type ModelCall = (request: ModelRequest) => Promise<ModelReply>;

export class ModelUnavailableError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ModelUnavailableError";
  }
}

interface ChatCompletion {
  choices?: { message?: { content?: string | null; refusal?: string | null }; finish_reason?: string | null }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } };
}

export function createNebiusCall(config: AiConfig, doFetch: typeof fetch = fetch): ModelCall {
  const url = `${config.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  return async ({ instructions, menu, wish }) => {
    let response: Response;
    try {
      response = await doFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
        body: JSON.stringify({
          model: config.model,
          max_tokens: NEBIUS_MAX_TOKENS,
          temperature: 0.3,
          messages: [
            { role: "system", content: `${instructions}\n\n${menu}` },
            { role: "user", content: wish },
          ],
          response_format: { type: "json_schema", json_schema: { name: "picks", schema: PICKS_JSON_SCHEMA, strict: true } },
        }),
        signal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
      });
    } catch (error) {
      throw new ModelUnavailableError(`Nebius could not be reached: ${error instanceof Error ? error.name : "unknown error"}`);
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new ModelUnavailableError(`Nebius answered with status ${response.status}`, response.status);
    }

    const data = (await response.json().catch(() => null)) as ChatCompletion | null;
    const choice = data?.choices?.[0];
    const usage = {
      inputTokens: data?.usage?.prompt_tokens ?? 0,
      outputTokens: data?.usage?.completion_tokens ?? 0,
      cachedInputTokens: data?.usage?.prompt_tokens_details?.cached_tokens ?? 0,
    };
    if (!choice) throw new ModelUnavailableError("Nebius sent an answer without content");
    if (choice.message?.refusal) return { status: "refusal", usage };
    if (choice.finish_reason === "length") return { status: "truncated", usage };
    const content: unknown = choice.message?.content;
    if (typeof content !== "string") throw new InvalidModelOutputError("the model sent no text");
    return { status: "ok", raw: parseJsonReply(content), usage };
  };
}

export function createAnthropicCall(config: AiConfig, client?: Anthropic): ModelCall {
  const anthropic = client ?? new Anthropic({ apiKey: config.apiKey, maxRetries: 1, timeout: MODEL_TIMEOUT_MS });
  return async ({ instructions, menu, wish }) => {
    let response: Anthropic.Message;
    try {
      // create, not parse: parse throws on a refusal or a cut-off answer before the stop reason can be read.
      response = await anthropic.messages.create({
        model: config.model,
        max_tokens: ANTHROPIC_MAX_TOKENS,
        // The instructions and the day's menu repeat for every visitor that day, so they are cached.
        system: [
          { type: "text", text: instructions },
          { type: "text", text: menu, cache_control: { type: "ephemeral" } },
        ],
        messages: [{ role: "user", content: wish }],
        output_config: { effort: "low", format: jsonSchemaOutputFormat(PICKS_JSON_SCHEMA) },
      });
    } catch (error) {
      // Connection errors are API errors without a status, so they are told apart first.
      if (error instanceof Anthropic.APIConnectionError) throw new ModelUnavailableError(`Claude could not be reached: ${error.name}`);
      if (error instanceof Anthropic.APIError) throw new ModelUnavailableError(`Claude answered with status ${error.status}`, error.status);
      throw new ModelUnavailableError(`The call to Claude failed: ${error instanceof Error ? error.name : "unknown error"}`);
    }

    const usage = {
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      cachedInputTokens: response.usage.cache_read_input_tokens ?? 0,
    };
    if (response.stop_reason === "refusal") return { status: "refusal", usage };
    if (response.stop_reason === "max_tokens") return { status: "truncated", usage };
    const text = response.content.find((block): block is Anthropic.TextBlock => block.type === "text");
    if (!text) throw new InvalidModelOutputError("the model sent no text");
    return { status: "ok", raw: parseJsonReply(text.text), usage };
  };
}

export function createModelCall(config: AiConfig): ModelCall {
  return config.provider === "nebius" ? createNebiusCall(config) : createAnthropicCall(config);
}
