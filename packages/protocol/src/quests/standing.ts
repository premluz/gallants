// Who may act on Quests and Musters (ADR-026, decisions 2, 5, 6 and 8), judged against
// the Charter and memberships as they stood at that point in protocol order.

import { CHARTER_YES } from "../chronicle/forms.ts";
import { circleStanding } from "../circles/circleStanding.ts";
import type { SignedEvent } from "../envelope.ts";
import type { Authority } from "../reducers/authority.ts";
import { QUESTS_DIRECT } from "./forms.ts";

export type QuestStanding = {
  pass(event: SignedEvent): void;
  mayPropose(event: SignedEvent): boolean;
  /** `manage_members`, the Steward's action, as REQ-106 names a Steward. */
  isSteward(event: SignedEvent): boolean;
  /** A grant allowing `join_quests`, or a Squire, who holds it without a grant. */
  mayJoin(event: SignedEvent): boolean;
  /** Whether the Charter, as it stands now, publishes proposals on arrival. */
  direct(): boolean;
};

export function questStanding(authority: Authority): QuestStanding {
  const circle = circleStanding(authority);
  return {
    pass: circle.pass,
    mayPropose: (event) => authority.allows(event, "propose_quest"),
    isSteward: (event) => authority.allows(event, "manage_members"),
    mayJoin: (event) =>
      authority.allows(event, "join_quests") ||
      (event.header.auth === null && circle.isMember(event.header.author)),
    direct: () => circle.charterField(QUESTS_DIRECT) === CHARTER_YES,
  };
}
