---
id: ADR-036
type: adr
status: accepted
owner: architect
date: 2026-12-13
summary: A node lists the entities it retired so that late events for them are filed without payloads, and a Report that never became a Call falls due by the same retention period.
tags: [area/privacy, area/intake, area/dispatch, area/sync, phase/r1]
related: [ADR-034, ADR-009, ADR-021, ADR-022, ADR-023, Q-041, REQ-041, TASK-077, TEST-025]
---

# ADR-036: Retired entities, and Reports without a Call

## Status

Accepted on 2026-12-13 by the owner (FACT-075), its open points as proposed: a
rejection's reason goes with the form, and an undecided Report is kept. Proposed the
same day by Fable 5.2 while planning TASK-077. It adds to ADR-034 and answers Q-041.

## Context

ADR-034, decision 8, erases a due Call's `call.opened`, its Report's events and its
Summonses' events. Two things are missing.

A node finds a Call's Report through `report` in the payload of `call.opened`, and its
Summonses through `call` in the payload of `summons.sent`. The rule erases exactly
those payloads. An event that arrives afterwards for the same Report or Summons, such
as feedback a reporter wrote offline or a late note, can no longer be tied to the Call
and keeps its payload.

The rule also speaks only of closed Calls. A Report that was rejected, referred,
withdrawn or merged never has a `call.closed`. Its form holds a person's address,
need and contact, and nothing ever erases it.

## Decision

1. **A list of retired entities.** When a Call falls due, a node writes down the ids
   of the Call, of its Report, of every Report merged into that Report, and of its
   Summonses, each with the scope and the time. Ids only. The list is part of the
   node's own state: it is not an event, no one signs it, and it is in the Keep's
   backup.
2. **A retired entity takes no payload.** An event whose entity is on the list is
   filed and served without its payload, whenever it arrives. `call.closed` is the
   exception ADR-034 already makes; a Deed has an entity of its own and is untouched.
3. **A device keeps its own list** from the Calls it retired itself. A device that
   first syncs after the due date receives tombstones and needs no list for them.
4. **Reports without a Call fall due too.** A Report whose last decision is rejected,
   referred or withdrawn falls due `retention_days` after that decision's time, and a
   Report passed to another Circle that long after the transfer. All its events lose
   their payloads, the decision's included, since a reason may name a person. The
   decision's type stays in its header, so the reporter's status page still says what
   was decided.
5. **A merged Report follows the Report it was merged into.** If that one is rejected,
   both fall due together.
6. **One clock rule.** Decisions 7, 9 and 10 of ADR-034 apply unchanged: the period
   from the Charter, each node by its own clock, the Keep once a day and at serving
   time, a count in the audit log.

## Options considered

- **Keep the links readable.** Leaving `report` and `call` in plain text in erased
  events would let a node recompute the set at any time. It changes what a tombstone
  is (ADR-009: a header and nothing else) and every reader of one.
- **Erase by time alone.** Erasing every restricted payload older than the period
  would need no links, but would erase open Reports and Calls still being worked on.
- **Leave Reports without a Call to a person.** A Warden could erase them by hand.
  ADR-009 lets only an author redact, and retention would depend on someone
  remembering.

## Consequences

- One more table on the Keep, in SQLite and PostgreSQL, and one on the device.
- A Keep restored from a backup older than a due date rebuilds the list when it
  applies the rule at start, since its payloads and their links are back too.
- A Report nobody ever decided is kept. The intake console already shows how long a
  Report has waited; an open Report is work, not an archive.

## Open points

- Whether the reason of a rejection should be kept for the reporter longer than the
  form.
- Whether a Report left undecided for a very long time should fall due as well.

## Validation

TEST-025, extended: feedback pushed for a Report after its Call was erased is stored
without a payload on the Keep and on a second device; a Report rejected 91 days ago by
the test's clock has no payload on either.
