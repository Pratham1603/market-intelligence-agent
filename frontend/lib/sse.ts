// SSE client for POST /api/research. EventSource is GET-only, so we stream the fetch body
// and parse the `data:` frames ourselves.
import type { SSEEvent } from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export interface ResearchArgs {
  query: string;
  runId: string;
  mode?: string;
  idToken?: string | null;
  onEvent: (event: SSEEvent) => void;
  signal?: AbortSignal;
}

export async function streamResearch({
  query,
  runId,
  mode = "deep",
  idToken,
  onEvent,
  signal,
}: ResearchArgs): Promise<void> {
  const res = await fetch(`${API_BASE}/api/research`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify({ query, run_id: runId, mode, context_slice: {} }),
    signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(`Research request failed: ${res.status} ${res.statusText}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    // Normalize CRLF (sse-starlette uses \r\n) so blank-line framing is consistent.
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");

    // SSE frames are separated by a blank line.
    const frames = buffer.split("\n\n");
    buffer = frames.pop() ?? "";

    for (const frame of frames) {
      const dataLine = frame
        .split("\n")
        .find((line) => line.startsWith("data:"));
      if (!dataLine) continue;
      const json = dataLine.slice("data:".length).trim();
      if (!json) continue;
      try {
        onEvent(JSON.parse(json) as SSEEvent);
      } catch {
        // Ignore keep-alives / non-JSON frames.
      }
    }
  }
}
