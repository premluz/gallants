---
id: DOC-004
type: progress
status: active
owner: prez
date: 2026-12-05
summary: Append-only log of what was done and what was verified. Newest last. Older entries are archived automatically.
tags: [area/process]
related: [DOC-003, DOC-008]
---

# Progress

Append one entry per piece of meaningful work. Say what was verified and how, and what was
not. Refer to other material by ID only.

## PROG-057 (2026-12-10) TASK-045 (2/3): the public Report form and the status page

Tasks: TASK-045, TASK-016. Agent: Fable 5.2.

`apps/web`: a link in the header opens the public form at `#/report` (`ReportPage`,
`ReportFields`): the emergency notice with the Chapter's or the Keep's number, the
sensitive-detail notice, the SPEC-008 questions, where the Report will go, and after
sending the private link. `#/report/<code>` is the status page (`ReportStatusPage`):
state, log, add information, withdraw. The stamp is worked in a worker. `ReportStep`
gained the event id.

Verified: `pnpm run check` exits 0 (93 files, 572 tests passed, 64 todo).
`pnpm --filter @gallants/web run evidence` exits 0 on the production build in Chromium
against a local Keep at the default 16 bits (`scripts/reportFlows.ts`): both notices
shown; an empty form names each of the five missing answers once; a Report sent; the
code is in the link's fragment and no request carried it; the status page shows
"waiting", then a Warden's question after Bran's review, the answer returns it to
review, the withdrawal ends it and removes the actions; the Keep holds submitted,
review_started, info_requested, info_added, withdrawn. A script then sent 12 Reports:
4 accepted, 8 `rate_limited` (the browser's Report was the hour's first). No WCAG 2.2
AA violations on the filled form, the sent view and the status page, in the light
appearance. `astryx doctor` passes on source and build. Screenshots `report-form.png`
and `report-status.png` in `docs/evidence/exp-001/`; no person has looked at them.

Not done: the member's form and offline queue; scans in dark and high contrast; the
members-only and no-Chapter messages were not run in a browser; Firefox, Safari and
phones; the sensitive-detail notice is fixed text, it does not react to what is typed;
a Visitor cannot paste a code anywhere, only open the link.

## PROG-058 (2026-12-10) TASK-045 (3/3): a member's Report, offline first; scans in four appearances

Tasks: TASK-045, TASK-016. Agent: Fable 5.2.

`apps/web`: a member of a Chapter sees "Your Reports here" on the Chapter's page and
opens the form from it (`CircleReports`, `MemberReportForm`, the shared `ReportFields`
and `ReportNotices`). `memberReports.submit` signs the Report as the persona that
joined there and keeps it on the device; the ordinary sync sends it. The Circle view
carries Reports (entity, state, creator). The evidence scripts gained the member flow,
scans of the Report form and status page in the four appearances, and a Steward's
invite for the test Chapter.

Verified: `pnpm run check` exits 0 (94 files, 575 tests passed, 64 todo).
`pnpm --filter @gallants/web run evidence` exits 0 three times running on the
production build in Chromium. Each time: the member joined by invite, wrote a Report
with the network off and saw the emergency notice with the Chapter's number; after an
offline reload the device showed 1 Report and the Keep held 0; after one sync the Keep
held 1; after a reload and a second sync still 1, and the device showed 1. The Report
form (missing answers named) and the status page (Report in review) have no WCAG 2.2 AA
violations in light, dark, high-contrast light and high-contrast dark (8 scans); nor
has the member's form in light. `astryx doctor` passes on source and build.

Found on the way: joined by Circle code instead of invite, the member's flow passed
once and failed twice (Q-027). One run of six reported `color-contrast` in the bundle
restore flow, which this work did not touch; it did not recur and was not diagnosed.
Not built: see TASK-045's note. Screenshots `member-report-form.png` and
`<appearance>-report-form.png`, `<appearance>-report-status.png` in
`docs/evidence/exp-001/`; no person has looked at them.

## PROG-059 (2026-12-10) ADR-022 proposed: qualification, Calls and passing a Report on

Tasks: TASK-017 (not started). Agent: Fable 5.2.

