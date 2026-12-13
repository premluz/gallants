// The Keep's answers over HTTP, and the `hello` that opens a session (SPEC-005), apart
// from the transport for its size.
import { type Hex, type KeyPair, signHello } from "@gallants/protocol";
import {
  type HelloSession,
  parseChallenge,
  parseHelloSession,
} from "./wire.ts";

/** A cut connection can hang rather than fail; this turns it into an error. */
export const REQUEST_TIMEOUT_MS = 15_000;

export const UNAUTHORIZED = 401;
export const NOT_FOUND = 404;

export function field(body: unknown, key: string): unknown {
  if (typeof body !== "object" || body === null) return undefined;
  return Object.entries(body).find(([name]) => name === key)?.[1];
}

/** The Keep (or the proxy in front of it) answered, with an error status. */
export class KeepAnswered extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "KeepAnswered";
    this.status = status;
  }
}

export async function answer(
  response: Response,
  what: string,
): Promise<unknown> {
  if (!response.ok) {
    throw new KeepAnswered(
      response.status,
      `${what} failed with ${response.status}: ${await response.text()}`,
    );
  }
  return response.json();
}

/** A Keep that serves another Order than this build's, or does not say (ADR-032). */
export class WrongOrder extends Error {}

/** Asks the Keep which Order it serves and refuses any but `order`. */
export async function checkOrder(
  fetcher: typeof fetch,
  keep: string,
  order: Hex,
): Promise<void> {
  const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const response = await fetcher(`${keep}/order`, { signal });
  if (response.status === NOT_FOUND) {
    throw new WrongOrder("this Keep does not say which Order it serves");
  }
  const root = field(await answer(response, "order"), "root");
  if (root !== order) {
    throw new WrongOrder("this Keep serves another Order than this app's");
  }
}

/** Says `hello` with the persona's key and returns the session it opens. */
export async function sayHello(
  fetcher: typeof fetch,
  keep: string,
  identity: KeyPair,
): Promise<HelloSession> {
  const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const challenge = parseChallenge(
    await answer(await fetcher(`${keep}/hello`, { signal }), "hello"),
  );
  const proof = {
    persona: identity.publicKey,
    challenge,
    signature: signHello(challenge, identity.secretKey),
  };
  const response = await fetcher(`${keep}/hello`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(proof),
    signal,
  });
  return parseHelloSession(await answer(response, "hello"));
}
