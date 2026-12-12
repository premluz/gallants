// The Charter and memberships as they stood at one point in protocol order, for the
// reducers that judge each event by its own time (ADR-025, ADR-026).
import type { Hex } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import type { Authority } from "../reducers/authority.ts";
import { applyCharter, type CharterFields } from "./charter.ts";
import {
  applyExpulsion,
  applyMembership,
  emptyMembershipLog,
  isExpulsion,
  isMembershipEvent,
  type MembershipLog,
} from "./membership.ts";

export type CircleStanding = {
  /** Brings the Charter and memberships up to `event`, which comes next in order. */
  pass(event: SignedEvent): void;
  /** A Charter field as it stands now. */
  charterField(name: string): string | undefined;
  isMember(persona: Hex): boolean;
};

export function circleStanding(authority: Authority): CircleStanding {
  const charter: CharterFields = {};
  const log: MembershipLog = emptyMembershipLog();
  return {
    pass(event) {
      // Skip reasons for these are recorded by the Circle log's own pass.
      if (event.header.type === EVENT.charterSet) {
        applyCharter(event, authority, charter);
      } else if (isMembershipEvent(event)) {
        applyMembership(event, authority, log, charter);
      } else if (isExpulsion(event)) {
        applyExpulsion(event, authority, log);
      }
    },
    charterField: (name) => charter[name],
    isMember: (persona) => log.memberships.get(persona)?.status === "member",
  };
}