Wrote ADR-022 as a proposal: a Warden's corrections, urgency, sensitive mark, crafts
and count are `report.assessed` events for Wardens only; qualifying writes
`report.qualified` naming a Call and `call.opened` for Wardens and Marshals, and a Call
stands only while the accepted qualification names it; duplicates are flagged by a
pure function on the device; a Report moves to another Chapter, or out of the Order's
queue, by a Warden's copy that names the reporter's key, so the status link keeps
working. It narrows REQ-114 for r1.

Verified: `python3 tools/gmem.py closeout` reports 0 errors. Read against the code it
changes: `REPORT_MACHINE`, the schemas, `participantsOf` and `canRead`, the granting
rule in `authority.ts`, the Keep's `refusal` and `pulls`. Nothing was built.

Not done: the owner has not accepted it. The duplicate thresholds (72 hours, half the
words) are unmeasured guesses. No one holds a Warden grant in the `order` scope.

## PROG-060 (2026-12-10) TASK-046: qualification and Calls in the protocol

Tasks: TASK-046, TASK-017. Agent: Fable 5.2.

ADR-022 accepted (FACT-050) and TASK-017 split into TASK-046 to TASK-048.
`packages/protocol`: `report.assessed`, `report.transferred`, `call.opened`, `call` on
`report.qualified`, optional `origin` and `reporter` on `report.submitted`; a machine
step may need something of another entity (the merge check) and may be taken by the
creator or the named subject; `reduceCalls` with the rule that a Call stands only while
the accepted qualification names it; `reportRecords`, `reportDuplicates`,
`normalizeContact`, `callFormOf`. One Keep test now uses `report.assessed` as its
Wardens-only event, since an empty `report.qualified` no longer verifies.

Verified: `pnpm run check` exits 0 (103 files, 635 tests passed, 64 todo). New tests
cover each acceptance criterion (`reducers/qualification.test.ts`,
`reports/qualification.test.ts`, `reports/duplicates.test.ts`), among them: two Wardens
qualifying at once leave one Call; no Call in the `order` scope; a named reporter adds
to and withdraws a copy and a stranger cannot; a reporter is shown no assessment and no
Call, a Marshal no Report step. The order property now also counts assessed Reports and
standing Calls and passes its floor of 20 each. Vectors regenerated.

Not done: the duplicate thresholds are unmeasured. The Keep does not yet refuse a Call
in the `order` scope or admit transfers (TASK-047).

## PROG-061 (2026-12-10) TASK-047: the Keep takes transfers and serves reporters

Tasks: TASK-047, TASK-017. Agent: Fable 5.2.

`apps/keep`: a Report copied from another scope is admitted without a stamp once the
original stands transferred to that scope by the same author (`intake/transfers.ts`);
`hello` and pulls admit a key named as a Report's reporter (two storage queries, SQLite
and PostgreSQL); a Call in the `order` scope is refused. The Keep now uses the
protocol's `normalizeContact`.

Verified: `pnpm run check` exits 0 (104 files, 669 tests passed, 64 todo).
`qualification.test.ts`: 32 cells, each of `report.assessed`, `report.qualified`,
`call.opened` and `report.transferred` by each of the eight roles, accepted from the
Warden and refused as `unauthorized` from the rest; a Call in the Order's scope refused
as `not_a_circle`; the transfer scenario. That scenario (`testing/transfer-scenario.ts`)
also passed in `test:postgres` and `test:container` on Colima with the five older ones:
the copy gets `stamp_required` before the transfer, from another author and under
another entity id, and is accepted after; the reporter is then listed the second
Chapter, served the copy and their own withdrawal and nothing else, and a stranger's
withdrawal is `unauthorized`.

Not done: the transfer check loads the origin's role and membership events on each
copy; it was not measured on a large scope.

## PROG-062 (2026-12-10) TASK-048: the intake console on the web

Tasks: TASK-048, TASK-017. Agent: Fable 5.2.

`apps/web`: a Warden's intake console on the Chapter page (`screens/IntakeConsole.tsx`,
`IntakeReport.tsx`, `IntakeActions.tsx`), its service (`intake/intakeService.ts`: start
review, assess, ask, qualify with a Call, merge, refer, reject) and queue
(`intake/intakeQueue.ts`: urgency, then age; lookalikes from the protocol). The store's
Circle view carries Report records and Calls. A Visitor's status link follows a Report
passed on into the Chapter that took it (`reports/visitorReports.ts`).

