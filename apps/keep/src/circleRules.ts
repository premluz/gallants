// What the Keep needs from a scope's log to hold Circles (ADR-020, decisions 2, 9, 10):
// whether a Circle is recognized, whether an event's author had the right to it, and
// which stored events a reader may see. Every rule is the protocol's (REQ-120).

import {
  canRead,
  EVENT,
  foundingKeyOf,
  type Hex,
  namesParticipants,
  ORDER_SCOPE,
  parseEvent,
  participantsOf,
  reduceEvents,
  type SignedEvent,
  scopeReaders,
} from "@gallants/protocol";
import { isTransferOf, originOf } from "./intake/transfers.ts";
import type { KeepStorage } from "./storage/keep-storage.ts";

/**
 * Events that decide who holds which role; every authorization check needs them. In a
 * Circle a role also needs its holder's visor and vouches, and a join the Charter's
 * join mode (ADR-020).
 */
const AUTHORITY_TYPES = [
  EVENT.roleGranted,
  EVENT.roleRevoked,
  EVENT.redacted,
  EVENT.membershipJoined,
  EVENT.vouchGiven,
  EVENT.charterSet,
];

/** Who is a member also turns on admissions, departures and removals. */
const READER_TYPES = [
  ...AUTHORITY_TYPES,
  EVENT.membershipAdmitted,
  EVENT.membershipLeft,
  EVENT.membershipRemoved,
];

const RECOGNITION_TYPES = [
  EVENT.roleGranted,
  EVENT.roleRevoked,
  EVENT.redacted,
  EVENT.circleRecognized,
];

/** Reducer skip reasons that mean the author had no right to the change (TEST-009). */
const REFUSED = new Set(["unauthorized", "not_owner", "not_a_circle"]);

/** The payload field naming whose Report a copy is (ADR-022, decision 7). */
const REPORTER = "reporter";

/** Steps a Report's creator may repeat, and how many the Keep takes (ADR-021). */
const CREATOR_STEPS: ReadonlySet<string> = new Set([
  EVENT.reportInfoAdded,
  EVENT.reportWithdrawn,
]);
export const FOLLOW_UP_CAP = 20;

/** Never matches an entity id, for loads that want only `types`. */
const NO_ENTITY = "";

function parseStored(body: string): SignedEvent {
  const event = parseEvent(JSON.parse(body));
  if (event === null) throw new Error("a stored event is corrupt");
  return event;
}

export class CircleRules {
  private readonly storage: KeepStorage;
  private readonly root: Hex;

  constructor(storage: KeepStorage, root: Hex) {
    this.storage = storage;
    this.root = root;
  }

  private async load(
    scope: string,
    entity: string,
    types: readonly string[],
  ): Promise<SignedEvent[]> {
    return (await this.storage.relevant(scope, entity, types)).map(parseStored);
  }

  /** A Circle's events wait for a Seneschal's recognition (ADR-020, decision 2). */
  async isRecognized(scope: string): Promise<boolean> {
    const key = foundingKeyOf(scope);
    if (key === null) return true;
    const order = await this.load(ORDER_SCOPE, NO_ENTITY, RECOGNITION_TYPES);
    return Object.hasOwn(reduceEvents(order, this.root).circles, key);
  }

  /**
   * Reduces only what can decide this event: its own entity and the scope's role and
   * membership events. Reducing the whole scope per event was quadratic.
   */
  async refusal(
    event: SignedEvent,
    stamped: ReadonlySet<string>,
  ): Promise<string | null> {
    const { scope, entity, author, type } = event.header;
    if (!(await this.isRecognized(scope))) return "unrecognized";
    if (type === EVENT.reportSubmitted && !stamped.has(event.id)) {
      // A member answers for a Report; anyone else pays for it (ADR-021, decision 9).
      const pays =
        !(await this.isMember(scope, author)) &&
        !(await this.isTransfer(event));
      if (pays) return "stamp_required";
    }
    const relevant = await this.load(scope, entity, AUTHORITY_TYPES);
    if (CREATOR_STEPS.has(type)) {
      const followUps = relevant.filter(
        (e) => e.header.author === author && CREATOR_STEPS.has(e.header.type),
      );
      if (followUps.length >= FOLLOW_UP_CAP) return "too_many_follow_ups";
    }
    const reason = reduceEvents([...relevant, event], this.root).skipped[
      event.id
    ];
    return reason !== undefined && REFUSED.has(reason) ? reason : null;
  }

  /**
   * Whether this Report is the copy of one this Keep holds, which stands transferred
   * to this scope under this entity id by the copy's own author (ADR-022, decision 8).
   */
  private async isTransfer(copy: SignedEvent): Promise<boolean> {
    const origin = originOf(copy);
    if (origin === null || !(await this.isRecognized(origin.scope))) {
      return false;
    }
    const log = await this.load(origin.scope, origin.entity, AUTHORITY_TYPES);
    return isTransferOf(log, this.root, origin.entity, copy);
  }

  /** Circles holding a Report passed on that names this key as its reporter. */
  reportedFor(persona: Hex): Promise<string[]> {
    return this.storage.circlesNaming(persona, EVENT.reportSubmitted, REPORTER);
  }

  async isMember(scope: string, persona: Hex): Promise<boolean> {
    const log = await this.load(scope, NO_ENTITY, READER_TYPES);
    return scopeReaders(log, scope, this.root).isMember(persona);
  }

  /**
   * Whether the persona may pull the scope at all: a member, or the creator or named
   * reporter of a Report there, who is then served only what `visible` admits
   * (ADR-021, decision 7; ADR-022, decision 7).
   */
  async pulls(scope: string, persona: Hex): Promise<boolean> {
    const report = EVENT.reportSubmitted;
    return (
      (await this.isMember(scope, persona)) ||
      (await this.storage.wrote(scope, persona, report)) ||
      (await this.storage.names(scope, persona, report, REPORTER))
    );
  }

  /** The bodies `persona` may read, in order; the rest are left out, headers too. */
  async visible(
    scope: string,
    persona: Hex,
    bodies: readonly string[],
  ): Promise<unknown[]> {
    const log = await this.load(scope, NO_ENTITY, READER_TYPES);
    const readers = scopeReaders(log, scope, this.root);
    const named = new Map<string, ReadonlySet<string>>();
    const participants = async (event: SignedEvent) => {
      const { entity, visibility } = event.header;
      if (!namesParticipants(visibility)) return new Set<string>();
      const known = named.get(entity);
      if (known !== undefined) return known;
      // Redactions come along, so a withdrawn payload names no one.
      const found = participantsOf(
        await this.load(scope, entity, [EVENT.redacted]),
      );
      named.set(entity, found);
      return found;
    };
    const shown: unknown[] = [];
    for (const body of bodies) {
      const event = parseStored(body);
      if (canRead(event, persona, readers, await participants(event))) {
        shown.push(JSON.parse(body));
      }
    }
    return shown;
  }
}
