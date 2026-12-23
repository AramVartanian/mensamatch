import { serverUrl } from "./site";
export type Vote = "up" | "down";

export interface PickVoteInput {
  /** the menu day, YYYY-MM-DD */
  date: string;
  code: string;
  vote: Vote;
  /** 1 for the first pick */
  rank: number;
}

/** Sends a thumbs up or down on a pick. Resolves to whether the server took it. */
export async function sendPickVote(input: PickVoteInput): Promise<boolean> {
  try {
    const response = await fetch(serverUrl("/api/feedback"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      keepalive: true,
    });
    return response.ok;
  } catch {
    // Offline or blocked: the caller lets the visitor vote again.
    return false;
  }
}
