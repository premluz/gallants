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

## PROG-050 (2026-12-09) TASK-041: Circles on the web

Tasks: TASK-041, TASK-015. Agent: Opus 5.5.

A Circles tab and a Circle page in `apps/web`: found a Chapter or Fellowship with a
one-use key (co-founders by persona code), join with an invite or Circle code, and on
the page the Charter, members, role holders, invite codes, admit, vouch, the Accolade,
and Marshal grant and revoke, each offered only when the member's roles allow it. The
store pushes to a Circle before it may read there and lists each persona's Circles and
role holders (`packages/store`); the worker and `circleService` carry it. Design
details in SPEC-012.

Verified: `pnpm run check` (75 files, 283 tests), with new tests for the Circle service
(the TEST-019 path on two devices; a masked Marshal never holds the role), the
permission helper and the store's push-only Circle sync. `pnpm --filter @gallants/web
run evidence` exits 0: in Chromium against a local Keep a founder founds, the dev
Order's Seneschal key recognizes, the founder admits a co-founder, a second device joins
offline by invite code, two vouches, the Accolade, Marshal granted and revoked; the
Keep then holds the member as a Gallant with two vouches and no Marshal, and the
member's device shows the role holders. No WCAG 2.2 AA violations on the Circles screens
in four appearances or on the flow's states. `astryx doctor` passes on source and build.
Screenshots refreshed, `circle-page.png` added.

Not built: a Seneschal's own recognize screen (the evidence signs it with the test key);
QR invites; member names (rows show 8 characters of the persona key, since profiles
stay in persona scopes); the requester's follow-up (Q-023).

## PROG-052 (2026-12-09) Keep tests on Colima after the Circle seeds

Tasks: none (the rerun HANDOFF asked for after PROG-049). Agent: Opus 5.5.

Verified: `pnpm --filter @gallants/keep run test:postgres` and `run test:container` on
Colima both exit 0; TEST-007, TEST-008 (752 events; 22 and 56 rounds), TEST-009 and the
bundle checks pass on each.

Not done: roster search (REQ-072) was looked at as the next TASK-014 slice and found
blocked: a member's profile never reaches other members, and no profile field holds a
language. Raised as Q-026.

## PROG-053 (2026-12-09) ADR-021 proposed: Report intake

Tasks: TASK-016 (not started). Agent: Fable 5.2.

Wrote ADR-021 as a proposal answering Q-025 and Q-023: a Report is one event in the
Chapter's scope holding the form's fields; a Visitor signs with a one-use report key
carried in the status link; state-changing steps are readable by Wardens and the
creator; the Keep gates admission with a hashcash stamp, rate limits and a Charter
switch.

Verified: `python3 tools/gmem.py closeout` reports 0 errors. Read against the code it
changes: `REPORT_MACHINE`, `canRead`, the visibility pattern in `verify.ts`, the Keep's
`scopesFor`, `pull` and sessions. Nothing was built or measured.

Not done: the stamp's difficulty and the rate limits have no measured values; overlap
between Chapters (REQ-114) and moving a Report between scopes are left to TASK-017;
Q-024 and Q-026 are untouched. The owner has not accepted the ADR.

## PROG-054 (2026-12-09) TASK-043: Reports in the protocol

Tasks: TASK-043, TASK-016. Agent: Fable 5.2.

`packages/protocol`: `report.submitted` carries the form as `fields`, checked by
`isReportForm` (`reports/form.ts`); `report.withdrawn` and unasked `report.info_added`
(a step may now leave the state where it is); a visibility may join audiences with `+`
in `verifyEvent` and `canRead`, with `namesParticipants` for callers. The Keep's
`circleRules.ts` uses it. Every fixture that builds a Report now uses `reportFields`
(protocol, store, Keep). Vectors regenerated.

Verified: `pnpm run check` exits 0 (83 files, 525 tests passed, 64 todo), with new
tests in `reports/form.test.ts`, `reducers/workflows.test.ts`, `visibility.test.ts` and
`verify.test.ts`. TEST-003's order property now generates creator steps and counts
withdrawn Reports: 49 to 73 per run over eight runs, against a floor of 20.

Not done: the Keep does not yet serve a creator outside the Circle, check stamps or
limits (TASK-044); no screen writes a Report (TASK-045). A first attempt at the
coverage counter failed once in WebKit by chance; a forced withdrawal in the starting
set fixed it.

## PROG-055 (2026-12-10) TASK-044: the Keep takes Reports in

Tasks: TASK-044, TASK-016. Agent: Fable 5.2.

`packages/protocol/src/intake/stamp.ts`: the hashcash stamp. `apps/keep/src/intake/`:
challenges, rate limits, the Chapter lookup and the gate; `intakeRoutes.ts` with
`GET /intake/chapters`, `GET /intake/challenge` and `POST /intake/report`. `/push`
refuses an unstamped Report from a non-member; a creator may add 20 follow-ups; `hello`
and pull admit a Report's creator (`CircleRules.pulls`, storage `wrote`). Settings
KEEP_INTAKE_BITS and KEEP_EMERGENCY_NUMBER. Details in SPEC-008.

Verified: `pnpm run check` exits 0 (88 files, 551 tests passed, 64 todo), with
`intake.test.ts` (each gate, a 50-Report flood from one address throttled to the hourly
then the daily allowance, the contact limit, the members-only switch, the lookup, the
outside creator's pull, the follow-up cap) and `intake-http.test.ts`. `test:postgres`
and `test:container` on Colima exit 0 with a new INTAKE scenario that works a real
stamp. Hash rates measured on desktop: FACT-049; the default went from 18 to 16 bits.

Changed in existing tests, no assertion removed: the matrix's write cells are pushed
as already admitted, since the table decides permission and not admission; its read
cells use a second Keep no cell wrote to, since a holder who reported may now pull for
that Report; `hello.test.ts` expects `stamp_required` where an outsider's Report was
once accepted. One full run failed in `intake-http.test.ts` and 12 solo runs did not
reproduce it; real 18-bit work under load is the suspected cause, not confirmed. The
HTTP fixture now uses 8 bits.

Not done: no phone measured, so TASK-044 stays open. Allowances have no setting yet.
Limits and salts are per process. Nothing calls these routes from a device (TASK-045).

## PROG-056 (2026-12-10) TASK-045 (1/3): a Visitor's Report, client side

Tasks: TASK-045, TASK-016. Agent: Fable 5.2.

`packages/protocol`: `reports/reportKey.ts` (draw a report key; the status code) and
`reports/served.ts` (`reportAsServed`). `packages/store`: `intake.ts` (`fetchCoverage`,
`fetchStampChallenge`) and `HttpTransport.submitReport`. `apps/web/src/reports/`: the
Report events, the status link, the stamp worker and `visitorReports.ts` (submit, follow
by code, add information, withdraw). `startLocalKeep` takes intake settings.

Verified: `pnpm run check` exits 0 (92 files, 568 tests passed, 64 todo). New:
`visitorReports.test.ts` runs against a real Keep on loopback: the Chapter lookup, a
stamped Report, following it by code through a Warden's review and question, the
answer, the withdrawal; a second reporter sees only their own Report; a refused stamp
gives its reason and no code. `served.test.ts` covers the reader and the code.

Not done: no screen exists, so nothing here is reachable by a person; the stamp worker
itself has not run in a browser (the test works the stamp inline); the member's form
and its offline queue; TEST-013 as a browser run; WCAG scans.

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
