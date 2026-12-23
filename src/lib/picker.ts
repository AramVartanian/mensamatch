import { serverUrl } from "./site";
// The browser's side of the AI picker: ask the server, check what comes back, and turn every way it can go
// into one of a few outcomes the page knows how to show.
import { z } from "zod";
import { MESSAGES, type Lang, type Messages } from "./i18n";
import type { Filters, PriceRole } from "./menu";

export const MAX_WISH_CHARS = 300;
export const MIN_WISH_CHARS = 2;
const PICKER_URL = serverUrl("/api/recommend");

const answerSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("picks"), picks: z.array(z.object({ code: z.string().min(1), reason: z.string() })).min(1).max(3) }),
  z.object({ status: z.literal("no_match") }),
  z.object({ status: z.literal("off_topic") }),
  z.object({ status: z.literal("no_menu") }),
]);

export interface Pick {
  code: string;
  reason: string;
}

export type PickerOutcome =
  | { kind: "picks"; picks: Pick[] }
  /** nothing on the menu fits the wish */
  | { kind: "no_match" }
  /** the wish was not about food on this menu */
  | { kind: "off_topic" }
  | { kind: "no_menu" }
  | { kind: "rate_limited"; retryAfterSeconds: number }
  /** the picker is switched off; the page hides it */
  | { kind: "disabled" }
  /** the model or the network failed; trying again may work */
  | { kind: "failed" };

export interface PickerRequest {
  date: string;
  query: string;
  role: PriceRole;
  /** the page's filters; the server shows the model only the dishes they leave */
  filters: Filters;
  /** the language the reasons come back in */
  language: Lang;
}

const DEFAULT_RETRY_SECONDS = 60;

function retryAfter(response: Response): number {
  const seconds = Number(response.headers.get("retry-after"));
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : DEFAULT_RETRY_SECONDS;
}

export async function requestPicks(request: PickerRequest, doFetch: typeof fetch = fetch, signal?: AbortSignal): Promise<PickerOutcome> {
  let response: Response;
  try {
    response = await doFetch(PICKER_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request), signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    return { kind: "failed" };
  }
  if (response.status === 429) return { kind: "rate_limited", retryAfterSeconds: retryAfter(response) };
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const isDisabled = z.object({ error: z.literal("disabled") }).safeParse(body).success;
    return { kind: isDisabled ? "disabled" : "failed" };
  }

  const parsed = answerSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) return { kind: "failed" };
  return parsed.data.status === "picks" ? { kind: "picks", picks: parsed.data.picks } : { kind: parsed.data.status };
}

/** Whether the server has the picker switched on. Throws when the server cannot be asked, so the caller can ask again. */
export async function fetchPickerEnabled(doFetch: typeof fetch = fetch): Promise<boolean> {
  const response = await doFetch(PICKER_URL);
  if (!response.ok) throw new Error(`The picker check answered with status ${response.status}`);
  return z.object({ enabled: z.boolean() }).parse(await response.json()).enabled;
}

type WaitWords = { [K in "waitSeconds" | "waitMinutes" | "waitHours"]: Messages[K] };

/** "in 45 seconds", "in 3 minutes", "in 2 hours" */
export function waitText(seconds: number, words: WaitWords = MESSAGES.en): string {
  if (seconds < 90) return words.waitSeconds(seconds);
  const minutes = Math.round(seconds / 60);
  if (minutes < 90) return words.waitMinutes(minutes);
  return words.waitHours(Math.round(minutes / 60));
}
