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

## PROG-082 (2026-12-11) TASK-061: the Keep holds Quests and Musters

Tasks: TASK-061. Agent: Opus 5.5.

- **Refusals:** the Keep refuses what the Quest reducer skips. The reducer's skip
  reasons are added to REFUSED, and a Muster's `quest` field is followed like `call`
  and `summons`, so its Quest's organizers count.
- **`QuestRules`** (`apps/keep/src/questRules.ts`) reduces a Circle's Quest events.
  - A member of the Order outside the Circle is served the `circle+members` events of
    entities a Steward listed Order-wide, and the redactions of those events, by the
    lent-scope pattern. `pulls` and `candidateScopes` list such a Circle through a new
    storage query, `circlesWith`, on SQLite and PostgreSQL.
  - An `attendees` event goes to those `attendeesOf` names, plus Stewards.
- **Serving:** `visible` moved from `circleRules.ts` to `serving.ts` to keep that file
  under 200 lines. It now takes every lender of a scope and the attendees.
- **`GET /quests`** (`questRoutes.ts`) needs a session. It ranks the persona's
  listings across the Circles it may pull with the protocol's `searchListings`. Its
  filters come from the address, and a malformed filter is refused with 400.
- **TEST-020:** `propose_quest` and `join_quests` moved from NOT_BUILT to cells.
- **Fix to TASK-060:** `verify.ts` did not accept the `attendees` audience, so a
  signed placement was refused as `malformed_event`. Fixed, with a case in the
  verify test.
- **Re-export:** the protocol re-exports all of `visibility.ts`, which brings
  `index.ts` back under 200 lines.
- **Fixtures (Q-027):** a join at lamport 0 sorts before the founding Charter and
  never becomes membership, so the scenario's members join at lamport 2.

Verified:
- `quests.test.ts` passes on SQLite: refusals, Order-wide serving to Alda and nothing
  to Cato, the place kept from the member waiting, search, the address filters, and
  401 without a session.
- `pnpm run test:postgres` prints "POSTGRES quests passed".
- The matrix passes 130 tests; its 16 todos are what remains NOT_BUILT.
- `pnpm run lint` and `pnpm run typecheck` pass.
- `pnpm run test` passes 943 tests with 2 failures:
  - Firefox's OPFS probe (SQLITE_CANTOPEN), as in PROG-081.
  - TEST-003 in Chromium. Its cause was not captured. The Chromium protocol project
    passes 145 of 145 when run twice, and the node TEST-003 passes in ten reruns.

## PROG-083 (2026-12-11) TASK-062 part 1: Quests on the device, store side

Tasks: TASK-062. Agent: Opus 5.5.

The store worker answers `quests` with a view built from the device's Circles
(`store/questView.ts`, `store/questRights.ts`, parsed in `store/questMessages.ts`).
- Unpublished items are shown only to their organizers and Stewards.
- A kept place is shown only to those `attendeesOf` names.
- The rights come from the same table: a Squire joins as a member without a grant.

The worker answers `keepQuests` through a new `HttpTransport.searchQuests`.
`quests/questService.ts` proposes, publishes, joins, answers and sets a place, each kept
on the device first and carrying its proposal's audience. `quests/questSearch.ts`
searches only what the Keep would list, with the protocol's `searchListings`, which is
now generic so a device ranks its fuller items by the same rule.

Supporting changes:
- The fake store moved out of `account/testing/fakes.ts` into `memoryStore.ts`, to
  stay under 200 lines.
- The relay hands `attendees` events to attendees.
- The Circle writer gained `keysOf`. The Chronicle keeps its own two copies of that
  lookup; they are left for a later clean-up.

