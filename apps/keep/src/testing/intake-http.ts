import assert from "node:assert/strict";
import { type KeyPair, signHello, workStamp } from "@gallants/protocol";
import { DARA, EDDA } from "@gallants/protocol/testing";
import { HttpTransport } from "@gallants/store";
import { charterSet, outsideReport } from "./intake-scenario.ts";
import { CIRCLE, founding } from "./scenario.ts";
import type { KeepEndpoint } from "./sync-scenarios.ts";

const JSON_HEADERS = { "content-type": "application/json" };

export async function getJson(
  url: string,
): Promise<{ status: number; body: unknown }> {
  const response = await fetch(url);
  return { status: response.status, body: await response.json() };
}

export function field(body: unknown, name: string): unknown {
  return typeof body === "object" && body !== null
    ? Reflect.get(body, name)
    : undefined;
}

export function text(body: unknown, name: string): string {
  const value = field(body, name);
  if (typeof value !== "string") throw new Error(`no ${name} in the answer`);
  return value;
}

/** A session for any key: a report key says hello as a persona does (ADR-021). */
export async function tokenFor(keep: string, keys: KeyPair): Promise<string> {
  const challenge = text((await getJson(`${keep}/hello`)).body, "challenge");
  const response = await fetch(`${keep}/hello`, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({
      persona: keys.publicKey,
      challenge,
      signature: signHello(challenge, keys.secretKey),
    }),
  });
  return text(await response.json(), "token");
}

export function postReport(
  keep: string,
  body: unknown,
  token?: string,
): Promise<Response> {
  return fetch(`${keep}/intake/report`, {
    method: "POST",
    headers: {
      ...JSON_HEADERS,
      ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(body),
  });
}

/**
 * ADR-021 against any running Keep, so the PostgreSQL storage is exercised too: the
 * Chapter lookup, a stamped Report from outside the Circle, and its creator's pull.
 * Needs an empty Keep.
 */
export async function intakeScenario(keep: KeepEndpoint): Promise<object> {
  const seeded = await new HttpTransport(keep.url, DARA).push([
    ...founding,
    charterSet({ name: "Mill End", area: "u3h4", emergency: "112" }, 3),
  ]);
  assert.ok(seeded.every((outcome) => outcome.status === "accepted"));
  const covered = await getJson(`${keep.url}/intake/chapters?cell=u3h4g`);
  assert.equal(
    text(field(field(covered.body, "chapters"), "0"), "scope"),
    CIRCLE,
  );

  const outsider = new HttpTransport(keep.url, EDDA);
  assert.ok(!(await outsider.scopes()).includes(CIRCLE));
  const event = outsideReport("scenario");
  const challenge = (await getJson(`${keep.url}/intake/challenge`)).body;
  const bits = field(challenge, "bits");
  if (typeof bits !== "number") throw new Error("the challenge has no bits");
  const started = performance.now();
  const stamp = workStamp(text(challenge, "salt"), event.id, bits);
  const stampMs = Math.round(performance.now() - started);
  const token = await tokenFor(keep.url, EDDA);
  const answer = await (
    await postReport(keep.url, { event, stamp }, token)
  ).json();
  assert.equal(field(answer, "status"), "accepted");

  const creator = new HttpTransport(keep.url, EDDA);
  assert.ok((await creator.scopes()).includes(CIRCLE));
  const served = (await creator.pull(CIRCLE, null)).events.length;
  assert.equal(served, 1);
  return { bits, hashes: stamp.counter + 1, stampMs, served };
}
