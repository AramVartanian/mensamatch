// Request checks shared by the API routes: same-site origin, a hashed visitor key for the limiter, a size-capped JSON body.
import { createHash } from "node:crypto";

/** Browsers send Origin on POST. A request from another site's page is refused; tools without Origin still meet the rate limit. */
export function isSameSite(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** The visitor's address, hashed, so the limiter never stores an IP. */
export function visitorKey(request: Request): string {
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

/** The body as JSON, or undefined when it is not JSON or longer than maxChars. */
export async function readJsonBody(request: Request, maxChars: number): Promise<unknown> {
  if (!(request.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) return undefined;
  // A body that announces itself as too big is not read at all. UTF-8 needs at most four bytes a character.
  if (Number(request.headers.get("content-length") ?? 0) > maxChars * 4) return undefined;
  const text = await request.text();
  if (text.length > maxChars) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}
