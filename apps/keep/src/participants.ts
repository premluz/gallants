// Who an entity names, read once per entity while a page is served (ADR-021, decision 6).
import {
  EVENT,
  namesParticipants,
  participantsOf,
  type SignedEvent,
} from "@gallants/protocol";

type Load = (
  scope: string,
  entity: string,
  types: readonly string[],
) => Promise<SignedEvent[]>;

export function participantCache(
  load: Load,
  scope: string,
): (event: SignedEvent) => Promise<ReadonlySet<string>> {
  const named = new Map<string, ReadonlySet<string>>();
  return async (event) => {
    const { entity, visibility } = event.header;
    if (!namesParticipants(visibility)) return new Set<string>();
    const known = named.get(entity);
    if (known !== undefined) return known;
    // Redactions come along, so a withdrawn payload names no one.
    const found = participantsOf(await load(scope, entity, [EVENT.redacted]));
    named.set(entity, found);
    return found;
  };
}
