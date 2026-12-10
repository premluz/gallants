// A member's card in a Circle and a Steward's confirmation of a regulated craft
// (ADR-023, decisions 1 and 3).
import { canonicalize } from "../canonical.ts";
import type { MembershipState } from "../circles/membership.ts";
import { foundingKeyOf } from "../circles/scope.ts";
import { type Hex, sha256Hex } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT, readText } from "../schemas.ts";
import type { Authority } from "./authority.ts";
import { textFields } from "./profile.ts";

const CARD_CONTEXT = "gallants/v1/card";
// Entity ids are 128 bits (SPEC-003).
const ENTITY_HEX_LENGTH = 32;

export type CardState = { fields: { [name: string]: string } };
export type CardSkip = "not_card_entity" | "not_a_member";
type Memberships = { readonly [persona: string]: MembershipState };

/** One card per persona and Circle, so every party computes the same id. */
export function cardEntity(scope: string, persona: Hex): Hex {
  const digest = sha256Hex(
    canonicalize({ context: CARD_CONTEXT, scope, persona }),
  );
  return digest.slice(0, ENTITY_HEX_LENGTH);
}

export const isCard = (event: SignedEvent): boolean =>
  event.header.type === EVENT.profileSet &&
  foundingKeyOf(event.header.scope) !== null;

/**
 * Per-field last write wins, as a profile's is. A card counts only while its author's
 * membership stands, so leaving or being removed takes it off the roster. A field
 * written empty is unset.
 */
export function reduceCards(
  ordered: readonly SignedEvent[],
  memberships: Memberships,
  skip: (event: SignedEvent, reason: CardSkip) => void,
): { [persona: string]: CardState } {
  const cards = new Map<string, CardState>();
  for (const event of ordered) {
    if (!isCard(event)) continue;
    const { author, scope, entity } = event.header;
    if (entity !== cardEntity(scope, author)) {
      skip(event, "not_card_entity");
    } else if (memberships[author]?.status !== "member") {
      skip(event, "not_a_member");
    } else {
      const card = cards.get(author) ?? { fields: {} };
      cards.set(author, card);
      for (const [name, value] of textFields(event)) {
        if (value === "") delete card.fields[name];
        else card.fields[name] = value;
      }
    }
  }
  return Object.fromEntries(cards);
}

export type Confirmation = { member: string; craft: string; by: string };

export type Confirmations = {
  /** The crafts a Steward confirmed for each member, sorted. */
  confirmations: { [member: string]: string[] };
  /** Each standing confirmation by its event id, which its author redacts to end it. */
  confirmationEvents: { [id: string]: Confirmation };
};

/** A redacted confirmation is gone (ADR-023, decision 3). */
export function reduceConfirmations(
  ordered: readonly SignedEvent[],
  authority: Pick<Authority, "allows">,
  skip: (event: SignedEvent, reason: "unauthorized") => void,
): Confirmations {
  const confirmed = new Map<string, Set<string>>();
  const events: { [id: string]: Confirmation } = {};
  for (const event of ordered) {
    if (event.header.type !== EVENT.craftConfirmed) continue;
    if (!authority.allows(event, "manage_members")) {
      skip(event, "unauthorized");
    } else if (event.payload !== null) {
      const member = readText(event.payload, "member");
      const craft = readText(event.payload, "craft");
      confirmed.set(member, (confirmed.get(member) ?? new Set()).add(craft));
      events[event.id] = { member, craft, by: event.header.author };
    }
  }
  const confirmations = Object.fromEntries(
    [...confirmed].map(([member, crafts]) => [member, [...crafts].sort()]),
  );
  return { confirmations, confirmationEvents: events };
}