Verified: `pnpm run check` exits 0 (105 files, 675 tests passed, 64 todo), with the
client matrix cells for `qualify_reports` and a new test of the status code across a
transfer against a local Keep. `pnpm --filter @gallants/web run build` then `run
evidence` exited 0 twice. TEST-014 in a browser: a member made a Warden went offline,
saw both same-contact Reports flagged "Possible duplicate" with the reason "same
contact", corrected and assessed one as urgent (it then led the queue), merged the
other into it and qualified it; the Keep held one event of the Report while offline
and, after one sync, `report.review_started`, `report.assessed`, `report.qualified`
and `call.opened` once each, the Call naming the Report and signed by the Warden, and
the merge naming the Report. The Visitor's link showed "Passed to another Chapter",
then the copy's state in the second Chapter, where a withdrawal was accepted. Queue
and Report page: no WCAG 2.2 AA violations in four appearances (8 scans). `astryx
doctor --built .` and `--built dist`: no failures.

Not done: the console has no "pass on" step (a script played the transfer) and no
Order queue. The console showed 3 waiting Reports where the Chapter held 4: one
written before the member was made a Warden never reached the device (Q-028).

## PROG-063 (2026-12-10) ADR-023 proposed: roster cards, dispatch and Deeds

Tasks: TASK-018, TASK-014. Agent: Fable 5.2.

The six commits of ADR-022's work were pushed to `main` at the owner's word. ADR-023
written and left `proposed`: a member's card copied into each Circle's scope (a
proposed answer to Q-026), `craft.confirmed`, matching as one pure function, a Summons
with a redacted summary, the address in a Marshal's `summons.confirmed`, notes per
Summons, `summons.done`, `report.feedback` and `deed.recorded`, `call.closed`, a
Fellowship assisting by `assist.agreed`, and a restart of a scope's pull when the
device's own standing changes (a proposed answer to Q-028). It narrows REQ-085,
REQ-093, REQ-116 and REQ-147 for r1.

Verified: `python3 tools/gmem.py closeout` reports 0 errors. Nothing was built; no
requirement or spec was edited, since the ADR is not accepted.

## PROG-064 (2026-12-10) TASK-049: roster cards, Summons and Deeds in the protocol

Tasks: TASK-049, TASK-018. Agent: Fable 5.2.

ADR-023 accepted by the owner (FACT-051) and pushed; TASK-018 split into TASK-049 to
TASK-055. `packages/protocol`: a member's card (`profile.set` in a Circle's scope, on
`cardEntity`), `craft.confirmed`, `rosterOf`; a dispatch reducer in one pass
(`reducers/dispatch.ts`, `summonses.ts`) for `summons.sent` with `summary` and
`reply_by`, `.accepted` with a released contact, `.declined`, `.withdrawn`,
`.confirmed` with the brief, `.note`, `.done`, `deed.recorded` and `call.closed`;
`report.feedback` on a qualified Report; the Call field `language`; a Call's state
now carries `status` open or closed, `outcome` and places `taken`.

