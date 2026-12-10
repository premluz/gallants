// A Circle's roster (ADR-023, decision 4): one entry per standing member, joined from
// the card, the membership, Gallant status, confirmed crafts and recorded Deeds. A
// reader sees of a card what the Keep served them: availability reaches Marshals only.
import type { Visor } from "../circles/scope.ts";
import type { ScopeState } from "../reduce.ts";

export type RosterEntry = {
  persona: string;
  visor: Visor;
  /** The member's clock when they became one; advisory. */
  since: number | null;
  /** Gallant status; a member without it is a Squire. */
  isGallant: boolean;
  /** The card's fields; empty until the member's card has arrived. */
  fields: { [name: string]: string };
  /** Regulated crafts a Steward confirmed (REQ-067). */
  confirmed: string[];
  vouches: number;
  /** Deeds recorded for this persona in this Circle (REQ-071). */
  deeds: number;
};

type RosterSource = Pick<
  ScopeState,
  "memberships" | "cards" | "grants" | "confirmations" | "vouches" | "deeds"
>;

function countBy(keys: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}

/** Sorted by persona key, so every device lists alike. */
export function rosterOf(state: RosterSource): RosterEntry[] {
  const gallants = new Set(
    Object.values(state.grants)
      .filter((grant) => grant.role === "gallant" && grant.stands)
      .filter((grant) => !grant.revoked)
      .map((grant) => grant.grantee),
  );
  const deeds = countBy(Object.values(state.deeds).map((deed) => deed.gallant));
  return Object.entries(state.memberships)
    .filter(([, membership]) => membership.status === "member")
    .map(([persona, membership]) => ({
      persona,
      visor: membership.visor,
      since: membership.since,
      isGallant: gallants.has(persona),
      fields: { ...state.cards[persona]?.fields },
      confirmed: [...(state.confirmations[persona] ?? [])],
      vouches: state.vouches[persona]?.length ?? 0,
      deeds: deeds.get(persona) ?? 0,
    }))
    .sort((a, b) => (a.persona < b.persona ? -1 : 1));
}
