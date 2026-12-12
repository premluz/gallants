// ADR-023, decision 16: a Keep serves a persona what its standing admits, and a cursor
// only moves forward. When the device's own standing in a scope changes, events it
// passed over may now be its to read, so the scope is pulled again from the start;
// after a loss, what it may no longer read is deleted.
import {
  canRead,
  EVENT,
  type Hex,
  namesParticipants,
  parseEvent,
  participantsOf,
  type Readers,
  type SignedEvent,
} from "@gallants/protocol";
import { type SqlDriver, text } from "./sql.ts";
import type { PushOutcome } from "./wire.ts";

/** The payload field naming whose standing an event changes. */
const NAMES: Readonly<Record<string, string>> = {
  [EVENT.roleGranted]: "grantee",
  [EVENT.membershipAdmitted]: "member",
  [EVENT.membershipRemoved]: "member",
};
const LOSSES: ReadonlySet<string> = new Set([
  EVENT.roleRevoked,
  EVENT.membershipRemoved,
]);

function stored(db: SqlDriver, where: string, values: string[]): SignedEvent[] {
  return db
    .all(`select body from events where ${where}`, values)
    .map((row) => parseEvent(JSON.parse(text(row, "body"))))
    .filter((event) => event !== null);
}

/**
 * An agreement to assist reaching a persona who never joined the scope: a Marshal of
 * the assisted Chapter, served the Fellowship's roster only while one stands (decision
 * 15). What an earlier agreement's end hid may be theirs to read again.
 */
function lendsAnew(db: SqlDriver, event: SignedEvent, persona: Hex): boolean {
  const { type, scope } = event.header;
  if (type !== EVENT.assistAgreed) return false;
  const joined = stored(db, "scope = ? and type = ? and author = ?", [
    scope,
    EVENT.membershipJoined,
    persona,
  ]);
  return joined.length === 0;
}

/** Events that can move who holds a Muster's places (ADR-026, decision 6). */
const PLACE_CHANGES: ReadonlySet<string> = new Set([
  EVENT.musterAnswered,
  EVENT.musterEdited,
]);
const GOING = "going";

const isGoingAnswer = (event: SignedEvent) =>
  event.header.type === EVENT.musterAnswered && event.payload?.answer === GOING;

/** Whether the persona's latest own answer to the Muster is going. */
function answeredGoing(
  db: SqlDriver,
  { scope, entity }: { scope: string; entity: string },
  persona: Hex,
): boolean {
  const own = stored(
    db,
    "scope = ? and entity = ? and type = ? and author = ?",
    [scope, entity, EVENT.musterAnswered, persona],
  );
  const [latest] = own.sort((a, b) => b.header.lamport - a.header.lamport);
  return latest !== undefined && isGoingAnswer(latest);
}

function isAbout(db: SqlDriver, event: SignedEvent, persona: Hex): boolean {
  const { type, scope, entity } = event.header;
  if (lendsAnew(db, event, persona)) return true;
  // Q-035: a place may now be this persona's, and with it an `attendees` place passed.
  if (
    PLACE_CHANGES.has(type) &&
    answeredGoing(db, { scope, entity }, persona)
  ) {
    return true;
  }
  if (type === EVENT.roleRevoked) {
    // A revocation carries no name: it sits on the entity of the grant it ends.
    return stored(db, "scope = ? and entity = ? and type = ?", [
      scope,
      entity,
      EVENT.roleGranted,
    ]).some((grant) => grant.payload?.grantee === persona);
  }
  const field = NAMES[type];
  return field !== undefined && event.payload?.[field] === persona;
}

/** Deletes the scope's accepted events `persona` may not read; returns how many. */
export function forgetUnreadable(
  db: SqlDriver,
  scope: string,
  persona: Hex,
  readers: Readers,
): number {
  const log = stored(db, "scope = ? and status = 'accepted'", [scope]);
  const redactions = log.filter((e) => e.header.type === EVENT.redacted);
  const named = new Map<string, Set<string>>();
  const participants = (event: SignedEvent) => {
    const { entity, visibility } = event.header;
    if (!namesParticipants(visibility)) return new Set<string>();
    const known = named.get(entity);
    if (known !== undefined) return known;
    // Redactions come along, so a withdrawn payload names no one.
    const found = participantsOf([
      ...log.filter((e) => e.header.entity === entity),
      ...redactions,
    ]);
    named.set(entity, found);
    return found;
  };
  const gone = log.filter(
    (event) => !canRead(event, persona, readers, participants(event)),
  );
  db.transaction(() => {
    for (const event of gone) {
      db.run("delete from events where id = ?", [event.id]);
    }
  });
  return gone.length;
}

export type Session = { keep: string; scope: string; persona: Hex };

/**
 * Whether `fresh`, just stored from a page of this scope, changed the session's own
 * standing. If so the scope's cursor is dropped, and `readers` is asked only after a
 * loss. Events held already are never fresh, so the second pull does not restart.
 */
export function restand(
  db: SqlDriver,
  session: Session,
  fresh: readonly SignedEvent[],
  readers: () => Readers,
): boolean {
  const { keep, scope, persona } = session;
  const about = fresh.filter(
    (event) => event.header.scope === scope && isAbout(db, event, persona),
  );
  if (about.length === 0) return false;
  if (about.some((event) => LOSSES.has(event.header.type))) {
    forgetUnreadable(db, scope, persona, readers());
  }
  db.run("delete from cursors where keep = ? and scope = ?", [keep, scope]);
  return true;
}

/**
 * Q-035 (ADR-027): the persona's own going answer, accepted by the Keep, may give it a
 * place, and the Muster's place may have been passed while it held none. Its own events
 * never arrive fresh, so the cursor is dropped here and the next pull starts over.
 */
export function restandOnSent(
  db: SqlDriver,
  keep: string,
  sent: readonly SignedEvent[],
  outcomes: readonly PushOutcome[],
): void {
  const accepted = new Set(
    outcomes.filter((o) => o.status !== "rejected").map((o) => o.id),
  );
  const scopes = new Set(
    sent
      .filter((event) => accepted.has(event.id) && isGoingAnswer(event))
      .map((event) => event.header.scope),
  );
  for (const scope of scopes) {
    db.run("delete from cursors where keep = ? and scope = ?", [keep, scope]);
  }
}
