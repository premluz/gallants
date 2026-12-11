// Who may write to the Chronicle (ADR-025, decisions 2 and 5 to 8), decided against the
// Charter and the memberships as they stood at that point in protocol order, so a
// Squire's post stands or falls by the `squires_post` field of its own time.
import { applyCharter, type CharterFields } from "../circles/charter.ts";
import {
  applyMembership,
  isMembershipEvent,
  type MembershipLog,
} from "../circles/membership.ts";
import { foundingKeyOf } from "../circles/scope.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import type { Authority } from "../reducers/authority.ts";
import { ORDER_SCOPE } from "../reducers/skills.ts";
import { CHARTER_YES, DEED_NOTICES, SQUIRES_POST } from "./forms.ts";

/** The audience a Chronicle event must carry in its scope, or null where none may. */
export function chronicleVisibility(scope: string): string | null {
  if (scope === ORDER_SCOPE) return "members";
  return foundingKeyOf(scope) === null ? null : "circle";
}

export type Standing = {
  /** Brings the Charter and memberships up to `event`, which comes next in order. */
  pass(event: SignedEvent): void;
  mayPublishNews(event: SignedEvent): boolean;
  /** A member post, a comment: a grant allowing it, or a Squire the Charter allows. */
  mayPost(event: SignedEvent): boolean;
  /** A reaction: any member, or a role holder who may post. */
  mayReact(event: SignedEvent): boolean;
  mayNotice(event: SignedEvent): boolean;
  /** Whether the Charter, as it stands now, lets Marshals post Deed notices. */
  deedNoticesOn(): boolean;
};

/**
 * In the Order's scope there are no memberships: who is a member of the Order is
 * decided by the Keep from other scopes (decision 1), so the reducer takes the
 * comments and reactions it is served there.
 */
export function chronicleStanding(authority: Authority): Standing {
  const charter: CharterFields = {};
  const log: MembershipLog = { memberships: new Map(), usedNonces: new Set() };
  const isOrder = (event: SignedEvent) => event.header.scope === ORDER_SCOPE;
  const isMember = (event: SignedEvent) =>
    log.memberships.get(event.header.author)?.status === "member";
  const isSquireAllowed = (event: SignedEvent) =>
    event.header.auth === null &&
    isMember(event) &&
    charter[SQUIRES_POST] === CHARTER_YES;
  return {
    pass(event) {
      // Skip reasons for these are recorded by the Circle log's own pass.
      if (event.header.type === EVENT.charterSet) {
        applyCharter(event, authority, charter);
      } else if (isMembershipEvent(event)) {
        applyMembership(event, authority, log, charter);
      }
    },
    mayPublishNews: (event) => authority.allows(event, "publish_circle_news"),
    mayPost: (event) =>
      isOrder(event) ||
      authority.allows(event, "post_in_circle") ||
      isSquireAllowed(event),
    mayReact: (event) =>
      isOrder(event) ||
      isMember(event) ||
      authority.allows(event, "post_in_circle"),
    mayNotice: (event) =>
      !isOrder(event) && authority.allows(event, "dispatch_calls"),
    deedNoticesOn: () => charter[DEED_NOTICES] === CHARTER_YES,
  };
}
