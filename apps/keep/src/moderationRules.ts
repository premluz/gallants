// What the Keep adds to the protocol's moderation rules (ADR-028, decisions 3 to 5):
// Order-wide sanctions read in every Circle, the removal's target, and suspensions
// judged by the Keep's own clock rather than a device's `created_at`.
import {
  EVENT,
  foundingKeyOf,
  type Hex,
  heldBackAt,
  ORDER_SCOPE,
  type Readers,
  type SignedEvent,
  scopeReaders,
} from "@gallants/protocol";
import { NO_ENTITY, READER_TYPES, SANCTION_TYPES } from "./ruleTables.ts";
import { parseStored } from "./serving.ts";
import type { KeepStorage } from "./storage/keep-storage.ts";

type Load = (
  scope: string,
  entity: string,
  types: readonly string[],
) => Promise<SignedEvent[]>;

/** The Order's sanctions and the grants that decide who could impose them. */
const ORDER_SANCTION_LOG: readonly string[] = [
  EVENT.roleGranted,
  EVENT.roleRevoked,
  EVENT.redacted,
  ...SANCTION_TYPES,
];

export class ModerationRules {
  private readonly load: Load;
  private readonly storage: KeepStorage;
  private readonly root: Hex;
  readonly now: () => number;

  constructor(load: Load, storage: KeepStorage, root: Hex, now: () => number) {
    this.load = load;
    this.storage = storage;
    this.root = root;
    this.now = now;
  }

  /** For a Circle's checks: the Order's sanction log, if it holds a sanction at all. */
  async orderSanctions(scope: string): Promise<SignedEvent[]> {
    if (foundingKeyOf(scope) === null) return [];
    const log = await this.load(ORDER_SCOPE, NO_ENTITY, ORDER_SANCTION_LOG);
    const any = log.some((e) => e.header.type === EVENT.sanctionImposed);
    return any ? log : [];
  }

  /** Who reads and acts in the scope now, by the Keep's clock. */
  async readers(scope: string): Promise<Readers> {
    const log = await this.load(scope, NO_ENTITY, READER_TYPES);
    const orderLog = await this.orderSanctions(scope);
    const events = [...log, ...orderLog];
    return scopeReaders(events, scope, this.root, undefined, this.now());
  }

  /** The event a removal names, held in the removal's scope; empty if not held. */
  async removalTarget(event: SignedEvent): Promise<SignedEvent[]> {
    const target = event.payload?.target;
    if (event.header.type !== EVENT.contentRemoved) return [];
    if (typeof target !== "string") return [];
    const stored = await this.storage.stored(target);
    if (stored === null || stored.scope !== event.header.scope) return [];
    return [parseStored(stored.body)];
  }

  /** Why the Keep refuses the event on moderation grounds before reducing, or null. */
  refusal(
    event: SignedEvent,
    log: readonly SignedEvent[],
    target: readonly SignedEvent[],
  ): string | null {
    const isRemoval = event.header.type === EVENT.contentRemoved;
    if (isRemoval && event.payload !== null && target.length === 0) {
      return "no_target";
    }
    return heldBackAt(log, this.root, event, this.now()) ? "suspended" : null;
  }
}
