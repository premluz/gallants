// Derives a test persona's notifications on the test Circle (ADR-029), with the
// founding events as what the device held at its first pull.
import type { KeyPair } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import {
  type Notification,
  notificationsFor,
} from "../notifications/derive.ts";
import { reduceEvents } from "../reduce.ts";
import { scopeReaders } from "../visibility.ts";
import { dispatchFounding } from "./dispatchEvents.ts";
import { CIRCLE, ROOT } from "./fixtures.ts";

export const NOW = 1_000;
/** The Circle as the device held it at its first pull. */
const FOUNDED = new Set(dispatchFounding.map((event) => event.id));
const founded = (id: string) => FOUNDED.has(id);

export function notify(
  events: readonly SignedEvent[],
  who: KeyPair,
  now = NOW,
  isBaseline: (id: string) => boolean = founded,
): Notification[] {
  const state = reduceEvents(events, ROOT.publicKey);
  const readers = scopeReaders(events, CIRCLE, ROOT.publicKey);
  const persona = who.publicKey;
  return notificationsFor({
    scope: CIRCLE,
    events,
    state,
    to: { persona, holds: (role) => readers.holds(persona, role) },
    now,
    isBaseline,
  });
}

export const typesOf = (notifications: Notification[]) =>
  notifications.map((n) => n.type).sort();
