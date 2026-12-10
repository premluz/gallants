---
id: SPEC-008
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: The front end for submitting someone who needs help, the Report log, and qualification of Reports into Calls for Aid by Wardens.
tags: [area/intake, area/privacy, area/moderation, phase/r1]
related: [SPEC-004, SPEC-009, SPEC-013, SPEC-014, DOC-007, ADR-021, ADR-022, ADR-023]
---

# SPEC-008: Intake: Reports and Calls for Aid

The owner's requirements: a front end for submitting someone who needs help; log the
reports and qualify them.

## Lifecycle

```
Report:  submitted -> in_review -> qualified  (creates a Call)
                               \-> needs_info -> in_review
                               \-> merged (duplicate of another Report)
                               \-> referred (to an emergency or public service)
                               \-> rejected (reason recorded)
                               \-> transferred (passed to another Chapter, ADR-022)
         submitted, in_review, needs_info -> withdrawn (by the reporter, ADR-021)
Call:    open -> dispatching -> assigned -> in_progress -> done -> closed
              \-> cancelled                          \-> failed -> open (re-dispatch)
```

Every transition is a signed event by a Warden or Marshal, or by the reporter where the
lifecycle says so, and appears in the Report's log. The payload, the scope a Report
lives in, a Visitor's report key and status link, and the Keep's admission gates are
decided in ADR-021. A Warden's assessment, the Call a qualification opens, merging,
duplicate flags and passing a Report to another Chapter are decided in ADR-022.

## Report form fields

| Field | Required | Notes |
|---|---|---|
| Who needs help: self, or someone else | yes | If someone else: do they know about this report? |
| What is needed | yes | Category from the skill list plus a short description |
| Where | yes | Address or map point; routed to the Chapter covering it |
| When | yes | Now, by a date, or recurring |
| How to reach the person | yes | Phone or other contact, and the best time |
| Reporter contact | optional for members, requested for Visitors | Used for follow-up questions |
| Anything the helper must know | optional | Access, language, mobility; warning against unneeded sensitive details (REQ-040) |

## Requirements

### REQ-075: Anyone can submit a Report
A public form on every Keep accepts Reports from people without an account; members submit
from the app under either persona. This is the default pending Q-003. Phase r1. Must.
Verified by TEST-013.

### REQ-076: The public form resists abuse
Rate limits per network address and per contact detail, a proof-of-work or challenge step
that does not depend on a third-party service, and a Steward-controlled switch to restrict
the form to members. Phase r1. Must. Verified by TEST-013.

### REQ-077: Reports are routed to the right Chapter
The location decides which Chapter's Wardens receive the Report. A Report outside every
Chapter's area goes to an Order-level queue. Phase r1. Must. Verified by TEST-014.

### REQ-078: Wardens qualify Reports in a console
The intake console lists Reports by age and urgency and lets a Warden: open a Report, call
back the reporter or the person, correct fields, set urgency and the sensitive mark
(REQ-039), set the crafts and number of Gallants needed, then qualify, merge, refer, ask
for information or reject. Each action is logged with the acting Warden and time. Phase r1.
Must. Verified by TEST-014.

### REQ-079: Emergencies are referred, not dispatched
The form and the console show the local emergency number. A Warden can mark a Report as
referred and record to whom. The product never suggests it can handle an emergency
(PRIN-011, Q-011). Phase r1. Must. Verified by TEST-013.

### REQ-080: Intake data is restricted to those who need it
Reports have `role:warden` visibility; Calls have `role:marshal` visibility plus a
redacted summary (category, coarse area, time) that may be shown to candidates. The full
address and contact reach a Gallant only after they accept a Summons. Phase r1. Must.
Verified by TEST-016 and TEST-020.

### REQ-081: The reporter can follow their Report
A member sees the status of Reports they submitted. A Visitor receives a private link or
code that shows the status and lets them add information or withdraw. Phase r1. Must.
Verified by TEST-013.

### REQ-082: Duplicates are detected
The console flags Reports with a similar location, contact or description inside a time
window and offers to merge them. Phase r1. Should. Verified by TEST-014.

### REQ-083: The person helped can give feedback
After a Call is done, the person or reporter can confirm that help arrived and leave a
note, through the private link. Wardens see it; it feeds the Gallant's Deed confirmation.
It is a `report.feedback` event that Marshals also read; a Marshal's device records the
Deed (ADR-023, decision 13).
Phase r1. Should. Verified by TEST-016.

### REQ-084: Reports can be submitted offline
A member can write a Report with no connection; it is queued and sent on sync, with the
time it was written. The public form requires a connection to a Keep, which may be a local
Keep (REQ-051). Phase r1. Must. Verified by TEST-007.

