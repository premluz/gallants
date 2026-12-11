// What a device's persona may do with Quests in each Circle it is a member of
// (ADR-026, decisions 2 and 6), from the same table the Keep enforces (REQ-120). The
// grant that allows an action is the one the event then carries.
import { type Hex, personaScopeOf } from "@gallants/protocol";
import { AREA_FIELD } from "../account/profileFields.ts";
import { heldGrant, type Joined } from "./chronicleRights.ts";
import type { CircleSource } from "./circleView.ts";
import type { QuestRights } from "./questMessages.ts";

function areaOf(source: CircleSource, persona: Hex): string | null {
  const profile = source.state(personaScopeOf(persona)).profiles[persona];
  return profile?.fields[AREA_FIELD] ?? null;
}

export function questRights(
  source: CircleSource,
  { scope, persona }: Joined,
): QuestRights {
  const state = source.state(scope);
  const readers = source.readers(scope);
  const grant = (action: Parameters<typeof heldGrant>[3]) =>
    heldGrant(state, readers, persona, action);
  const proposeGrant = grant("propose_quest");
  const joinGrant = grant("join_quests");
  return {
    scope,
    name: state.charter.name ?? "",
    persona,
    cell: areaOf(source, persona),
    mayPropose: proposeGrant !== null,
    proposeGrant,
    mayJoin: joinGrant !== null || readers.isMember(persona),
    joinGrant,
    stewardGrant: grant("manage_members"),
  };
}
