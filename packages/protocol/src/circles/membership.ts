// Membership as a state machine on one entity per persona and Circle (ADR-020,
// decisions 5 and 6). `ordered` is in protocol order, so each join meets the Charter's
// join mode and the invites used so far as they stood at that point.
import type { Hex } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import type { Authority } from "../reducers/authority.ts";
import { GRANTING_ACTION } from "../reducers/authority.ts";
import { EVENT, readText } from "../schemas.ts";
import type { CharterFields } from "./charter.ts";
import { type JoinMode, joinModeOf } from "./charter.ts";
import { isInviteCurrent, parseInvite, usesOf } from "./invite.ts";
import { foundingKeyOf, membershipEntity, type Visor } from "./scope.ts";

export type MembershipStatus = "requested" | "member" | "gone";

export type MembershipState = {
  status: MembershipStatus;
  visor: Visor;
  /** `created_at` of the step that made the persona a member; null while not one. */
  since: number | null;
  invited: boolean;
};

export type MembershipSkip =
  | "unauthorized"
  | "superseded"
  | "wrong_entity"
  | "not_circle"
  | "expelled";

const ACTIVE: readonly MembershipStatus[] = ["requested", "member"];

export interface MembershipLog {
  memberships: Map<Hex, MembershipState>;
  /** Joins each invite nonce has admitted, up to its `uses` (ADR-028, decision 11). */
  usedNonces: Map<string, number>;
}

function admitsByInvite(
  event: SignedEvent,
  authority: Authority,
  log: MembershipLog,
): boolean {
  const invite = parseInvite(event.payload?.invite);
  const { scope, lamport, created_at } = event.header;
  if (invite === null || invite.circle !== foundingKeyOf(scope)) return false;
  if (!isInviteCurrent(invite, created_at)) return false;
  const used = log.usedNonces.get(invite.nonce) ?? 0;
  if (used >= usesOf(invite)) return false;
  const holds = authority.canActThrough(
    invite.grant,
    scope,
    invite.key,
    lamport,
    GRANTING_ACTION,
    created_at,
  );
  if (holds) log.usedNonces.set(invite.nonce, used + 1);
  return holds;
}

function join(
  event: SignedEvent,
  authority: Authority,
  log: MembershipLog,
  mode: JoinMode,
): MembershipSkip | null {
  const { author, created_at, scope, lamport } = event.header;
  const current = log.memberships.get(author);
  const visor = event.payload?.visor === "named" ? "named" : "masked";
  // Joining again while in the Circle changes only the declared visor, as the
  // authority checks read it: the latest join decides (ADR-020, decision 8).
  if (current !== undefined && current.status !== "gone") {
    current.visor = visor;
    return null;
  }
  // An expelled persona waits for a Steward until the expulsion is lifted (ADR-028, 5).
  const expelled = authority.sanctions.expelledAt(scope, author, lamport);
  const invited = !expelled && admitsByInvite(event, authority, log);
  const isMember = !expelled && (invited || mode === "open");
  log.memberships.set(author, {
    status: isMember ? "member" : "requested",
    visor,
    since: isMember ? created_at : null,
    invited,
  });
  return null;
}

/** The persona a step is about: the author for its own steps, else the payload's. */
function subjectOf(event: SignedEvent): Hex | null {
  const { type, author } = event.header;
  if (type === EVENT.membershipJoined || type === EVENT.membershipLeft) {
    return author;
  }
  return event.payload === null ? null : readText(event.payload, "member");
}

function move(
  event: SignedEvent,
  state: MembershipState | undefined,
  expelled: boolean,
): MembershipSkip | null {
  const { type, created_at } = event.header;
  if (type === EVENT.membershipAdmitted) {
    if (state?.status !== "requested") return "superseded";
    if (expelled) return "expelled";
    state.status = "member";
    state.since = created_at;
    return null;
  }
  if (state === undefined || !ACTIVE.includes(state.status)) {
    return "superseded";
  }
  state.status = "gone";
  state.since = null;
  return null;
}

const BY_STEWARD = new Set<string>([
  EVENT.membershipAdmitted,
  EVENT.membershipRemoved,
]);

export const isMembershipEvent = (event: SignedEvent) =>
  event.header.type.startsWith("membership.");

/** Applies one membership event to `log`; returns why it changed nothing, if it did not. */
export function applyMembership(
  event: SignedEvent,
  authority: Authority,
  log: MembershipLog,
  charter: CharterFields,
): MembershipSkip | null {
  const { scope, entity, type } = event.header;
  if (foundingKeyOf(scope) === null) return "not_circle";
  const subject = subjectOf(event);
  if (subject === null) return null;
  if (entity !== membershipEntity(scope, subject)) return "wrong_entity";
  if (BY_STEWARD.has(type) && !authority.allows(event, GRANTING_ACTION)) {
    return "unauthorized";
  }
  if (type === EVENT.membershipJoined) {
    return join(event, authority, log, joinModeOf(charter));
  }
  const { lamport } = event.header;
  const expelled = authority.sanctions.expelledAt(scope, subject, lamport);
  return move(event, log.memberships.get(subject), expelled);
}

export const isExpulsion = (event: SignedEvent) =>
  event.header.type === EVENT.sanctionImposed &&
  event.payload?.kind === "expulsion";

/** A standing expulsion ends the membership where it stands (ADR-028, decision 5). */
export function applyExpulsion(
  event: SignedEvent,
  authority: Authority,
  log: MembershipLog,
): void {
  if (event.payload === null || !authority.sanctions.stands(event)) return;
  const state = log.memberships.get(readText(event.payload, "member"));
  if (state === undefined || !ACTIVE.includes(state.status)) return;
  state.status = "gone";
  state.since = null;
}

export function emptyMembershipLog(): MembershipLog {
  return { memberships: new Map(), usedNonces: new Map() };
}
