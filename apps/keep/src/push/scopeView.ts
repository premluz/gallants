// A scope as the Keep holds it, reduced whole, to say whom a notification is for
// (ADR-029, decision 2). Only the herald reads it, and only for scopes where a
// registered device could be woken.
import {
  type Addressee,
  type Hex,
  reduceEvents,
  type ScopeState,
  type SignedEvent,
  scopeReaders,
} from "@gallants/protocol";
import { pageAt } from "../paging.ts";
import { parseStored } from "../serving.ts";
import type { KeepStorage } from "../storage/keep-storage.ts";

export type ScopeView = {
  state: ScopeState;
  byId: ReadonlyMap<string, SignedEvent>;
  addressee(persona: Hex): Addressee;
};

async function wholeLog(
  storage: KeepStorage,
  scope: string,
): Promise<SignedEvent[]> {
  const events: SignedEvent[] = [];
  let cursor: string | null = null;
  for (;;) {
    const page = await pageAt(storage, scope, cursor);
    events.push(...page.rows.map((row) => parseStored(row.body)));
    if (!page.more) return events;
    cursor = page.cursor;
  }
}

export async function viewOf(
  storage: KeepStorage,
  root: Hex,
  scope: string,
): Promise<ScopeView> {
  const events = await wholeLog(storage, scope);
  const readers = scopeReaders(events, scope, root);
  return {
    state: reduceEvents(events, root),
    byId: new Map(events.map((event) => [event.id, event])),
    addressee: (persona) => ({
      persona,
      holds: (role) => readers.holds(persona, role),
    }),
  };
}

/** Views read once per batch or tick, so each scope is reduced at most once. */
export function viewCache(storage: KeepStorage, root: Hex) {
  const views = new Map<string, Promise<ScopeView>>();
  return (scope: string): Promise<ScopeView> => {
    const held = views.get(scope);
    if (held !== undefined) return held;
    const view = viewOf(storage, root, scope);
    views.set(scope, view);
    return view;
  };
}
