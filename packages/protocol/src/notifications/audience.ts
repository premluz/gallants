// Whom each notification type is for (ADR-029, decision 2). Reading the event is
// already settled by sync or by the Keep's serving rules; this says whether it is
// addressed to the persona, from the scope's state.
import type { Hex } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import type { Role } from "../permissions.ts";
import type { ScopeState } from "../reduce.ts";
import { EVENT } from "../schemas.ts";
import type { NotificationType } from "./table.ts";

export type Addressee = {
  persona: Hex;
  /** Whether the persona holds `role` in the event's scope. */
  holds: (role: Role) => boolean;
};

type Rule = (
  event: SignedEvent,
  state: ScopeState,
  to: Addressee,
  byId: ReadonlyMap<string, SignedEvent>,
) => boolean;

const field = (event: SignedEvent | undefined, name: string): unknown =>
  event?.payload?.[name];

const summoned: Rule = (event, state, { persona }) =>
  state.summonses[event.header.entity]?.subject === persona;

const reporterOf = (state: ScopeState, entity: string) => {
  const report = state.reports[entity];
  return report === undefined ? [] : [report.creator, report.subject];
};

function questFollowers(state: ScopeState, entity: string): Hex[] {
  const quest = state.quests.quests[entity];
  if (quest !== undefined) return [...quest.places, ...quest.waiting];
  const muster = state.quests.musters[entity];
  if (muster === undefined) return [];
  return [...muster.places, ...Object.keys(muster.answers)];
}

function grantee(event: SignedEvent, state: ScopeState): unknown {
  if (event.header.type === EVENT.roleGranted) return field(event, "grantee");
  const grant = Object.values(state.grants).find(
    (g) => g.entity === event.header.entity,
  );
  return grant?.grantee;
}

function sanctioned(
  event: SignedEvent,
  byId: ReadonlyMap<string, SignedEvent>,
): unknown {
  if (event.header.type === EVENT.sanctionImposed) {
    return field(event, "member");
  }
  const sanction = field(event, "sanction");
  return typeof sanction === "string"
    ? field(byId.get(sanction), "member")
    : null;
}

const RULES: Readonly<Partial<Record<NotificationType, Rule>>> = {
  summons: (event, _s, { persona }) => field(event, "gallant") === persona,
  summons_confirmed: summoned,
  summons_released: summoned,
  report_info: (event, state, { persona }) =>
    reporterOf(state, event.header.entity).includes(persona),
  report_status: (event, state, { persona }) =>
    state.reports[event.header.entity]?.creator === persona,
  report_new: (_e, _s, { holds }) => holds("warden"),
  news_urgent: (_e, state, { persona }) =>
    state.memberships[persona]?.status === "member",
  quest_update: (event, state, { persona }) =>
    questFollowers(state, event.header.entity).includes(persona),
  membership: (event, _s, { persona }) => field(event, "member") === persona,
  role: (event, state, { persona }) => grantee(event, state) === persona,
  sanction: (event, _s, { persona }, byId) =>
    sanctioned(event, byId) === persona,
};

/** Whether an event of `type` is for this persona; never for its own events. */
export function isAddressedTo(
  type: NotificationType,
  event: SignedEvent,
  state: ScopeState,
  to: Addressee,
  byId: ReadonlyMap<string, SignedEvent> = new Map(),
): boolean {
  if (event.header.author === to.persona) return false;
  return RULES[type]?.(event, state, to, byId) ?? false;
}