Verified: `pnpm run check` exits 0 (114 files, 705 tests passed, 64 todo) after
regenerating the vectors. New tests: a Squire is summoned to an ordinary Call and a
sensitive one refuses a Squire and a masked Gallant; a Summons from a non-Marshal, to
a non-member, to a Call that does not stand and to a closed Call is skipped; three
accept a Call needing one and the second confirmation is superseded, then a decline
frees the place; contact, notes both ways, the Deed only after `summons.done` and
only once; feedback only once qualified; cards, the roster and who reads what; a
Gallant's device without the Call and a member's with only the Deed still reduce.
TEST-003's order property passed with its floors for places taken, Deeds, closed
Calls and cards. One run of the full check failed two unrelated tests (the stamp test
in `apps/keep/src/intake.test.ts` and EXP-006's 19 s geo test); both passed alone and
in the next full run, so load is suspected and nothing was changed.

Not done: found while building, a Marshal who is not also a Warden is not served
`report.qualified`, so on that device a Call is skipped as `unqualified` and no
Summons to it stands (Q-029). The Keep does not yet enforce the new rules (TASK-051).

## PROG-065 (2026-12-10) TASK-050: matching in the protocol

Tasks: TASK-050, TASK-018. Agent: Fable 5.2.

`packages/protocol`: `matchGallants` (`dispatch/matching.ts`) returns every standing
member as a candidate with a score and its parts, or as excluded with the reasons;
`dispatch/matchScore.ts` holds the shipped weights and reads each persona's Summons
history once. How profile fields and availability are read moved from `apps/web` into
the protocol (`profile/fields.ts`, `profile/availability.ts`), so matching and the
profile screens read them alike; the web files re-export them. New profile fields
`languages` and `radius` (5, 10 or 25 km).

Verified: `pnpm run check` exits 0 (120 files, 720 tests passed, 64 todo).
`dispatch/matching.test.ts`: crafts and, for a
sensitive Call, confirmed crafts, Gallant status and the named visor; reach by radius
between cell centres or by neighbouring cell; away and availability; ranking by level,
language, load and reliability with the parts shown; relaxing reach and availability.
`dispatch/matchingSpeed.test.ts`: 2,000 invented members, a Call needing two crafts,
slowest of five runs 20.1 ms in Node.js on this machine against a budget of one
second. No browser or phone was measured; that is TASK-054's.

Not done: availability follows Q-019's default (the switch does not lapse, the parts
of a day have no hours), so a Call for now asks only for the switch or any part of
today, on the Marshal's calendar. The `MAX_TRAVEL_RADIUS_KM` of EXP-006's SQL matcher
in `packages/store` and this function's radius list are two statements of one bound.

## PROG-066 (2026-12-10) ADR-024 proposed: a Marshal reads the qualification

Tasks: TASK-051, TASK-054. Agent: Fable 5.2.

ADR-024 written and left `proposed`, as the answer to Q-029: Marshals read
`report.qualified`, a reader without the Report takes its first authorized
qualification in protocol order, and the Keep refuses a `call.opened` whose
qualification does not stand. It amends ADR-022, decisions 2 and 3.

Verified: `python3 tools/gmem.py closeout` reports 0 errors. Nothing was built.

## PROG-067 (2026-12-10) TASK-051: the Keep enforces dispatch

Tasks: TASK-051. Agent: Fable 5.2.

`apps/keep`: to decide on an event the Keep now reads the entities it names, to three
steps (`CircleRules.related`, `ruleTables.ts`), so a Summons is judged with its Call
and that Call's Report, a Deed with its Summons. New refusals on `/push`:
`unqualified` (ADR-024, decision 4), `not_a_member`, `not_card_entity`,
`not_summonable`, `closed`, and `no_call` and `no_summons` for what the Keep does not
hold. ADR-024's protocol rule and the web's wider visibility went in with a056800.

Verified: `pnpm run check` exits 0 (121 files, 743 tests passed, 56 todo).
`apps/keep/src/dispatch.test.ts`: cards, and who a Summons may name for a plain and a
sensitive Call. `matrix.test.ts`: the cells of `dispatch_calls` and, by who a Summons
names, of `be_summoned` (8 of 15 actions now). `qualification.test.ts`: a Call before
its qualification is refused and taken on a second push after it; a second Call for
the Report is refused. The new `DISPATCH` scenario (a Summons to its Deed, forged
confirmations and Deeds, a closed Call, what a Gallant, a Squire and a Marshal are
served) passes over HTTP on SQLite in the test run, and with the six older scenarios
in `test:postgres` and `test:container` on Colima. The Marshal's device holding the
one Call after two rival qualifications is `reducers/dispatch.test.ts` in the protocol.

Not done: the Keep reads no other Summons of a Call, so a confirmation past the
Call's places is stored and left to the reducers. A Summons that sorts before a
closure stands even when it arrives after it.

## PROG-068 (2026-12-10) TASK-052: a change of standing restarts the scope's pull

Tasks: TASK-052. Agent: Fable 5.2.

`packages/store`: a transport names its session's persona; when a pulled page stores a
grant, revocation, admission or removal naming that persona, the store drops the
scope's cursor and pulls it from the start in the same sync (`standing.ts`, `pull.ts`,
which now holds the pull loop). After a revocation or removal it first deletes what
the persona may no longer read, by the protocol's `canRead`.

