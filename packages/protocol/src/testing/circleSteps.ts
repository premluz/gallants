import type { JsonObject } from "../canonical.ts";
import { membershipEntity } from "../circles/scope.ts";
import type { KeyPair } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { ORDER_SCOPE } from "../reducers/skills.ts";
import { EVENT } from "../schemas.ts";
import {
  ALDA,
  BRAN,
  CATO,
  CIRCLE,
  DARA,
  entityId,
  makeEvent,
  personaScope,
  qualified,
  ROOT,
} from "./fixtures.ts";

/**
 * Membership steps live on the persona's own entity; a random one would always be
 * skipped. A stray step (`isStray`) keeps the random entity, to reach that skip too.
 */
export function entityForStep(
  step: { type: string; payload: JsonObject; entity: string },
  by: KeyPair,
  scope: string,
  isStray: boolean,
): string {
  if (!step.type.startsWith("membership.") || isStray) return step.entity;
  const { member } = step.payload;
  const subject = typeof member === "string" ? member : by.publicKey;
  return membershipEntity(scope, subject);
}

/** A profile goes to the persona's scope and a recognition to the Order's, when asked. */
export function scopeForStep(
  step: { type: string; ownScope: boolean },
  by: KeyPair,
  targetScope: string | undefined,
): string {
  if (targetScope !== undefined) return targetScope;
  if (!step.ownScope) return CIRCLE;
  if (step.type === EVENT.profileSet) return personaScope(by);
  return step.type === EVENT.circleRecognized ? ORDER_SCOPE : CIRCLE;
}

/**
 * Where every generated set begins: role holders who may use their roles (named, with
 * Gallant status, ADR-020) and a Seneschal of the Order who may recognize Circles.
 */
export function startingFacts(): SignedEvent[] {
  return [
    ...qualified(ALDA, BRAN, CATO),
    makeEvent({
      type: EVENT.roleGranted,
      by: ROOT,
      entity: entityId("order-seneschal"),
      lamport: 0,
      scope: ORDER_SCOPE,
      fields: { grantee: DARA.publicKey, role: "seneschal" },
    }),
  ];
}