Verified:
- `apps/web/src/quests` passes 15 tests: the offered actions; propose, publish and
  join across devices; two members taking the last place, with one place and one
  waiting on every device (TEST-026's Muster case); a kept place hidden from the member
  waiting; the local search; proposal checks; and the worker's answer parsing back.
- TEST-020's client cells for propose_quest and join_quests pass for all eight roles.
- `pnpm run lint`, `pnpm run typecheck` and `pnpm run test` pass (960 tests, no
  failures).

## PROG-084 (2026-12-11) TASK-062 part 2: the Quests screen

Tasks: TASK-062. Agent: Opus 5.5.

A Quests tab (`screens/QuestsScreen.tsx` and its parts) shows the device's search as a
grid of cards or a list with distances.
- **Distances** are measured between coarse cells from the persona's area.
- **Filters** (kind, craft, Circle, places free, words, layout) live in the address,
  `#quests?…` (`quests/questRoute.ts`), with the keys `GET /quests` reads. An address
  with a Quest search opens the tab.
- **Proposing:** a member proposes a Quest or a Muster where the table allows it.
- **Waiting for a Steward:** what waits for publication is listed for its organizers
  and Stewards, with Publish and, when asked, Publish to the whole Order.
- **Taking part:** a Quest is joined or left, and a Muster answered.
- **A Muster** offers its calendar file (`quests/calendar.ts`, RFC 5545, in UTC, with
  the place only when shown) and its place, set by an organizer or a Steward and kept
  for attendees if they choose.
- **Search the whole Order** asks the Keep with the same filters, and an offline failure
  is shown. Every flow states what happens offline.

`account/useDeviceView.ts` is the generic loading hook. `useChronicle` duplicates it
and is left for a later clean-up.

Verified:
- The calendar tests pass: escaping, folding at 75 octets on whole characters, UTC
  start, and the place only when shown.
- The address tests pass: the round trip, and the same keys for the device and the
  Keep.
- `pnpm run lint`, `pnpm run typecheck` and `pnpm run test` pass (964 tests).
- `pnpm --filter @gallants/web run build` passes, and `astryx doctor` passes on the
  source and on `dist`.
- No screenshot was taken yet; the evidence run is part 3.

## PROG-085 (2026-12-12) An ended assist agreement reaches its Marshals again; TASK-062's evidence run finds Q-035

Tasks: TASK-062, TASK-059 (a regression). Agent: Opus 5.5, by owner decision of 2026-12-12.

The evidence run failed in the assist flow on every run: a Marshal's device never
learned that an agreement had ended. `candidateScopes` (`apps/keep/src/listing.ts`)
found a Chapter's assisting Fellowships by reading the stored agreement's payload. Since
TASK-059 erases that payload, the Fellowship dropped out of `hello`, so the end was
never pulled. TASK-059 never reran the evidence run. Now `listing.ts` reads the Keep's
agreement note (`keep_agreements`) through a new storage call, `assistingFellowships`,
on both SQLite and PostgreSQL. The unused `CHAPTER` field name is gone.

`offlineFlows.ts` waited on the refused phrase's text, which the screen-reader
announcement can briefly double. The wait now looks inside the Coat of arms tab only.

The Quest evidence for TEST-018 and TEST-026 is written (`apps/web/scripts/quest*.ts`)
but not committed. One run reached its checks. They found a real gap, Q-035: a member
who gains a Muster place is never served a place set before they gained it. TASK-062
stays open.

Verified:
- `assists.test.ts` now also checks that the Marshal is still listed the Fellowship
  after the end. It fails with the old lookup and passes with the new one.
- All 23 Keep test files pass (239 tests).
- `test:postgres` exits 0.
- Lint and typecheck pass.
- In later evidence runs the assist flow passed.
- The machine ran at load averages of 20 to 140, from other projects. Under that load
  the roster and Circle flows failed now and then, in code this change does not touch.

## PROG-086 (2026-12-12) TASK-062 done: TEST-018 and the Muster case of TEST-026 in the evidence run; ADR-027

Tasks: TASK-062, TASK-020. Agent: Opus 5.5, by owner decision of 2026-12-12.

The owner answered Q-035 with option (a) (FACT-057), recorded as ADR-027. When the Keep
accepts the persona's own going answer, the device drops that scope's cursor
(`restandOnSent` in `packages/store/src/standing.ts`, called from `outbox.ts`). A
pulled answer or edit on a Muster where the persona's latest own answer is going
restarts the pull, as ADR-023, decision 16 does.

The evidence run (`apps/web/scripts/quest{Harness,Pages,Flows,Checks}.ts`, wired into
`reportFlows.ts` and `reportChecks.ts`) plays this:
- Bran seeds two Quests and a Muster with one place, at two distances and three dates.
- A Gallant proposes a Quest with one place. It is shown waiting for a Steward.
- A Steward publishes it and sets the Muster's place for attendees.
- Two Squires join the Quest: the first holds the place and the second waits.
- The device's grid and list order as `GET /quests` does, unfiltered and with
  `#quests?kind=quest&places=yes` after a reload. The full Quest and the Muster drop
  out, and the far Quest comes last.
- Both Squires answer going to the Muster with no connection, and each device shows
  itself holding the place. After sync, one holds it and the other waits on both
  devices. The Steward's device shows "1 of 1 places taken · 1 waiting".
- Only the holder reads the address, and only the holder's calendar file carries
  `LOCATION`.
- The screen was scanned in four appearances with no violations (`*-quests.png`).
- Offline, all four listings read.
- The Keep holds both joins, four publications, two answers and one place.

`isGrantTo` and `topOf` are exported from `chronicleHarness.ts` and reused.

TEST-018's radius is not built: ADR-026 orders by distance and has no radius filter
(Q-036). TASK-020 stays open on Q-036 and behind TASK-015. TEST-018's roster search
by craft runs in the same evidence run (TASK-053).

Verified:
- `packages/store/src/musterStanding.test.ts` (2 tests) fails without the change and
  passes with it.
- `pnpm run test`: 173 files, 966 tests passed.
- Lint and typecheck pass. `pnpm --filter @gallants/web run build` passes.
- `pnpm --filter @gallants/web run evidence` exits 0, run at load average 13.

## PROG-087 (2026-12-12) Q-036 answered (no radius); ADR-028 proposed for TASK-021

The owner answered Q-036: no radius (FACT-058). REQ-104 and TEST-018 now say nearest
first, which is what ADR-026, decision 9 built and PROG-086's evidence run showed, so
TASK-020's TEST-018 criterion is checked. TASK-020 has every criterion met and stays
open behind TASK-015.

At the owner's word (FACT-059), Opus 5.5 wrote ADR-028 (moderation, the audit log and
the consoles), status proposed. It adds flags, Warden removal, sanctions and appeals
as Circle events, serves Stewards the audit log as headers without payloads plus the
Keep's first-delivery records, adds `GET /keep/status` for Seneschals and a use count
on invites, and lists what r1 leaves out. Five points wait on the owner.

