// Which stored events a reader is served from a scope (ADR-020, decision 9): what the
// protocol's `canRead` admits, and what a lent scope opens to a reader outside it
// (ADR-023, decision 15; ADR-026, decision 4). Unseen events go, headers too.
import {
  canRead,
  foundingKeyOf,
  type Hex,
  namesParticipants,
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
  /** The Order's sanction log, which holds in every Circle (ADR-028, decision 4). */
  orderLog(scope: string): Promise<SignedEvent[]>;
  /** Records first deliveries for the audit log (ADR-028, decision 8). */
  deliver(persona: Hex, events: readonly string[], at: number): Promise<void>;
  now(): number;
};

/** A restricted event of a Circle served to someone other than its author. */
function isAudited(event: SignedEvent, reader: Hex): boolean {
  const { scope, visibility, author } = event.header;
  if (foundingKeyOf(scope) === null || author === reader) return false;
  const byRole = visibility.split("+").some((a) => a.startsWith("role:"));
  return byRole || namesParticipants(visibility);
}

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

/**
 * The bodies `persona` may read, in order; the rest are left out, headers too.
 * `record` is false only when asking whom to wake: nothing is served then.
 */
export async function visibleTo(
  by: Serving,
  scope: string,
  persona: Hex,
  bodies: readonly string[],
  record = true,
): Promise<unknown[]> {
  const log = await by.load(scope, NO_ENTITY, READER_TYPES);
  // Only the reader's own membership of the Order is asked (ADR-025, decision 1).
  const inOrder = scope === ORDER_SCOPE && (await by.isOrderMember(persona));
  const isOrderMember = (reader: Hex) => inOrder && reader === persona;
  const now = by.now();
  const orderLog = await by.orderLog(scope);
  const readers = scopeReaders(
    [...log, ...orderLog],
    scope,
    by.root,
    isOrderMember,
    now,
  );
  const lent = readers.isMember(persona)
    ? null
    : await lentTo(by, scope, persona);
  const participants = participantCache(by.load, scope);
  const attendees = by.attendees(scope);
  const shown: unknown[] = [];
  const delivered: string[] = [];
  for (const body of bodies) {
    const event = parseStored(body);
    const named = await participants(event);
    const reads =
      canRead(event, persona, readers, named, await attendees(event)) ||
      lent?.(event) === true;
    if (reads) shown.push(JSON.parse(body));
    if (reads && isAudited(event, persona)) delivered.push(event.id);
  }
  if (record) await by.deliver(persona, delivered, now);
  return shown;
}
