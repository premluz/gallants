// A Warden's removal erases like a redaction (ADR-028, decision 3), but only Chronicle
// and Quest content: the authority and dispatch reducers need every other payload.
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import { withoutPayload } from "../redaction.ts";
import { readText } from "../schemas.ts";
import { REMOVAL_AUDIENCE } from "./forms.ts";

/** Removing an item's first event also erases the events that carry its words. */
const CARRIERS: Readonly<Record<string, readonly string[]>> = {
  [EVENT.postPublished]: [EVENT.postEdited],
  [EVENT.questProposed]: [EVENT.questEdited, EVENT.questUpdate],
  [EVENT.musterProposed]: [EVENT.musterEdited, EVENT.musterPlaced],
};

const REMOVABLE: ReadonlySet<string> = new Set([
  ...Object.keys(CARRIERS),
  ...Object.values(CARRIERS).flat(),
  EVENT.commentAdded,
  EVENT.commentEdited,
]);

export type RemovalCheck = "not_removable" | "wrong_visibility" | null;

/** Whether `removal` may name `target`, which it names by id. */
export function removalCheck(
  removal: SignedEvent,
  target: SignedEvent,
): RemovalCheck {
  if (removal.header.visibility !== REMOVAL_AUDIENCE) return "wrong_visibility";
  const { type, scope } = target.header;
  const fits = REMOVABLE.has(type) && scope === removal.header.scope;
  return fits ? null : "not_removable";
}

const targetOf = (removal: SignedEvent) =>
  removal.payload === null ? null : readText(removal.payload, "target");

function carries(event: SignedEvent, target: SignedEvent): boolean {
  if (event.header.scope !== target.header.scope) return false;
  if (target.header.type === EVENT.commentAdded) {
    return (
      event.header.type === EVENT.commentEdited &&
      event.payload?.comment === target.id
    );
  }
  const carriers = CARRIERS[target.header.type] ?? [];
  return (
    carriers.includes(event.header.type) &&
    event.header.entity === target.header.entity
  );
}

/**
 * The ids among `candidates` whose payload a removal erases: its target and, for a
 * post, Quest, Muster or comment, the edits and updates that repeat its words. The
 * caller has checked that the removal's author may remove.
 */
export function erasedByRemoval(
  removal: SignedEvent,
  candidates: readonly SignedEvent[],
): string[] {
  const id = targetOf(removal);
  const target = candidates.find((event) => event.id === id);
  if (target === undefined || removalCheck(removal, target) !== null) return [];
  return [
    target.id,
    ...candidates
      .filter((event) => carries(event, target))
      .map((event) => event.id),
  ];
}

/** Strips the payloads that the removals `stands` accepts erase. */
export function honorRemovals(
  ordered: readonly SignedEvent[],
  stands: (removal: SignedEvent) => boolean,
): SignedEvent[] {
  const erased = new Set<string>();
  for (const event of ordered) {
    if (event.header.type !== EVENT.contentRemoved || !stands(event)) continue;
    for (const id of erasedByRemoval(event, ordered)) erased.add(id);
  }
  return ordered.map((event) =>
    erased.has(event.id) ? withoutPayload(event) : event,
  );
}