Verified: no code changed. `python3 tools/gmem.py closeout` validates strictly.

## PROG-088 (2026-12-12) ADR-028 accepted; TASK-063: moderation in the protocol

Tasks: TASK-021, TASK-063. Agent: Opus 5.5.

The owner accepted ADR-028 with its five points as proposed (FACT-060). `main` was
pushed. TASK-021 is split into TASK-063 (protocol), TASK-064 (the Keep) and TASK-065
(web). SPEC-012 and SPEC-014 now say what decision 16 keeps out of r1.

ADR-028 is encoded in `packages/protocol/src/moderation/`:
- Schemas and audiences for `flag.raised`, `flag.dismissed`, `content.removed`,
  `sanction.imposed`, `sanction.appealed` and `sanction.reviewed`.
- A sanction index inside the authority: a suspension or expulsion stops the member's
  grants from its lamport on, a lifted one from the review's. A review counts only
  after the member's first appeal and never by the one who imposed it. Order-wide
  sanctions need `manage_order`.
- `reduceEvents` skips a suspended member's events made before the end as
  `suspended`, then erases what a Warden removed, with its edits and updates.
- An expulsion moves the membership to `gone`. A later join waits and an admission is
  skipped as `expelled` until the expulsion is lifted.
- The moderation state: the flag queue, removals, and sanctions with appeal and review.
- `sanctionedAt` and matching's `sanctioned` exclusion; invites with `uses`;
  `shownCount` for overview figures.

`reduce.ts` and `matching.ts` were at their line budget, so `withClosures` moved to
`reducers/calls.ts` and the matching types to `dispatch/matchTypes.ts`. Neither change
alters behavior. Adding the moderation types to the shared TEST-003 generator thinned it
below its minimum for redacted Reports in WebKit. The generator was left as it was, and
order independence is shown by `moderation/order.test.ts`. The choices are in SPEC-014
and Q-037 asks the owner to confirm them.

