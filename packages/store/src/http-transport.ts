import type { SignedEvent } from "@gallants/protocol";
import {
  type KeepTransport,
  type PullPage,
  type PushOutcome,
  parsePullPage,
  parsePushOutcomes,
} from "./wire.ts";

/** A cut connection can hang rather than fail; this turns it into an error. */
export const REQUEST_TIMEOUT_MS = 15_000;

async function answer(response: Response, what: string): Promise<unknown> {
  if (!response.ok) {
    throw new Error(
      `${what} failed with ${response.status}: ${await response.text()}`,
    );
  }
  return response.json();
}

/** The SPEC-005 batch endpoints over HTTPS. `keep` is the base URL, used for cursors. */
export class HttpTransport implements KeepTransport {
  readonly keep: string;
  private readonly fetcher: typeof fetch;

  constructor(baseUrl: string, fetcher: typeof fetch = fetch) {
    this.keep = baseUrl.replace(/\/$/, "");
    this.fetcher = fetcher;
  }

  async push(events: readonly SignedEvent[]): Promise<PushOutcome[]> {
    const response = await this.fetcher(`${this.keep}/push`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(events),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return parsePushOutcomes(await answer(response, "push"));
  }

  async pull(scope: string, cursor: string | null): Promise<PullPage> {
    const query = new URLSearchParams({ scope });
    if (cursor !== null) query.set("cursor", cursor);
    const response = await this.fetcher(`${this.keep}/pull?${query}`, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return parsePullPage(await answer(response, "pull"));
  }
}
