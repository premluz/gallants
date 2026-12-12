// What a Circle's own log reduces to: its Charter, its memberships, its vouches, and in
// the Order's log the Circles a Seneschal has recognized (ADR-020, decisions 2 to 7).
import type { Hex } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import type { Authority } from "../reducers/authority.ts";
import { ORDER_SCOPE } from "../reducers/skills.ts";
import { EVENT, readText } from "../schemas.ts";
import { type Assists, reduceAssists } from "./assists.ts";
import { applyCharter, type CharterFields, isCharterEvent } from "./charter.ts";
import {
  applyExpulsion,
  applyMembership,
  emptyMembershipLog,
  isExpulsion,
  isMembershipEvent,
  type MembershipLog,
  type MembershipState,
} from "./membership.ts";
import { type CircleKind, foundingKeyOf, isCircleKind } from "./scope.ts";

type Skip = (event: SignedEvent, reason: string) => void;

export type CircleState = {
  charter: CharterFields;
  memberships: { [persona: string]: MembershipState };
  /** Authorized vouchers per member, each counted once (REQ-071). */
  vouches: { [member: string]: string[] };
  /** Chapters this Circle agreed to assist (ADR-023, decision 15). */
  assists: Assists;
};

export type RecognizedCircles = { [foundingKey: string]: { kind: CircleKind } };

/** One pass, so each join meets the Charter as it stood at that point. */
export function reduceCircleLog(
  ordered: readonly SignedEvent[],
  authority: Authority,
  skip: Skip,
): CircleState {
  const charter: CharterFields = {};
  const log: MembershipLog = emptyMembershipLog();
  for (const event of ordered) {
    let reason: string | null = null;
    if (isCharterEvent(event)) reason = applyCharter(event, authority, charter);
    if (isMembershipEvent(event)) {
      reason = applyMembership(event, authority, log, charter);
    }
    if (isExpulsion(event)) applyExpulsion(event, authority, log);
    if (reason !== null) skip(event, reason);
  }
  return {
    charter,
    memberships: Object.fromEntries(log.memberships),
    vouches: reduceVouches(ordered, authority, skip),
    assists: reduceAssists(ordered, authority, skip),
  };
}

function reduceVouches(
  ordered: readonly SignedEvent[],
  authority: Authority,
  skip: Skip,
): { [member: string]: string[] } {
  const vouchers = new Map<Hex, Set<Hex>>();
  for (const event of ordered) {
    if (event.header.type !== EVENT.vouchGiven || event.payload === null) {
      continue;
    }
    const member = readText(event.payload, "member");
    const { scope, author } = event.header;
    if (foundingKeyOf(scope) === null) skip(event, "not_circle");
    else if (member === author) skip(event, "self_vouch");
    else if (!authority.allows(event, "vouch")) skip(event, "unauthorized");
    else vouchers.set(member, (vouchers.get(member) ?? new Set()).add(author));
  }
  return Object.fromEntries(
    [...vouchers].map(([member, by]) => [member, [...by].sort()]),
  );
}

/** Recognitions count only in the Order's scope, by an author who may manage it. */
export function reduceRecognitions(
  ordered: readonly SignedEvent[],
  authority: Authority,
  skip: Skip,
): RecognizedCircles {
  const circles: RecognizedCircles = {};
  for (const event of ordered) {
    if (event.header.type !== EVENT.circleRecognized) continue;
    if (event.header.scope !== ORDER_SCOPE) skip(event, "not_order");
    else if (!authority.allows(event, "manage_order")) {
      skip(event, "unauthorized");
    } else if (event.payload !== null) {
      const kind = event.payload.kind;
      if (isCircleKind(kind)) {
        circles[readText(event.payload, "circle")] = { kind };
      }
    }
  }
  return circles;
}