Verified:
- `pnpm run check` passes: lint, type check, 1014 tests on node, chromium, firefox and
  webkit, 16 todo. Among them are 16 new tests in `moderation/` and
  `circles/invite.test.ts`, including a 60-run shuffle property.
- `apps/keep` `pnpm run test:postgres` passes.
- Vectors regenerated: an empty `moderation` state.

## PROG-089 (2026-12-12) TASK-064: the Keep moderates and keeps the audit log

Tasks: TASK-064. Agent: Opus 5.5.

The Keep now enforces ADR-028:
- Sanctions are authority input. A Circle's checks also read the Order's sanction log,
  so an Order-wide suspension holds there.
- The Keep refuses a suspended member's event while its own clock is before the end,
  so a forward-dated `created_at` gains nothing. It refuses a removal whose target it
  does not hold (`no_target`), and the moderation skip reasons.
- An accepted `content.removed` erases the payload bytes of its target and of the
  edits and updates on the target's entity.
- A pull records the first delivery of each `role:` or `participants` event of a
  Circle to anyone but its author (`keep_deliveries`).
- `GET /audit?scope=&cursor=` serves a holder of `view_audit_log` the Circle's headers
  with payloads withheld, with their delivery records. `GET /keep/status` serves a
  holder of `manage_order` the hosted Circles with recognition, events and bytes,
  open sessions, refused pushes since start, the last backup (null when not recorded)
  and the version. Anyone else gets 403.
- Role reads use the Keep's clock (`scopeReaders` takes `now`), so a suspended Warden
  is not served the queue.

`keep.ts` and `server.ts` were at their line budget, so pulls page through the new
`paging.ts` and the admin routes live in `auditRoutes.ts`. The matrix Keep setup moved
to `testing/matrixKeep.ts`, and the HTTP session helper to `testing/httpSession.ts`,
which `mediaRoutes.test.ts` now uses too. With every cell built, `NOT_BUILT` and its
empty to-do suite are gone. The coverage test still demands every action. The backup
job does not write `last_backup` yet, because only the exp005 stack run could verify
that.

Verified:
- `pnpm run check` passes: lint, type check, 1033 tests. They include 16 new matrix cells
  (handle_flags in `matrix.test.ts`, view_audit_log in `matrixAudit.test.ts` with the
  Seneschal refused), `moderation.test.ts` and `auditRoutes.test.ts`. One earlier run
  failed three timing tests while another project's Playwright run held about 400% CPU.
  Rerun alone they passed, and the full gate passed on the rerun.
- `apps/keep` `pnpm run test:postgres` passes, now with "POSTGRES moderation passed:
  removal erased, suspension by clock, Order-wide, audit, status".

## PROG-090 (2026-12-12) TASK-065: moderation on the web

Tasks: TASK-065, part of TASK-021. Agent: Opus 5.5.

TASK-065 was split to session size: the audit log, export and overview went to TASK-066;
Circle administration, settings, invites, the Keep console and the TEST-021 evidence
went to TASK-067. The Order's queue moved to TASK-067 too.

The web app now does ADR-028's moderation, decisions 1 to 6 and 15:
- The store worker answers a `moderation` call, built by `store/moderationView.ts` from
  the reduced state. The queue lists the open flags of each Circle where the persona
  holds `handle_flags`, grouped by target, oldest first. Each target is labelled by
  `store/moderationTargets.ts` as a post, comment, Quest, Muster or member. The view
  also lists the sanctions the device reads, with appeal and review rights, the
  removals, and the flags this device raised.
- Pending until the Keep accepts it: the view asks the store's outbox (`isPending`).
  The memory store tracks recorded ids the same way.
- `moderation/moderationService.ts` writes flag, dismiss, remove, impose, appeal and
  review. Each carries its form's audience and the grant the table allows. The device
  refuses a removal of a member or a Report, a self-sanction, and a suspension with no
  future end.
- A Moderation tab holds the queue, sanctions, removals and your flags. A Flag button
  sits on posts, comments and Quest cards that are not yours. A suspension is entered
  in days. An appeal no other Steward can review says that it waits.
