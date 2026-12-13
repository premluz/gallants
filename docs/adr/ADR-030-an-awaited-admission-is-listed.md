---
id: ADR-030
type: adr
status: accepted
owner: architect
date: 2026-12-13
summary: A device that asked to join a Circle lists the admission it waited for, although that event always arrives in the first pull, which otherwise raises nothing.
tags: [area/notifications, area/sync, area/offline, phase/r1]
related: [ADR-029, ADR-023, Q-040, Q-030, FACT-070, TASK-071, TEST-024]
---

# ADR-030: An awaited admission is listed

## Status

Accepted on 2026-12-13 by the owner's answer to Q-040, "yes" (FACT-070). The answer
decides that an admission notifies the admitted member; the rule below is the
architect's way to do it. It adds one exception to ADR-029, decision 3 and supersedes
nothing.

## Context

ADR-029 lists `membership` among the notification types, raised by an admission for
the member admitted. Its decision 3 says the first pull of a scope raises nothing, so
that joining a busy Circle does not ring a hundred times, with two exceptions that
still call for action. A persona who asked to join a Circle cannot pull it until
admitted. The admission therefore always arrives in that first pull and was never
listed. TASK-071's evidence run showed it in a browser (PROG-105).

## Decision

1. **The admission a device asked for is not part of the baseline.** When a pull
   begins and the device already holds its persona's own request to join that scope,
   an admission of that persona brought by the pull raises `membership` as any later
   event would. Everything else the pull brings is the baseline as before.
2. **A device that did not ask stays quiet.** A second device of the same member, or
   a reinstalled one, holds no request before its first pull, so an old admission
   raises nothing there.
3. The rule lives on the device, where the baseline is kept (ADR-029, decision 3). The
   shared table, the audiences and the Keep's wakes are unchanged: the Keep already
   wakes a registered device for an admission.

## Options considered

- **Every admission of the persona is listed, on any first pull.** Simpler, and the
   rule could live in the shared derivation. Rejected: each new or reinstalled device
   would list one old admission for every Circle the member was ever admitted to.
- **Let a persona who asked pull the Circle's Charter before admission.** The later
   pull would then be no first pull. Rejected: it changes what a Keep serves to
   non-members for the sake of a notification.

## Consequences

- A member who joined by invite or into an open Circle is not admitted by anyone and
  gets no `membership` notification; nothing changed for them.
- A removal is still not listed on the removed member's device, which can no longer
  pull the Circle. That stays with Q-030.
- A role granted while a pull restarts for an earlier grant is still taken into the
  baseline (seen in PROG-105). Not decided here.

## Validation

`packages/store/src/notices.test.ts`: a device that asked lists its admission from the
first pull, and a second device does not. TEST-024's evidence run has a Gallant ask to
join a Fellowship in a browser, be admitted on the Keep, and read "Your membership
changed".
