// A Fellowship assists a Chapter (ADR-023, decision 15): a holder of `manage_members`
// in the Fellowship writes `assist.agreed` naming the Chapter, and ends it by redacting
// that event. While one stands, the Chapter's Marshals are served the Fellowship's
// roster and may summon its members in the Chapter's own scope.
import type { Hex } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import type { Authority } from "../reducers/authority.ts";
import { EVENT, readText } from "../schemas.ts";
import { foundingKeyOf } from "./scope.ts";

type Skip = (event: SignedEvent, reason: string) => void;

/** One standing agreement: its event, which only its author can redact, and who that is. */
export type Assist = { event: string; by: Hex };
/** Standing agreements by the Chapter's founding key. */
export type Assists = { [chapter: string]: Assist[] };

/** Whether a member of `fellowship` (a scope) may be summoned: decided by who holds it. */
export type Fellows = (fellowship: string, gallant: Hex) => boolean;

/**
 * All an assisted Chapter's Marshal is served from the Fellowship's scope, with the
 * agreement itself and the redactions of these. The Charter is among them because its
 * join mode decides who a join made a member.
 */
export const ASSIST_ROSTER_TYPES: readonly string[] = [
  EVENT.charterSet,
  EVENT.profileSet,
  EVENT.membershipJoined,
  EVENT.membershipAdmitted,
  EVENT.membershipLeft,
  EVENT.membershipRemoved,
  EVENT.roleGranted,
  EVENT.roleRevoked,
  EVENT.vouchGiven,
  EVENT.craftConfirmed,
  EVENT.assistAgreed,
];

/** `ordered` has had its redactions honored, so an ended agreement has no payload. */
export function reduceAssists(
  ordered: readonly SignedEvent[],
  authority: Pick<Authority, "allows">,
  skip: Skip,
): Assists {
  const assists: Assists = {};
  for (const event of ordered) {
    if (event.header.type !== EVENT.assistAgreed) continue;
    const own = foundingKeyOf(event.header.scope);
    if (own === null) skip(event, "not_circle");
    else if (!authority.allows(event, "manage_members")) {
      skip(event, "unauthorized");
    } else if (event.payload !== null) {
      const chapter = readText(event.payload, "chapter");
      if (chapter === own) skip(event, "self_assist");
      else {
        const made = { event: event.id, by: event.header.author };
        assists[chapter] = [...(assists[chapter] ?? []), made];
      }
    }
  }
  return assists;
}

/** Whether the Fellowship whose state this is assists the Chapter founded by `chapter`. */
export function isAssisting(
  state: { readonly assists: Assists },
  chapter: Hex,
): boolean {
  return (state.assists[chapter]?.length ?? 0) > 0;
}