- `messages.ts` was at its line budget, so the sync call moved to `store/syncCall.ts`.
  `QuestItem` gained the proposal's `event`, which a flag names.

Verified:
- `pnpm run check` passes: lint, type check, 1049 tests. They include
  `moderation.test.ts` (flags across relayed devices, oldest-first order, pending then
  accepted, dismissal, removal erasing the post with the author reading why, refusals)
  and `sanctions.test.ts` (a Warden's suspension, appealed, then lifted by a Steward
  while the Warden may not review; an appeal with no other Steward waits). They also
  include `moderationMatrix.test.ts`: the handle_flags cell for all 8 roles against
  SPEC-013.
- `pnpm exec astryx doctor --built .` in `apps/web` passes 13 checks.
- No browser run of the new screens yet. TEST-021's evidence run is TASK-067.

## PROG-091 (2026-12-12) TASK-066: the audit log and overview on the web

Tasks: TASK-066, part of TASK-021. Agent: Opus 5.5.

ADR-028 decisions 7, 8, 12 and 14 now work on the device:
- `packages/store/src/audit.ts` keeps a Circle's audit headers, delivery records and
  cursor in their own tables, apart from the event log. `syncAudit` pages
  `GET /audit` (new in `HttpTransport.audit`) from where it last stopped. It drops any
  header that does not verify alone. `LocalStore.audit()` gives the log, the sync and
  `readable` (events held with payloads, from `exportLog.ts`).
- The worker answers `audit`, `auditSync` and `export` (`store/auditWorker.ts`).
  `store/auditView.ts` lists, for each Circle where the persona holds
  `view_audit_log`, every header with its author's name from the cards, and who the
  Keep first delivered it to. It lists them newest first.
- `store/overview.ts` counts Reports by latest step, the median time to first
  assessment, Calls closed, and distinct Gallants with a Deed in 30 days. Counts go
  through `shownCount`; a median from fewer than 5 cases is hidden too. The time from
  Call to confirmed Summons, and Calls with a Deed, need Summons payloads a Steward
  cannot read. The screen says so, and Q-038 asks who counts them.
- An Audit log tab has per-Circle sync, export as newline-delimited JSON (events read
  in full, then headers not among them) and the overview. Its log filters by who,
  what, since and item, each event type with its name in the knightly convention.
- Line budgets: the worker's sync moved to `store/syncWorker.ts`. The `StoreClient`
  interface moved to `store/storeApi.ts`, re-exported. The moderation and audit
  services moved to `account/consoleServices.ts`.

Verified:
- `pnpm run check` passes: lint, type check, 1064 tests. They include:
  - `packages/store/src/audit.test.ts`: paging from the cursor, a forged header
    dropped, nothing in the event log, the export without headers.
  - `apps/web/src/audit/audit.test.ts`: a Steward's log with delivery names, a Gallant
    reading none, small counts and a median hidden then shown, the 30-day Deed
    window, the export.
  - `auditMatrix.test.ts`: the view_audit_log cell for all 8 roles against SPEC-013.
  - `auditRoutes.test.ts`: the device's transport syncs a real Keep's log into the
    audit tables, and a non-Steward gets 403.
- The first gate run timed out 10 unrelated tests while another job (ffmpeg at about
  830% CPU, plus a Swift build) held the machine. Those files passed alone, then the
  whole gate passed.
- `pnpm exec astryx doctor --built .` passes. No browser run of the new screens yet;
  TEST-021's evidence run is TASK-067.

## PROG-092 (2026-12-12) TASK-067: Circle administration on the web

Tasks: TASK-067, part of TASK-021. Agent: Opus 5.5.

TASK-067 was split to session size: the Keep console and the TEST-021 evidence run
went to TASK-068.

ADR-028 decisions 9 to 11 and the Order's moderation now work on the device:
- Members list:
  - It searches on the device by card name or persona code (`circles/memberSearch.ts`).
  - Each member's record shows their roles and sanctions, ended ones marked.
    `store/memberRecords.ts` builds it, as `CircleView.records`.
  - `adminActionsFor` offers a Steward Decline for a request. For a member it offers
    Warden and Herald for a Gallant, Steward for a named Gallant, and Remove. Decline
    and Remove are both `membership.removed`, written by `circles/adminService.ts`.
