---
id: ADR-034
type: adr
status: accepted
owner: architect
date: 2026-12-13
summary: A member's device redacts what it authored and leaves; closed Calls lose their personal payloads by a clock rule every node applies, from a retention period in the Charter.
tags: [area/privacy, area/data-model, area/sync, area/dispatch, area/hosting, phase/r1]
related: [ADR-009, ADR-011, ADR-023, ADR-028, REQ-041, REQ-024, REQ-116, TASK-077, TASK-059, TASK-076, TEST-025, Q-030, DOC-017, FACT-070, ADR-036, Q-041]
---

# ADR-034: Account deletion, and retention by rule

## Status

Accepted on 2026-12-13 by the owner, "adrs accepted, go with recommendation"
(FACT-072), which also settles the open points below as proposed. Drafted the same
day by Fable 5.2 (FACT-070).

ADR-036 (proposed) adds to decision 8: late events for an erased Call, and Reports
that never became a Call (Q-041).

## Context

REQ-041 asks for two things not built (RISK-04 of DOC-017). A member can delete their
account. Closed Calls lose their personal payloads after a retention period set by the
Steward, default 90 days.

A redaction is a signed event that only the target's author may sign (ADR-009). The
Keep holds no signing key and runs one clock, the herald's. Reducers have no clock
(ADR-011). ADR-028, decision 16 left retention for here: it "needs payload deletion by
a clock that devices can follow". A closed Call's personal data is spread over events
by several authors: the Report, the Call's form, the Summonses' contact, brief and
notes.

## Decision

### Account deletion

1. **The device signs it.** For each scope the persona wrote in, the device signs an
   `event.redacted` for every event of its own that carries a payload, then
   `membership.left`. It does this for both personas. No new event type.
2. **What goes.** Profile, skills, posts, comments, reactions, the member's own
   Reports and their feedback, answers to Summonses with their contact and notes,
   answers to Quests and Musters, appeals.
3. **What stays.** Tombstones: headers with the persona's key, which is a pseudonym
   and no longer leads to a profile. Events others signed that name the key: grants,
   sanctions, Summonses, Deeds. Vouches and craft confirmations the member gave, which
   hold only keys and on which another member's standing rests.
4. **Help under way goes on.** A Call opened from the member's Report holds its own
   copy of the form, signed by the Warden. It ends by the retention rule below.
5. **Off the Keep too.** The device removes its push registration and its recovery
   bundle from the Keep.
6. **Offline.** Deletion can be started offline. The device keeps only its outbox and
   its key until the Keep has accepted every redaction, shows that it is waiting, and
   then wipes its store and its vault. Other devices drop the payloads at their next
   sync (TASK-059).

### Retention

7. **A rule, not an event.** The Charter gains `retention_days`, default 90, set by a
   Steward between 30 and 365. A Call is due when the time of its `call.closed` plus
   the period has passed.
8. **What a due Call loses.** The payloads of its `call.opened`, of its Report's
   events, and of its Summonses' events. Its `call.closed` and its Deeds stay: they
   hold an outcome and keys, and the Chronicle's counts rest on them.
9. **Every node applies it by its own clock.** The Keep checks once a day, erases as
   a redaction erases, and records a count in its audit log. From the moment a Call
   is due the Keep serves its events without payloads, so a device that syncs late
   never receives them. A device applies the same rule when it starts and when it
   syncs. No one signs anything, so no one holds a key for it; any node can check the
   result from the signed `call.closed`, the Charter and the hash in each header.
10. **A changed period** applies to Calls not yet due. It never brings a payload back.

### Backups

11. A backup older than `BACKUP_KEEP_DAYS` (30) is deleted, so an erased payload
    leaves every backup within that time. A Keep restored from a backup applies the
    retention rule at once and takes redactions again from devices as they refill it
    (REQ-058). The notice to users states the 30 days.

## Options considered

- **The Keep signs redactions.** It would need a key that can erase anything, on the
  host that is the threat.
- **A Steward's device signs them.** Retention would then depend on a person opening
  an app, and ADR-009 would have to let one member erase another's events.
- **A single "account closed" event the Keep expands.** The Keep would erase on one
  signature what today needs one per event, and devices could not check it offline.

## Consequences

- The time of `call.closed` is its author's clock. A Marshal's wrong clock moves the
  date. The Keep should refuse a `call.closed` far from its own time; no event is
  checked that way today.
- A device with a wrong clock erases its own copies early or late. It cannot affect
  another node.
- A member who deletes an account and joins again is a new persona with no history.
- Deleting an account does not remove what other members already copied or saw
  (RISK-09, Q-030).

## Open points, settled as proposed (FACT-072)

- The bounds of the period (30 to 365 days proposed) and whether an Order may set a
  ceiling for its Circles.
- Whether vouches and craft confirmations a leaving member gave should stand, as
  proposed, or fall.
- Whether a member's own Reports that are still open should be withdrawn or kept
  until their Call closes.

## Validation

TEST-025: a member deletes their account in a browser; the Keep and a second device
hold tombstones and no payload of theirs; the bundle and the push registration are
gone. A Call closed 91 days ago by the test's clock has no personal payload on the
Keep or on a device, and a device that syncs for the first time afterwards receives
none. A restored backup from before the erasure ends in the same state.