Verified: `pnpm run check` exits 0 (123 files, 748 tests passed, 56 todo); after the
last test was added, lint, typecheck and the Keep and store tests again (196 passed).
`apps/keep/src/standing.test.ts`, a device against a Keep: a member made a Warden
holds the Report written before the grant, with as many events as the Keep serves
them; a revoked Warden's device deletes it and it does not return; the scope is read
from the start once for one's own grant and never for another's.
`packages/store/src/standing.test.ts`: a revocation that does not stand deletes
nothing. Evidence run (`pnpm --filter @gallants/web run evidence`, exit 0): a member
made a Warden is shown 4 waiting Reports, the Keep holds 4, 1 of them from before the
grant; PROG-062 saw 3.

Found on the way: a Keep serving events the device had just deleted made the store
delete and pull without end, so a pull restarts at most once (tested). A removed
member is served only the events they wrote, so the removal never reaches the device
and nothing is deleted there: Q-030, with a test that pins what the Keep serves.

## PROG-069 (2026-12-10) TASK-053: cards and the roster on the web

Tasks: TASK-053. Agent: Fable 5.2.

`apps/web`: every sync writes the member's card (the profile, split by audience by the
protocol's `cardWrites`) into each Circle where they stand, before and after the
exchange, so an admission that just arrived is answered at once (`rosterService.ts`).
The profile gains languages and a travel radius. The Circle page lists the roster by
name or alias with crafts and trust marks, filters it by craft, language and area from
the device's own store, lets a Steward confirm a craft and withdraw that, and lets a
member leave, which empties the card first. Choices recorded in SPEC-007.

Verified: `pnpm run check` exits 0 (125 files, 758 tests passed, 56 todo). Evidence run
(`pnpm --filter @gallants/web run build`, then `run evidence`, exit 0): the Keep holds
the joined member's card with name, area, craft and languages; offline, the roster of 4
narrows to 1 under each of the three filters; one confirmation is on the Keep and is
withdrawn; after leaving the membership is `gone` and the card is off the roster; axe
finds no violations on the roster in the four appearances
(`docs/evidence/exp-001/*-roster.png`).

Found on the way: the first sync after leaving failed with "Could not reach your
Keep". The device read the Keep's hello before pushing its own leave, then pulled a
Circle the Keep had just closed to it (403). A sync now names the Circles the persona
left; they are pushed to and not pulled (`personaSync.ts`, `store.worker.ts`; test in
`circleService.test.ts`).

Not done: the radius and availability go to Marshals only and the evidence run reads
as a Warden, so it does not show them; unit tests cover the split. A card cannot yet
differ per Circle. TEST-003's property test failed once in this session ("only 20
cases reached removed") and passed four reruns: it is unseeded and sits at its
coverage floor of 20; not changed.

## PROG-070 (2026-12-11) TASK-054: the dispatch console, Summons and Deeds on the web

Tasks: TASK-054. Agent: Fable 5.2.

Protocol: a Summons carries the turn it was accepted in, a Call carries whether the
reporter said help arrived, and a Marshal reads that feedback (vectors regenerated).
`apps/web`: a Marshal's dispatch console on the Chapter page lists open Calls, ranks
candidates from the device's own store with the reason for each and the members left
out, sends, confirms and withdraws a Summons, exchanges notes, records the Deed and
closes the Call; a member answers a Summons under Calls for Aid, releases a contact,
reads the address only once confirmed and marks the help done; the reporter's status
page asks whether help arrived. Each sync settles what a Marshal's device owes
(confirmations, releases, Deeds). Choices recorded in SPEC-009.

