// Retention on the Keep (ADR-034, decision 9; ADR-036): the payloads of what has
// fallen due are erased as a redaction erases, the retired entities are listed, and an
// event that arrives later for one of them is filed without its payload. The
// protocol's `dueEntities` decides, by this Keep's clock; no one signs anything.
import {
  dueEntities,
  foundingKeyOf,
  type Hex,
  outlivesRetirement,
  reduceEvents,
  type SignedEvent,
  withoutPayload,
} from "@gallants/protocol";
import { pageAt } from "./paging.ts";
import { parseStored } from "./serving.ts";
import type { KeepStorage } from "./storage/keep-storage.ts";

/** How stale a scope's check may be when it is served; the daily sweep covers the rest. */
const CHECK_EVERY_MS = 60 * 60 * 1000;

export class Retention {
  private readonly storage: KeepStorage;
  private readonly root: Hex;
  private readonly now: () => number;
  private readonly isRecognized: (scope: string) => Promise<boolean>;
  private readonly checked = new Map<string, number>();

  constructor(
    storage: KeepStorage,
    root: Hex,
    now: () => number,
    isRecognized: (scope: string) => Promise<boolean>,
  ) {
    this.storage = storage;
    this.root = root;
    this.now = now;
    this.isRecognized = isRecognized;
  }

  /** Before a scope is served: nothing due may leave with its payload. */
  async current(scope: string): Promise<void> {
    const last = this.checked.get(scope);
    if (last !== undefined && this.now() - last < CHECK_EVERY_MS) return;
    await this.sweep(scope);
  }

  /** The form to file `event` in: without its payload if its entity is retired. */
  async asFiled(event: SignedEvent): Promise<SignedEvent> {
    const { scope, entity, type } = event.header;
    if (event.payload === null || outlivesRetirement(type)) return event;
    const retired = await this.storage.retired(scope);
    return retired.includes(entity) ? withoutPayload(event) : event;
  }

  /** Every Circle this Keep holds; returns how many payloads were erased. */
  async sweepAll(): Promise<number> {
    let erased = 0;
    for (const { scope } of await this.storage.scopeTotals()) {
      erased += await this.sweep(scope);
    }
    return erased;
  }

  /** Retires what is due in one scope; returns how many payloads were erased. */
  async sweep(scope: string): Promise<number> {
    this.checked.set(scope, this.now());
    if (foundingKeyOf(scope) === null) return 0;
    if (!(await this.isRecognized(scope))) return 0;
    const events = await this.whole(scope);
    const state = reduceEvents(events, this.root);
    const due = new Set(dueEntities(events, state, this.now()));
    if (due.size === 0) return 0;
    await this.storage.retire(scope, [...due], this.now());
    let erased = 0;
    for (const event of events) {
      const { entity, type } = event.header;
      const isKept = event.payload === null || outlivesRetirement(type);
      if (isKept || !due.has(entity)) continue;
      const body = JSON.stringify(withoutPayload(event));
      await this.storage.rewrite(event.id, body);
      erased += 1;
    }
    return erased;
  }

  private async whole(scope: string): Promise<SignedEvent[]> {
    const events: SignedEvent[] = [];
    let cursor: string | null = null;
    for (;;) {
      const page = await pageAt(this.storage, scope, cursor);
      events.push(...page.rows.map((row) => parseStored(row.body)));
      if (!page.more) return events;
      cursor = page.cursor;
    }
  }
}
