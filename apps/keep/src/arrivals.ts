// What one push filed, per scope, for whoever listens after the commit: the live
// connections (SPEC-005 `subscribe`) and the herald (ADR-029, decision 5).
import type { SignedEvent } from "@gallants/protocol";

/** A scope gained events; `cursor` is its newest position, `events` the accepted. */
export type Arrival = {
  scope: string;
  cursor: string;
  events: readonly SignedEvent[];
};

export class Arrivals {
  private readonly byScope = new Map<string, Arrival>();

  note(event: SignedEvent, seq: number): void {
    const scope = event.header.scope;
    const events = [...(this.byScope.get(scope)?.events ?? []), event];
    this.byScope.set(scope, { scope, cursor: String(seq), events });
  }

  announce(listeners: Iterable<(arrival: Arrival) => void>): void {
    for (const arrival of this.byScope.values()) {
      for (const listener of listeners) listener(arrival);
    }
  }
}
