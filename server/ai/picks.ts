// What the model may answer, and the check every answer goes through before anything reaches a visitor.
import { z } from "zod";
import { cleanText } from "./prompt.js";

export const MAX_PICKS = 3;
const MAX_REASON_CHARS = 160;

/** Sent to both providers as the required answer format. */
export const PICKS_JSON_SCHEMA = {
  type: "object",
  properties: {
    picks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string", description: "The id of a dish from the menu, for example m12" },
          reason: { type: "string", description: "One plain sentence, at most 140 characters" },
        },
        required: ["id", "reason"],
        additionalProperties: false,
      },
    },
    off_topic: { type: "boolean" },
  },
  required: ["picks", "off_topic"],
  additionalProperties: false,
} as const;

const answerSchema = z
  .object({
    picks: z.array(z.object({ id: z.string().regex(/^m\d{1,3}$/), reason: z.string().max(600) }).strict()).max(12),
    off_topic: z.boolean(),
  })
  .strict();

export interface Pick {
  /** the dish's real code, as the menu API returns it */
  code: string;
  reason: string;
}

export interface PickResult {
  picks: Pick[];
  offTopic: boolean;
}

export class InvalidModelOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidModelOutputError";
  }
}

const LINK_PATTERN = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|ch|io|net|org|dev|ai|app|de)\b)/i;

/** A reason is shown as plain text. Anything with a link in it is dropped: the model has no business sending people anywhere. */
function cleanReason(reason: string): string {
  const cleaned = cleanText(reason, MAX_REASON_CHARS);
  return LINK_PATTERN.test(cleaned) ? "" : cleaned;
}

/**
 * Turns raw model output into picks, or throws. Ids the menu does not have are dropped;
 * an answer made only of such ids counts as invalid, since the model was not reading the menu.
 */
export function parsePicks(raw: unknown, codeById: ReadonlyMap<string, string>): PickResult {
  const parsed = answerSchema.safeParse(raw);
  if (!parsed.success) throw new InvalidModelOutputError("the model's answer does not have the agreed shape");
  if (parsed.data.off_topic) return { picks: [], offTopic: true };

  const seen = new Set<string>();
  const picks: Pick[] = [];
  for (const pick of parsed.data.picks) {
    const code = codeById.get(pick.id);
    if (!code || seen.has(code)) continue;
    seen.add(code);
    picks.push({ code, reason: cleanReason(pick.reason) });
  }
  if (parsed.data.picks.length > 0 && picks.length === 0) {
    throw new InvalidModelOutputError("the model picked only dishes that are not on the menu");
  }
  return { picks: picks.slice(0, MAX_PICKS), offTopic: false };
}

/** Some open models wrap JSON in a code fence, add a sentence around it or think out loud first. */
export function parseJsonReply(text: string): unknown {
  const answer = text.replace(/<think>[\s\S]*?(<\/think>|$)/g, "");
  const start = answer.indexOf("{");
  const end = answer.lastIndexOf("}");
  if (start === -1 || end < start) throw new InvalidModelOutputError("the model's answer is not JSON");
  try {
    return JSON.parse(answer.slice(start, end + 1)) as unknown;
  } catch {
    throw new InvalidModelOutputError("the model's answer is not JSON");
  }
}
