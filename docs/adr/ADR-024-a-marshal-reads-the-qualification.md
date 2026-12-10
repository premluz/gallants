---
id: ADR-024
type: adr
status: accepted
owner: architect
date: 2026-12-10
summary: Marshals read report.qualified; a reader without the Report takes its first authorized qualification in protocol order; the Keep refuses a Call whose qualification does not stand.
tags: [area/dispatch, area/intake, area/privacy, area/data-model, phase/r1]
related: [ADR-011, ADR-020, ADR-022, ADR-023, SPEC-003, SPEC-008, SPEC-009, REQ-025, REQ-080, TASK-046, TASK-047, TASK-051, TASK-054, Q-029, FACT-052]
---

# ADR-024: A Marshal reads the qualification

## Status

Proposed on 2026-12-10 by the architect (Fable 5.2) to answer Q-029 and accepted by
the owner the same day (FACT-052). It amends ADR-022, decisions 2 and 3, and
supersedes nothing else in it.

## Context

A Call stands only while the Report's accepted qualification names it and the same
Warden signed both (ADR-022, decision 3). `report.qualified` is read by Wardens and
the Report's participants (decision 2). A Marshal who is not also a Warden is served
the `call.opened` and no qualification, so their device skips every Call as
`unqualified` and, under ADR-023, every Summons to it as `no_call`. Dispatch does not
work for the role it was designed for. It went unseen because TASK-046's tests checked
what a Marshal may read and never reduced a Call on such a device, and TEST-014's
Warden needed no Marshal. Found while building TASK-049 (PROG-064).

The rule exists so that two Wardens who qualify one Report at once leave one Call.
A Marshal must reach the same answer as the Wardens without reading the Report.

## Decision

1. **Marshals read `report.qualified`.** Its visibility becomes
   `role:warden+role:marshal+participants`. The event carries the Call's entity id and
   nothing of the Report. No other Report step changes.
2. **A reader who holds the Report decides as before.** With the Report's
   `report.submitted` in hand, the accepted qualification is the one the Report
   machine applied (ADR-022, decision 3).
3. **A reader who does not hold the Report takes the first qualification.** With no
   `report.submitted` for that Report, the accepted qualification is the first
   `report.qualified` on its entity in protocol order whose author held
   `qualify_reports`. A Call then stands when that qualification names it and one
   author signed both, as for everyone else.
4. **The Keep refuses a Call whose qualification does not stand.** On arrival of a
   `call.opened`, the Keep reduces the Report it names as the Keep then holds it and
   refuses the Call as `unqualified` unless the Report stands qualified by a
   qualification naming this Call from the same author. A device already sends the
   qualification before the Call.
5. **Where the two answers can still differ, a Marshal closes the Call.** Decisions 2
   and 3 agree whenever the first qualification in protocol order met the Report in
   review, which is every case but one: another Warden's merge, referral, rejection
   or transfer, or the reporter's withdrawal, sorts before it and reaches the Keep
   after the Call was admitted. Wardens then hold no Call and a Marshal holds one.
   Nothing on the Marshal's device can tell. A Warden who sees the Report decided
   otherwise tells a Marshal, who closes the Call with outcome `cancelled` (ADR-023,
   decision 14).

## Options considered

- **A reader without the Report trusts every Call it is served.** No visibility
  change, but two Wardens qualifying at once leave a Marshal with two Calls for one
  need while Wardens see one. Rejected.
- **A Call id derived from the Report id**, so rival openings land on one entity.
  The Wardens' winner is the author of the first qualification and a Marshal's would
  be the author of the first opening; the two orders can differ. Rejected.
- **One event that both qualifies and opens the Call.** Rejected in ADR-022: one
  event has one visibility, and the reporter would read the Call.
- **Every Marshal is also made a Warden.** It hides the fault and gives every
  Marshal every Report (REQ-080). Rejected.

## Consequences

- Protocol: the Calls reducer gains the rule of decision 3; a test reduces a Call on
  a Marshal's device, alone and with two rival qualifications. Vectors regenerate.
- Web: the intake service writes `report.qualified` with the new visibility.
- Keep: the refusal of decision 4, in TASK-051. It replaces TASK-047's note that an
  unchecked Call is taken in.
- A Marshal learns the entity id of each qualified Report and which Warden qualified
  it. They already read that Warden's key on the Call.
- The case in decision 5 leaves a Call that Wardens do not see until a Marshal closes
  it. It needs two Wardens, or a Warden and the reporter, acting on one Report while
  one of them is offline.
- Nothing is migrated: no Keep in use holds a qualification.

## Validation

A test that a Marshal's device, served only what a Marshal may read, holds one
standing Call after one qualification and one after two rival ones, the same Call the
Wardens hold. A Keep test that a `call.opened` with no standing qualification, or one
by another author, is refused as `unqualified`. TEST-016 in the evidence run with a
Marshal who is not a Warden.
