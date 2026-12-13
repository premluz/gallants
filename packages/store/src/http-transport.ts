import {
  type Hex,
  isHex256,
  type KeyPair,
  type SignedEvent,
  type Stamp,
} from "@gallants/protocol";
import {
  answer,
  checkOrder,
  field,
  KeepAnswered,
  NOT_FOUND,
  REQUEST_TIMEOUT_MS,
  sayHello,
  UNAUTHORIZED,
  WrongOrder,
} from "./keepAnswer.ts";
import {
  type HelloSession,
  type KeepTransport,
  type PullPage,
  type PushOutcome,
  parsePullPage,
  parsePushOutcomes,
} from "./wire.ts";

export { KeepAnswered, REQUEST_TIMEOUT_MS, WrongOrder };

/**
 * The SPEC-005 endpoints over HTTPS. Says `hello` with the persona's key before the
 * first request and again after the Keep ends the session. `keep` is the base URL,
 * used for cursors.
 */
export class HttpTransport implements KeepTransport {
  readonly keep: string;
  readonly persona: Hex;
  private readonly identity: KeyPair;
  private readonly fetcher: typeof fetch;
  private session: HelloSession | null = null;
  /** The Order the Keep must serve, until it has said so; null asks nothing. */
  private order: Hex | null;

  constructor(
    baseUrl: string,
    identity: KeyPair,
    // Browsers refuse `fetch` called as a method of another object, so it is wrapped.
    fetcher: typeof fetch = (input, init) => fetch(input, init),
    order: Hex | null = null,
  ) {
    this.order = order;
    this.keep = baseUrl.replace(/\/$/, "");
    this.identity = identity;
    this.persona = identity.publicKey;
    this.fetcher = fetcher;
  }

  /** The WebSocket address for `subscribe` (SPEC-005), carrying a fresh session. */
  async subscribeUrl(scopes: readonly string[]): Promise<string> {
    const { token } = await this.hello();
    const query = new URLSearchParams({ token });
    for (const scope of scopes) query.append("scope", scope);
    return `${this.keep.replace(/^http/, "ws")}/subscribe?${query}`;
  }

  /** The scopes the Keep lets this persona read; says hello if needed. */
  async scopes(): Promise<string[]> {
    return (await this.hello()).scopes;
  }

  async push(events: readonly SignedEvent[]): Promise<PushOutcome[]> {
    const body = await this.request("/push", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(events),
    });
    return parsePushOutcomes(body);
  }

  /** A Report from outside the Circle, with its worked stamp (ADR-021, decision 9). */
  async submitReport(event: SignedEvent, stamp: Stamp): Promise<PushOutcome> {
    const body = await this.request("/intake/report", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ event, stamp }),
    });
    const [outcome] = parsePushOutcomes([body]);
    if (outcome === undefined) throw new Error("the Keep gave no outcome");
    return outcome;
  }

  async pull(scope: string, cursor: string | null): Promise<PullPage> {
    const query = new URLSearchParams({ scope });
    if (cursor !== null) query.set("cursor", cursor);
    return parsePullPage(await this.request(`/pull?${query}`, {}));
  }

  /** Files a Chronicle image, base64, and returns the name the Keep gave it. */
  async uploadMedia(data: string): Promise<Hex> {
    const body = await this.request("/media", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ data }),
    });
    const name = field(body, "name");
    if (!isHex256(name)) throw new Error("the Keep named an image wrongly");
    return name;
  }

  /** The image as base64, or null: unknown and unreadable look alike (decision 9). */
  async fetchMedia(name: Hex): Promise<string | null> {
    const query = new URLSearchParams({ name });
    try {
      const data = field(await this.request(`/media?${query}`, {}), "data");
      if (typeof data !== "string") throw new Error("the Keep sent no image");
      return data;
    } catch (error) {
      if (error instanceof KeepAnswered && error.status === NOT_FOUND) {
        return null;
      }
      throw error;
    }
  }

  /** `GET /quests` (ADR-026, decision 9): the ranked listings, for the caller to parse. */
  async searchQuests(query: URLSearchParams): Promise<unknown> {
    return field(await this.request(`/quests?${query}`, {}), "listings");
  }

  /** `GET /audit` (ADR-028, decision 7): a page for `parseAuditPage` to check. */
  async audit(scope: string, cursor: string | null): Promise<unknown> {
    const query = new URLSearchParams({ scope });
    if (cursor !== null) query.set("cursor", cursor);
    return this.request(`/audit?${query}`, {});
  }

  /** `GET /keep/status` (ADR-028, decision 13), for the caller to check. */
  async keepStatus(): Promise<unknown> {
    return this.request("/keep/status", {});
  }

  /** The Keep's push routes (ADR-029, decision 5); the caller builds and checks bodies. */
  async pushDevice(
    method: "GET" | "PUT" | "DELETE",
    path: string,
    body?: unknown,
  ): Promise<unknown> {
    const sent = body === undefined ? {} : { body: JSON.stringify(body) };
    return this.request(path, { method, ...sent });
  }

  private async hello(): Promise<HelloSession> {
    if (this.order !== null) {
      await checkOrder(this.fetcher, this.keep, this.order);
      this.order = null;
    }
    this.session ??= await sayHello(this.fetcher, this.keep, this.identity);
    return this.session;
  }

  private async request(path: string, init: RequestInit): Promise<unknown> {
    const { token } = await this.hello();
    const response = await this.fetcher(`${this.keep}${path}`, {
      ...init,
      headers: { ...init.headers, authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    // The Keep forgot the session (restart or expiry): the next call says hello again.
    if (response.status === UNAUTHORIZED) this.session = null;
    return answer(response, path.split("?")[0] ?? path);
  }
}
