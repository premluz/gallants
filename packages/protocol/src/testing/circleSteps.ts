import type { JsonObject } from "../canonical.ts";
import { foundingKeyOf, membershipEntity } from "../circles/scope.ts";
import type { KeyPair } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { cardEntity } from "../reducers/cards.ts";
import { ORDER_SCOPE } from "../reducers/skills.ts";
import { EVENT } from "../schemas.ts";
import {
  ALDA,
  admitted,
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
  if (isStray) return step.entity;
  // In a Circle a profile event is the member's card, on its own entity (ADR-023).
  if (step.type === EVENT.profileSet && foundingKeyOf(scope) !== null) {
    return cardEntity(scope, by.publicKey);
  }
  if (!step.type.startsWith("membership.")) return step.entity;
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
    // Standing members, so they can be summoned and their cards count (ADR-023).
    ...[ALDA, BRAN, CATO].map((person) => admitted(person)),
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

const LAMPORT_DISORDER = 5;
/** What citing a grant reads of a generated step. */
type Cites = { citesGrant: boolean; pick: number; lamport: number };

export function pickFrom<T>(items: readonly T[], pick: number): T | undefined {
  return items[pick % Math.max(items.length, 1)];
}

// Prefers a grant made to the acting persona, so that chains of authority form.
export function grantToCite(
  step: Cites,
  by: KeyPair,
  earlier: readonly SignedEvent[],
): SignedEvent | undefined {
  if (!step.citesGrant) return undefined;
  const grants = earlier.filter((e) => e.header.type === EVENT.roleGranted);
  // Gallant status is held, seldom cited: the working role is what an action needs.
  const own = grants.filter(
    (e) => e.payload?.grantee === by.publicKey && e.payload.role !== "gallant",
  );
  return pickFrom(own.length > 0 ? own : grants, step.pick);
}

// Usually after the cited grant, as an honest device would be; sometimes not.
export function lamportAfter(
  step: Cites,
  cited: SignedEvent | undefined,
): number {
  if (cited === undefined || step.pick % LAMPORT_DISORDER === 0) {
    return step.lamport;
  }
  return Math.max(step.lamport, cited.header.lamport + 1);
}
