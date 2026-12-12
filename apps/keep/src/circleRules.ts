// What the Keep needs from a scope's log to hold Circles (ADR-020, decisions 2, 9, 10):
// whether a Circle is recognized, whether an event's author had the right to it, and
// which stored events a reader may see. Every rule is the protocol's (REQ-120).

import {
  EVENT,
  foundingKeyOf,
  type Hex,
  ORDER_SCOPE,
  reduceEvents,
  type SignedEvent,
  scopeReaders,
} from "@gallants/protocol";
import { AssistRules } from "./assistRules.ts";
import { isTransferOf, originOf } from "./intake/transfers.ts";
import { ModerationRules } from "./moderationRules.ts";
import { OrderRules } from "./orderRules.ts";
import { QuestRules } from "./questRules.ts";
import {
  AUTHORITY_TYPES,
  CREATOR_STEPS,
  FOLLOW_UP_CAP,
  GALLANT,
  missingOf,
  NO_ENTITY,
  ORDER_MEMBER_WRITES,
  READER_TYPES,
  RECOGNITION_TYPES,
  REFERENCE_HOPS,
  REFUSED,
  REPORTER,
  referencesOf,
} from "./ruleTables.ts";
import { parseStored, type Serving, visibleTo } from "./serving.ts";
import type { KeepStorage } from "./storage/keep-storage.ts";

export class CircleRules {
  private readonly storage: KeepStorage;
  private readonly root: Hex;
  private readonly assists: AssistRules;
  private readonly order: OrderRules;
  readonly quests: QuestRules;
  readonly moderation: ModerationRules;
  private readonly serving: Serving;

  constructor(storage: KeepStorage, root: Hex, now: () => number) {
    this.storage = storage;
    this.root = root;
    this.assists = new AssistRules(
      (...at) => this.load(...at),
      root,
      (fellowship) => storage.agreedChapters(fellowship),
    );
    this.order = new OrderRules((...at) => this.load(...at), storage, root, {
      isRecognized: (scope) => this.isRecognized(scope),
      isMember: (scope, persona) => this.isMember(scope, persona),
    });
    const load = (scope: string, entity: string, types: readonly string[]) =>
      this.load(scope, entity, types);
    const isOrderMember = (persona: Hex) => this.order.isMember(persona);
    this.quests = new QuestRules(load, root, isOrderMember);
    const lenders = [this.assists, this.quests].map(
      (rules) => (scope: string, persona: Hex) => rules.lent(scope, persona),
    );
    const attendees = (scope: string) => this.quests.attendees(scope);
    this.moderation = new ModerationRules(load, storage, root, now);
    const orderLog = (scope: string) => this.moderation.orderSanctions(scope);
    const deliver = storage.noteDeliveries.bind(storage);
    const at = { orderLog, deliver, now };
    this.serving = { load, root, isOrderMember, lenders, attendees, ...at };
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
   * Reduces only what can decide this event: its own entity, the entities it leads
   * to, and the scope's role and membership events. Reducing the whole scope per
   * event was quadratic.
   */
  async refusal(
    event: SignedEvent,
    stamped: ReadonlySet<string>,
  ): Promise<string | null> {
    const { scope, author, type } = event.header;
    if (!(await this.isRecognized(scope))) return "unrecognized";
    const inOrder = scope === ORDER_SCOPE && ORDER_MEMBER_WRITES.has(type);
    if (inOrder && !(await this.order.isMember(author))) {
      return "not_order_member";
    }
    if (type === EVENT.reportSubmitted && !stamped.has(event.id)) {
      // A member answers for a Report; anyone else pays for it (ADR-021, decision 9).
      const pays =
        !(await this.isMember(scope, author)) &&
        !(await this.isTransfer(event));
      if (pays) return "stamp_required";
    }
    const relevant = await this.related(event);
    if (CREATOR_STEPS.has(type)) {
      const followUps = relevant.filter(
        (e) => e.header.author === author && CREATOR_STEPS.has(e.header.type),
      );
      if (followUps.length >= FOLLOW_UP_CAP) return "too_many_follow_ups";
    }
    const target = await this.moderation.removalTarget(event);
    const orderLog = await this.moderation.orderSanctions(scope);
    const log = [...relevant, ...orderLog, ...target];
    const held = this.moderation.refusal(event, log, target);
    if (held !== null) return held;
    const fellows = await this.assists.fellowsFor(event);
    const state = reduceEvents([...log, event], this.root, fellows);
    const reason = state.skipped[event.id];
    if (reason !== undefined && REFUSED.has(reason)) return reason;
    return missingOf(event, relevant);
  }

  /** The event's entity, then each entity those events name (ADR-023, ADR-024). */
  private async related(event: SignedEvent): Promise<SignedEvent[]> {
    const { scope, entity } = event.header;
    const log = await this.load(scope, entity, READER_TYPES);
    const seen = new Set([entity]);
    let frontier: readonly SignedEvent[] = [...log, event];
    for (let hop = 0; hop < REFERENCE_HOPS; hop += 1) {
      const next: SignedEvent[] = [];
      for (const named of referencesOf(frontier, seen)) {
        seen.add(named);
        next.push(...(await this.load(scope, named, [])));
      }
      if (next.length === 0) break;
      log.push(...next);
      frontier = next;
    }
    return log;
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

  async isMember(scope: string, persona: Hex): Promise<boolean> {
    const log = await this.load(scope, NO_ENTITY, READER_TYPES);
    return scopeReaders(log, scope, this.root).isMember(persona);
  }

  /**
   * Whether the persona may pull the scope at all: a member, or the creator or named
   * reporter of a Report there, who is then served only what `visible` admits
   * (ADR-021, decision 7; ADR-022, decision 7). So are a Gallant a Summons there
   * names and a Marshal of a Chapter the scope's Fellowship agreed to assist
   * (ADR-023, decision 15), and a member of the Order once a Steward listed a Quest or
   * Muster there Order-wide (ADR-026, decision 4).
   */
  async pulls(scope: string, persona: Hex): Promise<boolean> {
    const report = EVENT.reportSubmitted;
    const { storage } = this;
    return (
      (await this.isMember(scope, persona)) ||
      (await storage.wrote(scope, persona, report)) ||
      (await storage.names(scope, persona, report, REPORTER)) ||
      (await storage.names(scope, persona, EVENT.summonsSent, GALLANT)) ||
      (await this.assists.chaptersOf(scope, persona)).length > 0 ||
      (await this.quests.lent(scope, persona)) !== null
    );
  }

  /** The bodies `persona` may read; `record` as `visibleTo` takes it. */
  visible(
    scope: string,
    persona: Hex,
    bodies: readonly string[],
    record = true,
  ): Promise<unknown[]> {
    return visibleTo(this.serving, scope, persona, bodies, record);
  }
}