- Settings: `circles/charterSettings.ts` lists the Charter fields of decision 10, with
  the allowed values of the choice fields. It signs only changed fields as one
  `charter.set`, and refuses an empty name, an unknown value, or no change. The form
  is `CircleSettings.tsx`.
- Invites: `circleService.invite(scope, uses)` signs `uses` (1 to 500, left out at 1).
  The invite card moved to `InviteCard.tsx`, with a count of people.
- The Order: the moderation view adds the `order` scope for a persona granted there.
  `handle_flags` works the queue. A new `sanctionGrant` (`manage_order` in the Order,
  `handle_flags` in a Circle) imposes, and `manage_order` reviews. "Awaits a reviewer"
  looks for another Seneschal there. The rights moved to `store/moderationRights.ts`.

Verified:
- `pnpm run check` passes: lint, type check, 1072 tests. They include:
  - `circles/administration.test.ts`: settings reaching a member, no change and an
    unknown value refused, a Gallant refused.
  - In the same file: an invite for 2 admitting two, the third waiting, 501 refused.
  - In the same file: a waiting joiner declined and a member removed, both gone; a
    revoked Warden role kept as ended.
  - `circlePermissions.test.ts`: the Steward's actions.
  - `moderation/orderModeration.test.ts`: an Order Warden queues but imposes nothing,
    a Seneschal imposes and reviews, others get no Order entry.
- `pnpm exec astryx doctor --built .` passes. No browser run of the new screens yet;
  that is TASK-068's TEST-021 evidence run.
- Q-027 showed again: a join by Circle code can sort before a Charter change the joiner
  cannot read, so the decline test reaches "requested" through a used invite.

## PROG-093 (2026-12-12) TASK-068: the Keep console and TEST-021 on the web

Tasks: TASK-068, which finishes TASK-021's criteria. Agent: Opus 5.5.

The Keep console (ADR-028, decisions 13 and 15):
- `HttpTransport.keepStatus()` calls `GET /keep/status`. The store worker answers two
  new calls (`store/keepMessages.ts`, `store/keepConsoleView.ts`):
  - `keepConsole` reads the `manage_order` grant to cite, the recognized Circles, the
    Order's skill list, and how many of the device's events wait for the Keep.
  - `keepStatus` passes the Keep's answer through. The page checks it.
- `keep/keepService.ts` signs `circle.recognized` from a founder's recognition code and
  `skill.set` from `keep/skillEntry.ts`. Both carry visibility `order`. A key must match
  the protocol's skill key rule, now exported as `isSkillKey`.
- The screen is `KeepScreen.tsx`, on a new Keep tab: status, approvals and skills cards.
  Steps queue offline and show as waiting until the Keep accepts them. Only the
  status needs a connection.

TEST-021 in the evidence run (`scripts/adminFlows.ts` and its pages, checked by
`adminChecks.ts`):
- A Steward changes the Charter and makes one invite for two people. Both join, and
  one is removed.
- A second Steward flags a Squire's post and the Steward sanctions its author. The
  author appeals, and the second Steward lifts the sanction.
- A browser persona made Seneschal reads the status, approves a new founding and
  adds a regulated skill.
- The Steward's audit log names each action, and the export holds the changed
  Charter.

A Keep bug found and fixed on the way. Since TASK-064 the Keep refused every
`report.merged` with `no_target`:
- It reduced only the events related to a pushed event, and never followed `into`.
- TASK-064 had made that skip a refusal.
- `ruleTables.ts` now follows `into`.

Verified:
- `pnpm --filter @gallants/web run evidence` exits 0. Admin figures:
  - The Keep holds the new rules. The invited member is "member", the removed one
    "gone", with a removal.
  - The author sees "Lifted".
  - Status lists 4 hosted Circles, the approved one among them after the sync.
  - The approval and the skill entry each showed as waiting before the sync. The Keep
    holds the fellowship recognition and the skill with `regulated: yes`.
  - The log rows include Charter changed, Asked to join, Removed from the Circle,
    Flag raised, Sanction imposed, Sanction appealed and Appeal reviewed.
  - The export has 145 lines with the rules. "fewer than 5" shows 9 times.
  - No WCAG violations on the Keep, audit log or moderation screens in any of the 4
    appearances.
  - The intake merge now reaches the Keep (`isMergedIntoFirst: true`).
