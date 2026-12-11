// Builders for Chronicle tests (ADR-025), on the test Circle whose founding key is
// ROOT's, and in the Order's scope. Every word is invented.
import type { JsonObject } from "../canonical.ts";
import type { KeyPair } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import { ORDER_SCOPE } from "../reducers/skills.ts";
import { entityId, makeEvent } from "./fixtures.ts";

export const POST = entityId("a-post");

export type Where = { scope?: string; visibility?: string; auth?: SignedEvent };

export const IN_ORDER: Where = { scope: ORDER_SCOPE, visibility: "members" };

export function onPost(
  type: string,
  by: KeyPair,
  lamport: number,
  fields: JsonObject,
  where: Where = {},
  post = POST,
): SignedEvent {
  return makeEvent({ type, by, entity: post, lamport, fields, ...where });
}

export function published(
  by: KeyPair,
  lamport: number,
  kind: "news" | "member",
  where: Where = {},
  post = POST,
): SignedEvent {
  const fields = { kind, body: `Invented ${kind}`, media: [] };
  return onPost(EVENT.postPublished, by, lamport, fields, where, post);
}

export function redaction(
  by: KeyPair,
  target: SignedEvent,
  lamport: number,
): SignedEvent {
  return makeEvent({
    type: EVENT.redacted,
    by,
    entity: entityId(`redact-${target.id}`),
    lamport,
    fields: { target: target.id, reason: "" },
    scope: target.header.scope,
  });
}

/** A role the Order's founding key grants in the Order's scope. */
export function orderGrant(
  by: KeyPair,
  to: KeyPair,
  role: string,
): SignedEvent {
  return makeEvent({
    type: EVENT.roleGranted,
    by,
    entity: entityId(`order-${role}-${to.publicKey}`),
    lamport: 1,
    scope: ORDER_SCOPE,
    visibility: "order",
    fields: { grantee: to.publicKey, role },
  });
}