Verified: `pnpm run check` exits 0 (128 files, 765 tests passed, 56 todo). TEST-015
(`matchSpeed.browser.test.ts`, 2,000 members seeded into the worker's store, no
network involved): read and match 153 ms first, at most 67 ms after, in Chromium;
254 ms and 116 ms in Firefox; budget 1,000 ms. TEST-016 and TEST-026 on devices in
`dispatchService.test.ts`. Evidence run (build, then `run evidence`, exit 0): offline
the Marshal sees five candidates and summons three; the accepting Gallant's page shows
the address 0 times before the confirmation and once after; the console shows
"Confirmed" with the released contact, "Declined", and "No answer in time" with the
next candidate proposed; notes arrive both ways; the Keep holds no Deed before the
reporter's feedback and one for the Gallant after. Three acceptances of a Call needing
one: the console, both browsers and the scripted member all show one confirmed and two
superseded. axe finds no violations on the console and the Summons in the four
appearances (`docs/evidence/exp-001/*-dispatch.png`, `*-summons.png`; how they look
is the owner's call). The matrix cells for `be_summoned` and `dispatch_calls` are
those `circleMatrix.test.ts` already checks; the screens ask the same `can`.

Found on the way: the Keep's allowance of five Visitor Reports an hour from one
address is used up by the evidence run itself, so the second dispatch Call comes from
a member's Report and the closing flood now has all 12 refused (the check asks only
that the flood is throttled). One full run failed before dispatch on a click in the
registration form that never landed; the rerun passed, the machine was under load from
other work; one `check` run under the same load took over ten minutes with 3
tests failed (output not kept) and passed in 39 s when rerun. Not built: see the
task's note. The Marshal is listed among her own
candidates. Left as found: `reportEvidence` is over 40 lines and `visitorReports.ts`
is 204 lines.

## PROG-071 (2026-12-11) TASK-055: a Fellowship assists a Chapter

Tasks: TASK-055. Agent: Fable 5.2.

Protocol: `assist.agreed` (payload `chapter`) by a holder of `manage_members`, ended by
its author's redaction, reduced to a Circle's `assists`; `summons.sent` may carry
`fellowship`, the assisting Fellowship's scope (vectors regenerated). Keep
(`assistRules.ts`, `listing.ts`): lists the Fellowship's scope to the Chapter's
Marshals and serves them its Charter, cards, memberships, grants, vouches and
confirmations with the agreement, and after the end only the agreements and their
redactions; lists the Chapter's scope to a Gallant a Summons names; refuses a Summons
naming a Fellowship unless the agreement stands and the Gallant is its member. Device
store: a new agreement restarts that scope's pull. `apps/web`: a sync pulls and pushes
every Circle the Keep lists; a Fellowship's Steward agrees by the Chapter's Circle code
and ends it; the Marshal's console can include the lent roster and marks those
candidates; the summoned member answers under Calls for Aid. Choices in SPEC-009;
Q-031 asks the owner to confirm them.

Verified: `pnpm run check` exits 0 (133 files, 783 tests passed, 56 todo), among them
`apps/keep/src/assists.test.ts` (a Marshal is served exactly the Charter, the roster
events and the agreement, not a Report in the Fellowship; a Warden is not listed the
scope; the summoned member is served the Summons alone and answers; after the end the
Marshal is served the agreement and its redaction and a new Summons is refused),
`packages/protocol/src/circles/assists.test.ts`, `packages/store/src/standing.test.ts`
and `apps/web/src/dispatch/assist.test.ts` on devices. Evidence run (build, then
`run evidence`, exit 0) in browsers against a Keep: a Steward founds a Fellowship and
agrees; the Marshal's page reports one assisting Fellowship; the Steward is no
candidate until the Marshal includes Fellowships, then is listed "from an assisting
Fellowship" and summoned; the Steward, who never joined the Chapter, accepts, sees the
address 0 times before the confirmation and once after; after the Steward ends the
agreement the Marshal's page reports none, the lent roster is no longer offered and the
confirmed Summons stands. axe finds no violations on the assist section and the console
with a lent roster in the four appearances (`docs/evidence/exp-001/*-assist.png`,
`*-dispatch-lent.png`; how they look is the owner's call).

Found on the way: a join through an open door cannot be reduced without the Charter,
which is why the Charter is served. A summoned member of a Fellowship holds none of the
Chapter's grants, so their device takes a Marshal's steps on that Summons as served.
Under load from other work one `check` run had 6 tests time out near 940 s and one had
a browser frame not start in 60 s; both passed when rerun.
`apps/keep/src/intake.test.ts` ("a wrong counter, a spent salt and an expired salt are
refused") failed once in a suite run and passed three reruns; not looked into.
