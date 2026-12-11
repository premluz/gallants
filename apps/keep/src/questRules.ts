// Quests and Musters on the Keep (ADR-026, decisions 4, 7 and 9). A member of the Order
// outside a Circle is served the Order-wide events of what a Steward listed there, and
// nothing else from that scope, as a lent roster is served (ADR-023, decision 15). An
// `attendees` place goes to those the protocol's `attendeesOf` names.
import {
  attendeesOf,
  EVENT,
  type Hex,
  type Listing,
  listingsOf,
  namesAttendees,
  type QuestsState,
  reduceEvents,
  type SignedEvent,
} from "@gallants/protocol";
import { NO_ENTITY, QUEST_TYPES, READER_TYPES } from "./ruleTables.ts";

type Load = (
  scope: string,
  entity: string,
  types: readonly string[],
) => Promise<SignedEvent[]>;

/** The audience an Order-wide proposal and every event of its entity carry. */
const ORDER_WIDE = "circle+members";
const NO_ONE: ReadonlySet<string> = new Set();

type Reduced = { events: SignedEvent[]; state: QuestsState };

function listedOf(state: QuestsState): Set<string> {
  return new Set(
    [...Object.entries(state.quests), ...Object.entries(state.musters)]
      .filter(([, item]) => item.listed)
      .map(([entity]) => entity),
  );
}

function targetOf(event: SignedEvent): string | null {
  const target = event.payload?.target;
  return typeof target === "string" ? target : null;
}

export class QuestRules {
  private readonly load: Load;
  private readonly root: Hex;
  private readonly isOrderMember: (persona: Hex) => Promise<boolean>;

  constructor(
    load: Load,
    root: Hex,
    isOrderMember: (persona: Hex) => Promise<boolean>,
  ) {
    this.load = load;
    this.root = root;
    this.isOrderMember = isOrderMember;
  }

  private async reduced(scope: string): Promise<Reduced> {
    const types = [...READER_TYPES, ...QUEST_TYPES];
    const events = await this.load(scope, NO_ENTITY, types);
    return { events, state: reduceEvents(events, this.root).quests };
  }

  /**
   * What a persona outside the Circle is served from it, or null when they are no
   * member of the Order or nothing there is listed: the listed entities' events and
   * the redactions of those events.
   */
  async lent(
    scope: string,
    persona: Hex,
  ): Promise<((event: SignedEvent) => boolean) | null> {
    if (!(await this.isOrderMember(persona))) return null;
    const { events, state } = await this.reduced(scope);
    const listed = listedOf(state);
    if (listed.size === 0) return null;
    const reads = (event: SignedEvent) =>
      event.header.visibility === ORDER_WIDE && listed.has(event.header.entity);
    const served = new Set(events.filter(reads).map((event) => event.id));
    return (event) =>
      reads(event) ||
      (event.header.type === EVENT.redacted &&
        served.has(targetOf(event) ?? ""));
  }

  /** Who reads each `attendees` event of the scope, reduced once per page. */
  attendees(
    scope: string,
  ): (event: SignedEvent) => Promise<ReadonlySet<string>> {
    let state: Promise<QuestsState> | null = null;
    return async (event) => {
      if (!namesAttendees(event.header.visibility)) return NO_ONE;
      state ??= this.reduced(scope).then((found) => found.state);
      return attendeesOf(await state, event.header.entity);
    };
  }

  /**
   * What the scope offers a persona's search: everything published to a member, the
   * listed to a member of the Order, nothing to anyone else.
   */
  async listings(
    scope: string,
    persona: Hex,
    isMember: boolean,
  ): Promise<Listing[]> {
    if (!isMember && !(await this.isOrderMember(persona))) return [];
    const { state } = await this.reduced(scope);
    const all = listingsOf(scope, state);
    if (isMember) return all;
    const listed = listedOf(state);
    return all.filter((listing) => listed.has(listing.entity));
  }
}
