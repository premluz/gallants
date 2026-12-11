// Which stored events a reader is served from a scope (ADR-020, decision 9): what the
// protocol's `canRead` admits, and what a lent scope opens to a reader outside it
// (ADR-023, decision 15; ADR-026, decision 4). Unseen events go, headers too.
import {
  canRead,
  type Hex,
  ORDER_SCOPE,
  parseEvent,
  type SignedEvent,
  scopeReaders,
} from "@gallants/protocol";
import { participantCache } from "./participants.ts";
import { NO_ENTITY, READER_TYPES } from "./ruleTables.ts";

type Load = (
  scope: string,
  entity: string,
  types: readonly string[],
) => Promise<SignedEvent[]>;

type Lent = (
  scope: string,
  persona: Hex,
) => Promise<((event: SignedEvent) => boolean) | null>;

export type Serving = {
  load: Load;
  root: Hex;
  isOrderMember(persona: Hex): Promise<boolean>;
  /** Each way a reader outside the Circle may be lent part of its scope. */
  lenders: readonly Lent[];
  attendees(
    scope: string,
  ): (event: SignedEvent) => Promise<ReadonlySet<string>>;
};

export function parseStored(body: string): SignedEvent {
  const event = parseEvent(JSON.parse(body));
  if (event === null) throw new Error("a stored event is corrupt");
  return event;
}

async function lentTo(by: Serving, scope: string, persona: Hex) {
  const found: ((event: SignedEvent) => boolean)[] = [];
  for (const lender of by.lenders) {
    const reads = await lender(scope, persona);
    if (reads !== null) found.push(reads);
  }
  return (event: SignedEvent) => found.some((reads) => reads(event));
}

/** The bodies `persona` may read, in order; the rest are left out, headers too. */
export async function visibleTo(
  by: Serving,
  scope: string,
  persona: Hex,
  bodies: readonly string[],
): Promise<unknown[]> {
  const log = await by.load(scope, NO_ENTITY, READER_TYPES);
  // Only the reader's own membership of the Order is asked (ADR-025, decision 1).
  const inOrder = scope === ORDER_SCOPE && (await by.isOrderMember(persona));
  const isOrderMember = (reader: Hex) => inOrder && reader === persona;
  const readers = scopeReaders(log, scope, by.root, isOrderMember);
  const lent = readers.isMember(persona)
    ? null
    : await lentTo(by, scope, persona);
  const participants = participantCache(by.load, scope);
  const attendees = by.attendees(scope);
  const shown: unknown[] = [];
  for (const body of bodies) {
    const event = parseStored(body);
    const named = await participants(event);
    const reads =
      canRead(event, persona, readers, named, await attendees(event)) ||
      lent?.(event) === true;
    if (reads) shown.push(JSON.parse(body));
  }
  return shown;
}