## Offline

Members draft and queue Reports offline. Wardens review Reports already synced and their
decisions sync later; concurrent decisions resolve by REQ-025.

## Encoding choices made in TASK-043

- A `report.submitted` verifies only when `fields` holds text for `subject`, `craft`,
  `description`, `place`, `cell`, `when` and `contact`, none of them blank, with
  `subject` and `when` inside their lists (ADR-021, decision 3) and `cell` a geohash.
  Optional fields and fields a reader does not know are carried as text.
- Unasked `report.info_added` is accepted in `submitted` and `in_review` and is not
  reported as skipped; after a decision or a withdrawal it is superseded.

## Encoding choices made in TASK-046

- `report.qualified` now requires `call`. `report.assessed` carries `fields`, a text map
  naming at least one field; `urgency`, `sensitive`, `subject`, `when`, `gallants` (1 to
  20) and `cell` are checked against their lists, other fields are free text.
- `call.opened` carries `report` and `fields`; a Call's skip reasons are `unqualified`
  (no accepted qualification names it yet), `superseded`, `unauthorized` and
  `not_a_circle`. A redacted qualification no longer names its Call.
- A merge that names itself, no Report, or a Report that is merged, withdrawn, rejected
  or transferred at that point is skipped as `no_target`.
- A copy's `origin` is the text `<scope>#<entity>`; `reporter` is a key and makes its
  holder a participant.
- The scope state gained `reportRecords` (assessed fields, log, Call, merge and transfer
  targets per Report) and `calls`.
- Duplicate descriptions are compared by distinct words, split on anything that is not a
  letter or digit: at least half the words of the shorter one, which must have three.

## Encoding choices made in TASK-047

- A copy is admitted on `/push` without a stamp when its `origin` names a Report this
  Keep holds in a recognized scope, that Report stands `transferred` to the copy's
  scope under the copy's entity id, and the transfer's author signed the copy. Any
  other Report naming an origin gets `stamp_required` there, as any outsider's does.
- A `call.opened` in the `order` scope is refused with `not_a_circle`. Since TASK-051
  one that no standing qualification names is refused with `unqualified` (ADR-024,
  decision 4); a refused Call is not kept, so it is taken when pushed again after its
  qualification.
- The reporter lookup reads the payload field `reporter` of `report.submitted` events.

## Encoding choices made in TASK-048

- The console writes `report.assessed` readable by `role:warden`, the Call by
  `role:warden+role:marshal`, and every other step by Wardens and the Report's
  participants. A qualification is refused on the device, before anything is written,
  when the Report as assessed lacks a field a Call needs.
- The queue lists every Report the device holds, waiting ones first by urgency and then
  by the time written; a Report not yet assessed counts as normal urgency.
- A status code is followed through at most four transfers. Until the copy has reached
  the Keep the reader is shown the original as passed on.

## Encoding choices made in TASK-044

- A Report from someone outside the Circle goes to `POST /intake/report` with a session,
  as `{ event, stamp: { salt, counter } }`, and gets one push outcome back. On `/push`
  such a Report is refused with `stamp_required`. Other reasons: `members_only`,
  `rate_limited`, `stamp_unknown` (no such salt, spent or expired), `stamp_invalid`,
  `not_a_report`, `too_many_follow_ups`.
- The stamp digest is SHA-256 over the text `gallants/v1/intake|<salt>|<event id>|<counter>`,
  counter in decimal. A salt is spent by the first stamp naming it, valid or not.
- Only an accepted Report counts against the limits. Starting allowances: 5 an hour and
  20 a day per address, 3 an hour and 6 a day per contact detail, compared without
  case, spaces or punctuation. Salts and counters live in memory: a restart clears them.
- A Charter area covers a cell when one is a prefix of the other. `GET /intake/chapters`
  also returns the Keep's own emergency number (KEEP_EMERGENCY_NUMBER).
- A Report's creator is listed the Circle in `hello` and may pull it; the Keep serves
  them what `canRead` admits and nothing else.

## Encoding choices made in TASK-045

- The status code is the report key's 32-byte secret as 64 hex characters. The public
  form lives at the fragment `#/report` and the status page at `#/report/<code>`, so
  the code never reaches a server.
- A reader outside the Circle cannot check a Warden's grant, so `reportAsServed` takes
  the steps the Keep served, after verifying each signature, and applies the Report
  machine to them. Members inside the Circle reduce with every grant checked.
- To find a Report by its code the device pulls each scope `hello` lists except its own.
- A member reports from the page of a Chapter they belong to. The Report is signed by
  the persona that joined there, kept on the device and sent by the ordinary sync with
  no stamp. The Circle view lists Reports by entity, state and creator; the page shows
  the member their own.
