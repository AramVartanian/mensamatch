import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, test, vi } from "vitest";
import type { AiConfig } from "../server/ai/config.js";
import { InvalidModelOutputError } from "../server/ai/picks.js";
import { ModelUnavailableError, createAnthropicCall, createModelCall, createNebiusCall } from "../server/ai/providers.js";

const NEBIUS: AiConfig = { provider: "nebius", model: "deepseek-ai/test", apiKey: "n-key", baseUrl: "https://nebius.test/v1/" };
const CLAUDE: AiConfig = { provider: "anthropic", model: "claude-haiku-5-5", apiKey: "a-key", baseUrl: "" };
const REQUEST = { instructions: "RULES", menu: "<menu>m1</menu>", wish: "<wish>vegan</wish>" };

const completion = (content: string, extra: Record<string, unknown> = {}) =>
  new Response(JSON.stringify({ choices: [{ message: { content }, finish_reason: "stop", ...extra }], usage: { prompt_tokens: 900, completion_tokens: 40, prompt_tokens_details: { cached_tokens: 800 } } }));

describe("createNebiusCall", () => {
  test("posts the prompt as a chat completion with the answer schema and the key as bearer token", async () => {
    const doFetch = vi.fn(async () => completion('{"picks":[],"off_topic":false}'));

    await createNebiusCall(NEBIUS, doFetch as unknown as typeof fetch)(REQUEST);

    const [url, init] = doFetch.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(init.body as string);
    expect(url).toBe("https://nebius.test/v1/chat/completions");
    expect(init.headers).toMatchObject({ Authorization: "Bearer n-key" });
    expect(body.model).toBe("deepseek-ai/test");
    expect(body.messages).toEqual([
      { role: "system", content: "RULES\n\n<menu>m1</menu>" },
      { role: "user", content: "<wish>vegan</wish>" },
    ]);
    expect(body.response_format.type).toBe("json_schema");
    expect(body.response_format.json_schema.strict).toBe(true);
    expect(body.max_tokens).toBeLessThanOrEqual(4000);
  });

  test("returns the parsed answer and the token counts", async () => {
    const doFetch = async () => completion('```json\n{"picks":[{"id":"m1","reason":"ok"}],"off_topic":false}\n```');

    const reply = await createNebiusCall(NEBIUS, doFetch as unknown as typeof fetch)(REQUEST);

    expect(reply).toEqual({
      status: "ok",
      raw: { picks: [{ id: "m1", reason: "ok" }], off_topic: false },
      usage: { inputTokens: 900, outputTokens: 40, cachedInputTokens: 800 },
    });
  });

  test("reports a cut-off answer as truncated and a refusal as refusal", async () => {
    const cut = async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"picks":[' }, finish_reason: "length" }] }));
    const refused = async () => new Response(JSON.stringify({ choices: [{ message: { content: null, refusal: "no" }, finish_reason: "stop" }] }));

    expect((await createNebiusCall(NEBIUS, cut as unknown as typeof fetch)(REQUEST)).status).toBe("truncated");
    expect((await createNebiusCall(NEBIUS, refused as unknown as typeof fetch)(REQUEST)).status).toBe("refusal");
  });

  test("throws ModelUnavailableError with the status when Nebius answers with an error, without the response body", async () => {
    const doFetch = async () => new Response("secret upstream detail", { status: 429 });

    const error = await createNebiusCall(NEBIUS, doFetch as unknown as typeof fetch)(REQUEST).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ModelUnavailableError);
    expect((error as ModelUnavailableError).status).toBe(429);
    expect((error as Error).message).not.toContain("secret");
  });

  test("throws ModelUnavailableError when the network fails or the answer is empty", async () => {
    const down = async () => {
      throw new TypeError("fetch failed");
    };
    const empty = async () => new Response("{}");

    await expect(createNebiusCall(NEBIUS, down as unknown as typeof fetch)(REQUEST)).rejects.toBeInstanceOf(ModelUnavailableError);
    await expect(createNebiusCall(NEBIUS, empty as unknown as typeof fetch)(REQUEST)).rejects.toBeInstanceOf(ModelUnavailableError);
  });

  test("throws InvalidModelOutputError when the content is not text", async () => {
    const doFetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: [{ type: "text", text: "{}" }] }, finish_reason: "stop" }] }));

    await expect(createNebiusCall(NEBIUS, doFetch as unknown as typeof fetch)(REQUEST)).rejects.toBeInstanceOf(InvalidModelOutputError);
  });

  test("counts zero tokens when Nebius sends no usage", async () => {
    const doFetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"picks":[],"off_topic":true}' }, finish_reason: "stop" }] }));

    expect((await createNebiusCall(NEBIUS, doFetch as unknown as typeof fetch)(REQUEST)).usage).toEqual({ inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 });
  });

  test("throws InvalidModelOutputError when the model answers in prose", async () => {
    const doFetch = async () => completion("Sure, here you go!");

    await expect(createNebiusCall(NEBIUS, doFetch as unknown as typeof fetch)(REQUEST)).rejects.toBeInstanceOf(InvalidModelOutputError);
  });
});

