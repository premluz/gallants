---
id: ADR-022
type: adr
status: accepted
owner: architect
date: 2026-12-10
summary: A Warden's assessment is a Wardens-only event; qualifying writes a Call beside the Report; duplicates are flagged on the device; a Report moves scope by a copy naming the reporter.
tags: [area/intake, area/dispatch, area/privacy, area/data-model, phase/r1]
related: [ADR-002, ADR-011, ADR-013, ADR-020, ADR-021, ADR-024, SPEC-003, SPEC-008, SPEC-009, SPEC-012, SPEC-013, REQ-025, REQ-039, REQ-040, REQ-077, REQ-078, REQ-080, REQ-081, REQ-082, REQ-114, TASK-016, TASK-017, TASK-018, TASK-046, TASK-047, TASK-048, Q-024, FACT-050]
---

# ADR-022: Qualification, Calls and passing a Report on

## Status

Proposed on 2026-12-10 by the architect (Fable 5.2) for TASK-017 and accepted by the
owner the same day (FACT-050). Adds to ADR-021; supersedes nothing. It narrows REQ-114
for r1 (decision 8). Decisions 2 and 3 are amended by ADR-024: Marshals also read
`report.qualified`.

## Context

TASK-017 must let a Warden correct a Report, set urgency, the sensitive mark, the crafts
and the number of Gallants, then qualify, merge, refer, ask or reject (REQ-078), and
TEST-014 ends with "a Call exists with a complete log". The protocol has none of it:
`report.qualified` carries nothing, there is no Call, and nothing records a correction.
ADR-021 left three things to this task: how overlapping Chapters share a Report
(REQ-114), how a Report moves from one scope to another, and by extension how the
`order` queue is emptied, since the public form already tells a reporter that the Order
"passes it on". A Report's steps are read by its reporter (ADR-021, decision 6), a Call
by Marshals (REQ-080), and what a Warden notes by Wardens only, so the three cannot
share events.

## Decision

1. **An assessment is a Wardens-only event on the Report.** `report.assessed`, by a
   holder of `qualify_reports`, visibility `role:warden`, accepted while the Report is
   `in_review` and leaving its state unchanged. Its payload `fields` is a text map with
   any of: a form field of ADR-021 decision 3 (a correction), `urgency` (`high`,
   `normal`, `low`), `sensitive` (`yes`, `no`), `crafts` (craft ids separated by
   spaces), `gallants` (a count from 1 to 20) and `note`. A Report as a Warden reads it
   is the submitted form with every accepted assessment laid over it in protocol order,
   field by field, the later value winning (REQ-025). The submitted event is never
   changed, so the log shows what was reported and who corrected what, and when. A
   call back to the reporter or the person is recorded as a `note`.