- Tests:
  - `keep/keepConsole.test.ts`: only a holder of `manage_order` uses the console; an
    approval reaches the founder and waits until accepted; a skill entry reaches a
    member's craft list; bad entries are refused; the status parser is checked.
  - `qualification.test.ts`: a merge into a missing Report is refused, and one into a
    standing Report is accepted. It failed before the fix.
  - `auditRoutes.test.ts`: `keepStatus()` over HTTP, a non-holder refused with 403.
- `pnpm run check`: lint and type check pass, tests 1076 of 1077 on the second run. No
  run had every test green:
  - The first run's two failures were timing budgets while another project's
    Playwright run held load at 30 to 45. TEST-015 match speed took 1958 ms against
    1000, and the TEST-003 permutation test hit its 60 s timeout. Both passed alone
    afterwards.
  - The second run's one failure: the TEST-003 permutation test on WebKit drew only 13
    cases reaching `revokedGrants` against a floor of 20. The cases are random and
    unseeded. The file passed on its rerun, on node, Chromium and WebKit.
  - This change touches the protocol by one export.
- `pnpm exec astryx doctor --built .` passes 13 of 13.
- Not settled: in 4 of 9 full runs the roster's offline Craft filter timed out, its
  option detached from the page. It failed with the Keep fix reverted too, and passed
  in a run of intake then roster alone. It is not caused by this change; the cause is
  unknown.

## PROG-094 (2026-12-12) ADR-029 proposed: notifications

Tasks: TASK-022. Agent: Opus 5.5, at the owner's word (FACT-062).

ADR-029 proposes how SPEC-016 is built:
- Notifications are a read model on the device. One table in `packages/protocol` maps
  events and three clocked conditions to 14 types and their audiences. The device uses
  it to raise notifications and the Keep to decide whom to wake.
- Push is a wake-up with a type and a random nonce only. The Keep sends it to devices
  registered with `PUT /push`, after an accepted event or from a minute clock.
- Browsers show a fixed text per type.
- Preferences and quiet hours stay on the device.
- One push token per device repeats D0's persona linkage, and the interface says so.
- Email, SMS and native scheduled reminders stay out of r1.

Verified: `python3 tools/gmem.py closeout` passes with ADR-029 and FACT-062. Nothing is
built. Its platform premises are to be checked and recorded as facts with sources in
the implementation task:
- browsers require a visible notification for each web push;
- a service worker cannot open the OPFS store;
- the web push library and the Capacitor push plugin are current.

## PROG-095 (2026-12-12) ADR-029 accepted; TASK-069: notifications in the protocol

Tasks: TASK-022, split into TASK-069 to TASK-072; TASK-069. Agent: Opus 5.5.

The owner approved ADR-029 (FACT-063, read as acceptance with its five points; medium
confidence, stated in the reply). SPEC-016 records that email and SMS and native
scheduled reminders are not built in r1. TASK-022 is split:
- TASK-069: the protocol.
- TASK-070: the Keep's wakes. It needs a web push library approved.
- TASK-071: the web and TEST-024 in the evidence run.
- TASK-072: the shells. It waits for TASK-007 and the owner's accounts.

`packages/protocol/src/notifications/`:
- `table.ts`: the 14 types and their urgency. It maps 22 event types to the types; a
  pin raises one only when pinned and urgent. It also holds the constants: 15 minutes
  before `reply_by`, a Call waiting 30 minutes, Muster leads of 24 hours and 1 hour.
- `audience.ts`: `isAddressedTo` says whom each type is for, from the scope's state.
  Never the author. The Keep can use it to decide whom to wake.
- `derive.ts`: `notificationsFor` keys each notification by type and raising event.
  Baseline events raise nothing, except an open unexpired Summons and an open info
  request.
- `clocked.ts`: Summons expiry, a waiting Call (Marshals only, until a Summons is
  accepted), and Muster reminders per lead (not after it starts or once cancelled).

