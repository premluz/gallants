// Notifications in the in-memory store (ADR-029): derived as the worker derives them,
// with read marks kept here. This fake has no pulls, so nothing is baseline.
import {
  type Hex,
  notificationsFor,
  type SignedEvent,
} from "@gallants/protocol";
import type { DeviceNotice } from "@gallants/store";
import { sourceOf } from "./memoryStore.ts";

export function memoryNotices(
  events: readonly SignedEvent[],
  now: () => number,
) {
  const reads = new Set<string>();
  return {
    list: (scope: string, persona: Hex): DeviceNotice[] => {
      const held = events.filter((event) => event.header.scope === scope);
      const source = sourceOf(events);
      const readers = source.readers(scope);
      return notificationsFor({
        scope,
        events: held,
        state: source.state(scope),
        to: { persona, holds: (role) => readers.holds(persona, role) },
        now: now(),
        isBaseline: () => false,
      }).map((notice) => ({ ...notice, read: reads.has(notice.key) }));
    },
    read: (keys: readonly string[]) => {
      for (const key of keys) reads.add(key);
    },
  };
}
