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

## PROG-043 (2026-12-07) TASK-032: the recovery bundle, ADR-018 accepted and built

Tasks: TASK-032. Agent: Opus 5.5.

Done: the owner accepted ADR-018 (FACT-043). The protocol derives the locator, sealing
key and bundle key from passphrase and recovery name, seals the root secret with
WebCrypto AES-256-GCM and signs writes and deletes; vectors published. The Keep files
bundles by locator in SQLite and PostgreSQL, takes only changes signed by the filed key
and newer than it, and limits lookups per address (behind Caddy, the forwarded one,
KEEP_TRUST_PROXY in the Compose stack). The web app derives in a worker with progress,
stores a bundle from the coat of arms screen, and restores from one on a clean device;
the restore screen says that without phrase or bundle there is no way back.

Verified: `pnpm run check` (63 files, 231 tests), including the vectors checked against
Node.js's own scrypt, HKDF, AES-GCM and Ed25519; `pnpm --filter @gallants/keep run
test:postgres` (BUNDLE scenario passed on PostgreSQL; the first try failed before any
scenario, the database not yet accepting connections); `pnpm --filter @gallants/web run
evidence` exit 0: a too-short passphrase refused, the bundle stored, then in a second
browser profile a wrong passphrase found nothing and the right one brought back the
masked and the named coat of arms after sync, no axe violations; Astryx doctor on source
and build. TEST-005 bundle path passes in Chromium.

Not done: changing the passphrase leaves the old bundle on the Keep (the web app does
not remember it). No phone or browser timing of the derivation (FACT-041 is Node.js on a
laptop). Firefox and Safari not run. No human has looked at the new card and restore
form. The first full check failed in the browser project while Vite optimized the newly
imported scrypt module; a rerun passed. A second device waits on ADR-019 and Q-020.

## PROG-044 (2026-12-07) TASK-032: a new passphrase deletes the old bundle

Tasks: TASK-032. Agent: Opus 5.5.

Done: ADR-018, decision 6. The web app keeps the current bundle's locator and bundle
key in a second sealed vault record; storing under another locator retires the old one
and deletes it on the Keep, and a delete that could not reach the Keep stays retired
and is sent with the next store, which the card then says. A bundle restore adopts the
bundle it came from. Recorded in SPEC-004 under REQ-032.

Verified: `pnpm run check` (63 files, 236 tests), with service tests against a local
Keep for the change, a cut delete retried on the next store, and an adopted bundle
retired; the sealed record in Chromium and WebKit. `pnpm --filter @gallants/web run
evidence` exit 0: the first device stores a bundle, then stores again under a new
passphrase; in a second browser profile the old passphrase finds nothing and the new
one restores both coats of arms after sync; no axe violations. Astryx doctor clean.

Not done: a device restored from the phrase cannot delete a bundle stored elsewhere.
Retired deletes are retried only on the next store, not on sync. Phone timing, Firefox
and Safari still not run; no human has looked at the screens.

## PROG-045 (2026-12-08) TASK-032: the QR library approved; ADR-019 held back by a flaw

Tasks: TASK-032. Agent: Opus 5.5.

The owner approved a QR library (FACT-044, answering Q-020). `qr` 0.7.2 was fetched with
`npm pack` and read: still the latest release, no dependencies, no install scripts,
typed exports for drawing SVG and reading camera frames. It was not installed. Before
building, ADR-019 was checked step by step: its check number cannot be shown on the new
device before the secret leaves the first device, and a number from one key alone can
be forged by trying keys. Raised as Q-021 for the architect; ADR-019 stays proposed.

Verified: `python3 tools/gmem.py closeout`. No product code changed.

## PROG-046 (2026-12-08) TASK-032: a delete still owed is retried after every sync

Tasks: TASK-032. Agent: Opus 5.5.

A replaced bundle that the Keep was out of reach to delete is now deleted after every
sync, as well as with the next store. The recovery bundles gained `retryRetired`, which
writes nothing when no delete is owed; the profile screen calls it after each exchange
with the Keep. The card's warning now says so. SPEC-004 under REQ-032 updated.

Verified: `pnpm run check` (63 files, 237 tests), with a new service test against a
local Keep: no write when nothing is owed, a delete cut by the network stays owed, the
retry sends it once the Keep is reachable, and the old passphrase then finds nothing.
Not run, at the owner's word ("without test"): the browser evidence run. The call from
the profile screen after a sync has no test of its own.

## PROG-047 (2026-12-09) TASK-015: ADR-020 proposed for Circles

Tasks: TASK-015. Agent: Opus 5.5, drafting at the owner's instruction (FACT-045).

ADR-020 answers Q-022: a Circle's scope is named by a one-use founding key that a
Seneschal recognizes in the Order scope; the Charter, membership machine, offline
invites, vouches and the per-Circle visor are signed events in the Circle; Gallant
status is a grant that needs two vouches; sensitive roles need the named visor; the
Keep serves each event by its visibility.

Verified: `python3 tools/gmem.py closeout`. No product code changed.

## PROG-048 (2026-12-09) TASK-039: Circles in the protocol

Tasks: TASK-039, TASK-015. Agent: Opus 5.5.

ADR-020 accepted (FACT-046); TASK-015 split into TASK-039 to TASK-042. In
`packages/protocol`: a Circle scope is named by its 64-hex founding key, which ends its
chain of grants; `circle.recognized` in the Order scope and `reduceCircle` gate a
Circle's events; the Charter, the membership machine with offline-signed single-use
invites, vouches, the two-vouch rule for `gallant` and the named-visor and Gallant
status rule for Warden, Marshal and Steward. The test Circle is now `circle:` plus
ROOT's key; fixtures, the Keep scenario and the bench declare named role holders with
founding Gallant status. The Keep loads joins, vouches and the Charter with grants.

Verified: `pnpm run check` (69 files, 261 tests) in Node.js, Chromium and WebKit. New
tests: membership (open, request, admit, leave, remove, rejoin), invites (admit once,
expiry, revoked Steward, tampering), the vouch rule, the visor and status rule, founding
Stewards, recognition. TEST-003 now counts members, vouches and recognized Circles; the
lowest of each over 12 runs was 39, 51 and 54 (minimum 21). Vectors regenerated.

Not done: the Keep does not refuse events in an unrecognized Circle nor filter reads
(TASK-040); no screens (TASK-041).

## PROG-049 (2026-12-09) TASK-040: the Keep holds Circles

Tasks: TASK-040, TASK-015. Agent: Opus 5.5.

The Keep refuses an event in a Circle no Seneschal recognized (`unrecognized`), and a
revoked holder's next event as before (`unauthorized`). Pulls take the reader's persona
and leave out, header and all, what it may not see; the cursor moves past it. `hello`
lists a Circle only while the persona is a member. The read rule is `canRead`,
`scopeReaders` and `participantsOf` in `packages/protocol` (REQ-120), with `holds` on the
authority; the Keep's side is `apps/keep/src/circleRules.ts`. Keep fixtures now found
the test Circle first (recognition, open Charter, Dara as a member), so counts include
those two Circle events. Read details recorded in SPEC-012; Q-023 raised for requesters
who are not members.

Verified: `pnpm run check` (73 files, 277 tests) in Node.js, Chromium and WebKit. New
tests: `packages/protocol/src/visibility.test.ts` (circle, role, participants, order,
public, unknown role) and `apps/keep/src/circles.test.ts` (unrecognized refused, then
accepted; revoked Warden refused; three readers see different events with the same
cursor; leaving drops the Circle from `hello`). Not run: `test:container`,
`test:postgres`, `exp005` and `load`, which need Colima; they were updated to found the
Circle and only typechecked.

Cost to watch: each push into a Circle reduces the Order's grants, and each pull and
`hello` reduces the Circle's role and membership log.

## PROG-051 (2026-12-09) TASK-042: the permission matrix, generated from SPEC-013

Tasks: TASK-042. Agent: Opus 5.5.

`specMatrix()` (`apps/keep/src/testing/specMatrix.ts`) reads SPEC-013's Markdown table
and fails on any unmapped row, column or cell. From it, `apps/keep/src/matrix.test.ts`
gives one holder per role (all eight, the Seneschal as Keep administrator) and checks per
cell that the Keep accepts or refuses the event (submit, vouch, qualify, dispatch, manage
members, manage the Order) and serves or withholds the read, `hello` listing included;
and that `PERMISSIONS` equals the spec. `apps/web/src/circles/circleMatrix.test.ts`
checks the page's `can()` for all 120 cells. Fixed on the way: `role.granted` and
`role.revoked` by someone who may not grant were not skipped by the reducer (REQ-120);
Keep fixtures now grant qualified roles, and the vectors were regenerated.

Verified: `pnpm run check` (77 files, 477 tests, 64 todo). Mutation check: flipping the
Gallant vouch cell in `packages/protocol/src/permissions.ts` fails the Keep cell, the
table test and the client cell; restored with no diff.

Not done: the 8 actions without features are `test.todo` (TASK-042 note), so the task
stays blocked. Visitors can pull the Order scope while SPEC-013 says no (Q-024).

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