Verified:
- `notifications.test.ts` (6 tests) shows these cases:
  - a new Report reaches the Warden only, its steps the reporter;
  - a Summons reaches only its Gallant, then its confirmation;
  - keys are unique and stable;
  - on a first pull only the open Summons is raised, and none once expired;
  - urgent pins reach members, plain pins nobody;
  - roles granted and revoked, admission and a sanction reach the member.
- `clocked.test.ts` (3 tests) checks the boundary of each clocked type.
- `pnpm run check` passes: lint, type check, 1104 tests.
- No event changed, so the vectors are unchanged.

## PROG-096 (2026-12-12) TASK-070: the Keep wakes registered devices

Task: TASK-070. Agent: Opus 5.5.

The owner approved the web push dependency (FACT-065). `web-push` 4.0.0 was checked
against its tarball (FACT-064) and pinned exactly in `apps/keep`.

What was built:
- `apps/keep/src/push/`:
  - `devices.ts` parses a registration: device id, platform, endpoint or token, web
    keys, and types.
  - `pushRoutes.ts` serves `PUT` and `DELETE /push` for the session's persona.
    `POST /push`, the event push, moved there for `server.ts`'s size.
  - `wakeDesk.ts` decides whom to wake for accepted events. A registered persona is
    woken when it listed the type, did not author the event, is its audience
    (`isAddressedTo` on the whole scope reduced, `scopeView.ts`), and may read the event
    under the serving rules. That last check is `visible` with `record` false, so it
    notes no delivery. The desk also finds the clocked wakes due at a time, in the
    Circles each persona may pull.
  - `herald.ts` sends at once for each push the Keep accepts, and on a minute clock.
    - One wake per device per 30 s. The wake held to the window's end is the newest
      high-urgency one, else the newest.
    - A clocked notification wakes once while it stays due.
    - A device a platform answers 404 or 410 for loses its registrations, with a log
      line. A failed send is logged.
  - `senders.ts` holds the `Sender` interface and `WebPushSender`. A wake is
    `{t, n}`, with a 128-bit nonce. The web push topic is the type.
  - `vapid-keys.ts` prints a key pair and subject. It runs as
    `pnpm --filter @gallants/keep run vapid <https URL>`.
- `keep_push_devices` exists in SQLite and PostgreSQL.
- Arrivals now carry the accepted events (`arrivals.ts`).
- `/keep/status` gains `push`, the configured platforms.
- `main.ts` turns web push on when all of `KEEP_VAPID_PUBLIC`, `KEEP_VAPID_PRIVATE`
  and `KEEP_VAPID_SUBJECT` are set, and fails to start on a partial set. Compose passes
  them through, empty by default.
- `CapturingSender` keeps each wake's exact body for tests.

Verified:
- `push.test.ts` (5 tests):
  - Registration needs a session. An unknown type or a non-https endpoint gets 400.
  - Register, then delete; the status shows `["web"]`.
  - A Summons wakes only its Gallant, not a reader without access, not its author,
    and not a device that did not list the type. The body's keys are exactly `n` and
    `t`, and `n` is 32 hex digits.
  - A role grant every member reads wakes only the grantee. This test fails with the
    audience check removed; checked by mutation.
  - A gone device is unregistered.
  - The storage scenario passes.
- `herald.test.ts` (2 tests):
  - Under fake timers, the second and third wakes to one device wait the full 30 s,
    and the Summons is the one sent.
  - A waiting Call wakes its Marshal once over two ticks, and not a non-Marshal.
- `pnpm run test:postgres`: every scenario passed, `POSTGRES push passed` included.
- `main.ts` was started with no VAPID settings (listening), a partial set (refused
  with the message) and a full set (listening).
- `pnpm run check` exited 0: lint, type check, 208 files, 1111 tests.

Open:
- The device needs the VAPID public key to subscribe. There is no route for it yet;
  TASK-071 adds one.
- The herald reduces each touched scope whole, per accepted batch and per tick. That
  is fine at r1 sizes; it needs measuring before large Circles.
- A Keep restart wakes clocked notifications that are still due once more.
- No real push service was called. The sender is shown only through its interface and
  the library's documented contract.