describe("createAnthropicCall", () => {
  const fakeClient = (create: (params: unknown) => Promise<unknown>) => ({ messages: { create } }) as unknown as Anthropic;
  const message = (stop_reason: string, text: string | null) => ({
    stop_reason,
    content: text === null ? [] : [{ type: "text", text }],
    usage: { input_tokens: 1200, output_tokens: 60, cache_read_input_tokens: 1000 },
  });
  const failing = (error: unknown) =>
    createAnthropicCall(
      CLAUDE,
      fakeClient(async () => {
        throw error;
      }),
    )(REQUEST).catch((e: unknown) => e);

  test("sends instructions and menu as cached system blocks and asks for the answer schema", async () => {
    const create = vi.fn(async () => message("end_turn", '{"picks":[],"off_topic":false}'));

    await createAnthropicCall(CLAUDE, fakeClient(create))(REQUEST);

    const params = (create.mock.calls[0] as unknown as [Record<string, unknown>])[0] as {
      model: string;
      max_tokens: number;
      system: { text: string; cache_control?: { type: string } }[];
      messages: unknown;
      output_config: { effort: string; format: { type: string; schema: { properties: Record<string, unknown> } } };
    };
    expect(params.model).toBe("claude-haiku-5-5");
    expect(params.system.map((b) => b.text)).toEqual(["RULES", "<menu>m1</menu>"]);
    expect(params.system[1].cache_control).toEqual({ type: "ephemeral" });
    expect(params.messages).toEqual([{ role: "user", content: "<wish>vegan</wish>" }]);
    expect(params.output_config.format.type).toBe("json_schema");
    expect(Object.keys(params.output_config.format.schema.properties)).toEqual(["picks", "off_topic"]);
    expect(params).not.toHaveProperty("temperature");
  });

  test("returns the parsed answer and the token counts", async () => {
    const raw = { picks: [{ id: "m2", reason: "fits" }], off_topic: false };

    const reply = await createAnthropicCall(CLAUDE, fakeClient(async () => message("end_turn", JSON.stringify(raw))))(REQUEST);

    expect(reply).toEqual({ status: "ok", raw, usage: { inputTokens: 1200, outputTokens: 60, cachedInputTokens: 1000 } });
  });

  test("reports a refusal with no text and an answer cut off mid-JSON by their stop reasons", async () => {
    expect((await createAnthropicCall(CLAUDE, fakeClient(async () => message("refusal", null)))(REQUEST)).status).toBe("refusal");
    expect((await createAnthropicCall(CLAUDE, fakeClient(async () => message("max_tokens", '{"picks":[{"id":"m1","rea')))(REQUEST)).status).toBe("truncated");
  });

  test("throws InvalidModelOutputError when Claude sends no text or text that is not JSON", async () => {
    await expect(createAnthropicCall(CLAUDE, fakeClient(async () => message("end_turn", null)))(REQUEST)).rejects.toBeInstanceOf(InvalidModelOutputError);
    await expect(createAnthropicCall(CLAUDE, fakeClient(async () => message("end_turn", "I would pick the curry.")))(REQUEST)).rejects.toBeInstanceOf(InvalidModelOutputError);
  });

  test("turns an API error into ModelUnavailableError with its status", async () => {
    const error = await failing(new Anthropic.APIError(529, undefined, "overloaded", new Headers()));

    expect(error).toBeInstanceOf(ModelUnavailableError);
    expect((error as ModelUnavailableError).status).toBe(529);
    expect((error as Error).message).toBe("Claude answered with status 529");
  });

  test("reports a timeout as not reached, not as an answer with an unknown status", async () => {
    const error = await failing(new Anthropic.APIConnectionTimeoutError());

    expect(error).toBeInstanceOf(ModelUnavailableError);
    expect((error as Error).message).toBe("Claude could not be reached: APIConnectionTimeoutError");
    expect((error as ModelUnavailableError).status).toBeUndefined();
  });

  test("turns any other failure into ModelUnavailableError without its message", async () => {
    const error = await failing(new Error("boom with a-key inside"));

    expect(error).toBeInstanceOf(ModelUnavailableError);
    expect((error as Error).message).not.toContain("a-key");
    expect(await failing("not an error")).toBeInstanceOf(ModelUnavailableError);
  });
});

describe("createModelCall", () => {
  test("sends a Nebius config to Nebius", async () => {
    const seen: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      seen.push(url);
      return completion('{"picks":[],"off_topic":false}');
    });

    await createModelCall({ ...NEBIUS, baseUrl: "https://nebius.test/v1" })(REQUEST);
    vi.unstubAllGlobals();

    expect(seen).toEqual(["https://nebius.test/v1/chat/completions"]);
  });

  test("builds a Claude call for an Anthropic config without calling out", () => {
    expect(createModelCall(CLAUDE)).toBeTypeOf("function");
  });
});