2. **Qualifying writes two events.** `report.qualified` gains `call`, the new Call's
   entity id, and keeps visibility `role:warden+participants`: the reporter learns the
   Report was accepted and nothing more. `call.opened`, by the same Warden, creates the
   Call in the same scope with visibility `role:warden+role:marshal`. Its payload is
   `report` (the Report's entity id) and `fields`, the need as it is to be dispatched:
   `crafts`, `gallants`, `description`, `place`, `cell`, `when`, `contact`, `urgency`
   and `sensitive` are required; `point`, `when_detail`, `contact_time` and `notes` are
   optional. The device fills them from the assessed Report. `subject`,
   `subject_knows` and `reporter_contact` stay on the Report: a Marshal does not need
   them (REQ-040).
3. **A Call stands only while the Report's accepted qualification names it.** The
   reducer applies `call.opened` only when the Report it names is `qualified` by an
   accepted `report.qualified` whose `call` is this entity and whose author is the
   same. Two Wardens who qualify one Report at once therefore leave one Call: the
   qualification that sorts first wins (REQ-025) and the other Call is reported as
   superseded. Both events are in one scope, so the rule is deterministic (ADR-011).
   Until both have arrived a device shows the Report as qualified with its Call pending.
4. **This task defines the Call only as far as `open`.** The states after it, the
   Summons, and the redacted summary shown to candidates (REQ-080) are TASK-018's. The
   sensitive mark of REQ-039 is the Call's `sensitive` field.
5. **A merge names a Report that still stands.** `report.merged` keeps `into`. The
   reducer accepts it only when `into` is another Report in the scope that is not
   itself merged, withdrawn, rejected or transferred at that point; the console offers
   only such Reports. Nothing is copied by the merge: the Warden corrects the surviving
   Report with an assessment where the duplicate added something.
6. **Duplicates are flagged on the Warden's device** (REQ-082), by one pure function
   in the protocol package so every client flags alike. Two Reports that are not yet
   decided and were written within 72 hours of each other are flagged when they share a
   normalized `contact`, or share `cell` and `craft`, or their descriptions share at
   least half their words. It is advice: nothing is merged without a Warden, and the
   rule is not a reducer rule. The values are constants a later ADR may move into the
   Charter.
7. **A Report is passed on by a copy that names the reporter.** A signed event cannot
   change scope, so a Warden who holds a Report that belongs elsewhere writes:
   - `report.transferred` on the original, payload `to` (the founding key of the
     receiving Chapter) and `as` (the copy's entity id), from `in_review` to the end
     state `transferred`, visibility `role:warden+participants`;
   - a new `report.submitted` in the receiving scope, signed by the Warden's persona,
     with the assessed `fields`, plus `origin` (the original's scope and entity id) and
     `reporter` (the original creator's key).
   In a Report that names a `reporter`, that key may do what the creator may: read the
   `participants` steps, add information and withdraw. `hello` lists a scope to a key
   named as a reporter there. The status link therefore keeps working: the reporter's
   device follows `as` into the new scope and acts there with the same key.
8. **Admission of a transferred Report is the Keep's** (ADR-021, decision 9). A Keep
   takes a `report.submitted` carrying `origin` without a stamp and outside the rate
   limits when it holds the original, the original stands `transferred` to this scope
   with this entity id, and one author signed both. Otherwise the copy is an ordinary
   Report from a non-member and pays as one. Overlap (REQ-114) is handled the same way
   in r1: the reporter's device sends the Report to the first covering Chapter listed
   (ADR-021, decision 2), the console shows a Warden which other Chapters cover the
   cell, and any Warden may pass the Report on. "Offered to each Chapter, the first to
   take it owns it" is not built in r1.
9. **The Order's queue is worked by Wardens of the `order` scope**, granted there as
   any role is. They read Reports no Chapter covered and pass each on as in decision 7,
   refer it, or reject it. They cannot qualify: a Call needs a Chapter to dispatch it,
   so `call.opened` is accepted only in a Circle's scope.
10. **The console orders Reports** by urgency (`high` first, unassessed as `normal`),
    then by the time written, oldest first. The time is the reporter's clock and is
    advisory; ties and missing times fall back to protocol order.
11. **Offline** (PRIN-002): a Warden reads the Reports the device has synced and takes
    every step above with no connection; the events wait and the Keep decides on sync.
    A step that lost to another Warden's is shown as superseded, with the step that
    won. A transfer written offline reaches both scopes at the next sync.

## Options considered

- **Corrections as edits of the Report.** The signed form cannot be edited, and a
  second `report.submitted` would have a new creator. Rejected for decision 1.
- **One event that both qualifies and opens the Call.** One event has one visibility,
  so either the reporter reads the Call or Marshals read the Report. Rejected.
- **A Call created by the Marshal from a qualified Report.** It moves the address and
  contact to whoever dispatches, but leaves a qualified Report with no Call and makes
  TEST-014's end state depend on a second person. Rejected.
- **No cross-entity rule for Calls.** Simpler reducers, but two Wardens qualifying at
  once would leave two Calls for one need. Rejected for decision 3.
- **Transfer by having the reporter's device sign again** in the new scope. It keeps
  one author, but waits on the reporter opening the link, and a Report from someone
  without a link could never move. Rejected.
- **A copy to every covering Chapter, merged across scopes** (REQ-114 as written). It
  needs state shared between scopes, which no reducer has, and an isolated Chapter
  could not decide alone (REQ-051). Not taken in r1.
- **Duplicate flags computed by the Keep.** A Keep would have to read payloads it is
  meant to stop reading in r2 (REQ-043). Rejected.

## Consequences

- Protocol: `report.assessed`, `report.transferred`, `call.opened`, the `call` field,
  a Calls reducer with the cross-entity rule, the reporter as a second actor on a
  Report, a merge check, the duplicate function, new vectors and property tests.
  SPEC-003, SPEC-008 and SPEC-012 are edited on acceptance.
- Keep: admission of transfers, and `hello` and pulls for a key named as a reporter,
  which needs a lookup by named key beside the one by author.
- A transferring Warden becomes the author of the copy and so reads its `participants`
  steps in the receiving Chapter for as long as it lives. They already read the Report.
- A Warden's persona key appears in another Chapter's scope when they pass a Report on.
- Anyone who submits a Report may name any key as its reporter. That key gains only
  the reporter's rights over that one Report.
- Assessments are `role:warden`, so a Marshal sees a need only once it is a Call, and
  a Warden who is not a Marshal does not see what happens to the Call after `open`
  unless TASK-018 says so.
- The Order's queue needs at least one person with a Warden grant in the `order`
  scope. Only the Order's founding key or an Order Steward can grant it today; who
  holds it in the beta is the owner's call. Q-024 is untouched.
- REQ-114's "offered to each" stays unbuilt; SPEC-012 must say so if this is accepted.

## Validation

TEST-014 in the evidence run: a Report routed to the covering Chapter, a duplicate
flagged and merged, a correction and an assessment, qualification, and a Call whose log
names the Report and the Warden. Property tests that Report and Call state do not
depend on event order with assessments, two qualifications and a merge mixed. Tests
that a reporter never receives a `report.assessed` or a `call.opened`, that a Marshal
never receives a Report step, that a second Call for one Report is superseded, and that
a reporter's key follows a transferred Report and can withdraw it in the new scope.
Matrix cells for `qualify_reports` in the Keep and the client (FACT-047).
