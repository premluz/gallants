import { EVENT, type Hex } from "@gallants/protocol";
import type { LocalStore } from "@gallants/store";

/**
 * Where a session pushes: the scopes it follows, and any Chapter where a Report this
 * persona passed on still waits. The Warden never joined that Chapter and the Keep
 * lists it to nobody on their account, yet the copy must reach it (ADR-022, decision
 * 7). Only this persona's own events are looked at, so no session carries another
 * persona's (REQ-034).
 */
export function pushScopesOf(
  store: Pick<LocalStore, "scopesAwaiting">,
  persona: Hex,
  followed: readonly string[],
): string[] {
  const passedOn = store.scopesAwaiting(EVENT.reportSubmitted, persona);
  return [...new Set([...followed, ...passedOn])];
}
