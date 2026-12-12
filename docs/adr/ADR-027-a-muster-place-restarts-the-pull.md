---
id: ADR-027
type: adr
status: accepted
owner: architect
date: 2026-12-12
summary: A device whose persona may have gained a Muster place pulls that Circle's scope again from the start, so a place kept for attendees and passed earlier reaches it.
tags: [area/quests, area/sync, area/privacy, phase/r1]
related: [ADR-023, ADR-026, Q-035, FACT-057, TASK-062, TEST-018]
---

# ADR-027: A possible Muster place restarts the pull

## Status

Accepted on 2026-12-12 by the owner's answer to Q-035, option (a) (FACT-057). Written
by Opus 5.5 at the owner's word. It widens ADR-023, decision 16 and supersedes nothing.

## Context

ADR-026, decision 7 keeps a Muster's exact place for `attendees`. A Keep leaves out
what a reader may not read and still moves the cursor past it. A device that pulled
past a `muster.placed` event before its persona held a place never gets it, even after
it gains one. TASK-062's evidence run showed this (Q-035). ADR-023, decision 16 restarts
a scope's pull when an event names the device's own persona. Gaining a place names no
one, and the device's own answer never arrives as a new event on its own device.

## Decision

1. **An own going answer, once accepted, restarts the pull.** When the Keep accepts a
   `muster.answered` with `going` from the device's persona, the device drops its
   cursor for that scope on that Keep. The next pull starts from the beginning.
2. **A change to a Muster this persona goes to restarts the pull.** When a pulled
   `muster.answered` or `muster.edited` arrives new on a Muster where the persona's
   latest own answer is `going`, the pull restarts as in ADR-023, decision 16. Another
   member's answer may free a place, and a capacity edit may add one.
3. Arrival is idempotent (REQ-048), so nothing is applied twice. A place, once read,
   is not unlearned (ADR-026, decision 7).

## Options considered

- **The Keep serves an attendee the latest place of each Muster they attend, on every
  pull.** This needs no restart, but it changes what a pull page means and resends the
  same events on every sync. Rejected by the owner (Q-035, option b).

## Consequences

- A member who answers going pulls that Circle's scope once more in full. The cost is
  one extra pull per answer, and per new answer on a Muster they go to.
- Implemented in `packages/store/src/standing.ts`: `restandOnSent` after a push, and
  `isAbout` for pulled answers and edits.

## Validation

`packages/store/src/musterStanding.test.ts`; in TEST-018's evidence run, the member
holding the last place reads a place set before they answered.
