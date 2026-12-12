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

## PROG-097 (2026-12-12) TASK-071: TEST-024 in the evidence run, in part

Task: TASK-071. Agent: an earlier session built it (Opus 5.5 signed its first
part); Fable 5.2 ran the checks and recorded them.

What was added since the first part (commit 00ba2de):
- The evidence run gains a notifications flow (`apps/web/scripts/notice*.ts`). A
  Gallant in a browser is made Warden, a scripted Marshal summons them on the Keep, and
  a stand-in push service hands the Keep's wakes to the real service worker.
- `startLocalKeep` can run with a capturing sender and hands out the wakes sent, the
  registrations and the herald's tick. `KeepServerOptions` moved to `serverOptions.ts`
  for the size of `server.ts`.
- The tab's unread count follows the notifications screen as it reloads.
- The offline start moved from `evidence.ts` to `offlineStart.ts`.

Verified:
- `pnpm run check` run alone exited 0: 211 files, 1121 tests. Two earlier runs that
  overlapped each other failed on timing in unrelated tests (TEST-003, TEST-008,
  TEST-015, the worker pool); neither failed when run alone.
- `pnpm --filter @gallants/web run build`, then `run evidence`, exited 0. 16 scans, no
  violations. In the notifications part:
  - with push off, `role` was listed twice and `report_new`, `summons` and
    `summons_expiring` once each, before and after a reload;
  - the tab showed 5 unread, and none after reading;
  - `role` set off was no longer listed; quiet hours 22:00 to 07:00 were stored;
  - push registered one device id under both personas, without `role` among its types;
  - the Keep sent two wakes, each exactly `t` and a 32-digit `n`, neither naming the
    persona: `summons` on the event and `summons_expiring` on the herald's tick;
  - the service worker showed the fixed text, silent for the type set quiet and not
    silent for the other;
  - the notifications tab passed the scan in four appearances.

Not verified:
- Only 4 of the 14 types are raised in a browser. The other 10 are shown by the
  protocol's tests alone (PROG-095), so TASK-071's second criterion stays unchecked.
- No real push service was called.
- Eight stray `page@*.webm` files from an interrupted run of 13:57 lie untracked in
  the evidence folder. They were left alone and not committed.

## PROG-098 (2026-12-12) TASK-024: threat model and impact assessment written

Task: TASK-024. Agent: Fable 5.2. Started before TASK-012 closed (FACT-066).

- DOC-017 is written, status `proposed`: what the system holds, trust boundaries, six
  adversaries with what is built against each, 13 risks, and an impact assessment.
- Every high risk has an owner and a task: TASK-073 (restricted payloads at rest),
  TASK-074 (the Order key, Q-018), TASK-075 (the web origin and updates), TASK-076
  (backups), TASK-077 (account deletion, retention), TASK-078 (limits on the Keep),
  TASK-079 (logs, push endpoints), TASK-031 (the mobile vault). TASK-080 holds the
  medium risk of unchecked images.
- Q-039 asks the legal points: the controller, the legal basis, what users are told.

How it was checked: a read-only Sonnet agent classified 20 controls as built, partial
or absent with file references. The architect then read the code behind the claims
the high risks rest on: the log line in `server.ts`, the CORS headers, the push
endpoint check, the Caddyfile, the absence of a Content-Security-Policy, the backup
profile. One claim of the agent was wrong (it called ADR-028 proposed) and was not
used. The remaining claims were not each re-read; DOC-017's section 6 asks for a
second review against the code before the beta.

Not done: the owner's review. No mitigation is built by this entry.

## PROG-099 (2026-12-12) TASK-079: failed requests are logged without their query

Task: TASK-079, first criterion. Agent: Fable 5.2.

- `failureLine` in `apps/keep/src/http-util.ts` writes the Keep's line for a failed
  request: method, path and status. The query is never written. A path nobody serves
  is written as `(no route)`. The reason is written only for the Keep's own faults
  (status 500 and above); a refusal's reason can quote the client, who has it in the
  answer.
- Before, the line held the whole address and the reason, so bundle locators, cells,
  image names and malformed cursors reached the log (RISK-06 of DOC-017).

Verified:
- `server.test.ts`: a refused pull with a locator and a cell in its query, and a
  request to an unknown path holding the locator, log exactly `GET /pull -> 401` and
  `GET (no route) -> 404`; the earlier log test now names its two lines.
- `pnpm run check` run alone exited 0: 211 files, 1122 tests.

Open in TASK-079: the list of push services, and release mobile builds that do not
log plugin arguments. The reason of a 500 is still written and could quote data from
a storage error; TASK-023's log audit should read real logs for that.

## PROG-100 (2026-12-12) TASK-078: the Keep limits what one client can ask

Task: TASK-078. Agent: Fable 5.2.

Built in `apps/keep/src`:
- `requestLimits.ts`: a window counter per key, the limits and their defaults, and
  the gate one server holds. Every request counts against its address (6,000 a
  minute), every request with a session against the session (600), each sign-in
  challenge asked against the address (1,200), bundle writes against the address
  (10). A session holds at most 8 subscriptions and the Keep 5,000. The limits per
  address are loose on purpose: a carrier puts many members behind one address.
- `KEEP_REQUESTS_PER_ADDRESS` and `KEEP_SIGN_INS_PER_ADDRESS` set the two limits
  per address; an unreadable value stops the Keep at start.
- `Sessions` keeps at most 10,000 sign-in challenges and drops the oldest for a new one.
- The bundle lookup limit now uses the same counter. `hello` and `pull` moved to
  `syncRoutes.ts` for the size of `server.ts`.
- A request with no forwarded address behind the proxy is counted under its socket
  address. Without this the stack's health probe was refused and the Keep's container
  never became healthy; the backup check on the stack found it (PROG-102).

Verified:
- `requestLimits.test.ts` (7 tests): the window; the host's settings; a full
  challenge table drops its oldest and the newest still signs in; 300 requests from
  a stranger's address are refused past the limit while a member's sync of 40 events
  completes; sign-ins per address refuse and recover with the window; a third
  subscription in a session is refused with 429 and a place comes back on close; an
  in-stack caller is answered.
- `pnpm run check` run alone exited 0: 215 files, 1145 tests.
- The evidence run was started three times after these changes and failed each
  time, at three places: the roster's offline Craft filter (the timeout PROG-093
  records), a quiet wake shown loud, and a wake's notification never shown. The run
  that reached its report listed that one problem only, and its Keep log was empty,
  so no request of the run was refused by a limit. The last passing evidence run is
  PROG-097's, before these changes.

Not done, not verified:
- TASK-078's second criterion (see the task's note).
- The limits are not measured under the REQ-006 load; that is TASK-023's load check.
- Counters are per process and in memory.

## PROG-101 (2026-12-12) TASK-080: the Keep checks what it stores as an image

Task: TASK-080. Agent: Fable 5.2.

- `jpegRefusal` in `packages/protocol/src/chronicle/jpeg.ts` walks the bytes: a JPEG
  from start to end with at least one scan, holding only picture segments (tables,
  frames, scans, restart interval, the JFIF header, an ICC profile, the Adobe
  transform). EXIF, XMP, IPTC, comments and any other segment are refused, and so are
  bytes after the end.
- `MediaShelf.upload` refuses with 400 what that rule refuses.
- The device strips by the same rule (`stripMetadata`, was `stripApp1`). WebKit's
  encoder writes a Photoshop block besides its EXIF block; the old strip left it in,
  and the first run of the new check in WebKit refused the device's own output.

Verified:
- `jpeg.test.ts` (5 tests, in Node.js, Chromium and WebKit): a picture-only file is
  taken; PNG bytes, text and an empty file are not a JPEG; EXIF, IPTC and a comment
  are metadata; trailing bytes, a cut file, a file with no scan and an overlong
  segment are malformed; stuffed bytes and restart markers pass.
- `imageEncode.browser.test.ts` in Chromium and WebKit: what each engine encodes
  from a small and from a large image passes the Keep's rule and still decodes; the
  input with EXIF is refused.
- `media.test.ts`: text and a JPEG with an EXIF segment are refused and not filed.
- In the evidence run that reached its report, a photograph drawn and posted in
  Chromium was filed and served by the Keep (PROG-100 says why that run failed).

Not verified: Firefox's encoder (the browser project for this test runs Chromium
and WebKit) and the web views of the mobile shells.

## PROG-102 (2026-12-12) TASK-076: a daily backup that records its time

Task: TASK-076, first criterion. Agent: Fable 5.2.

- `infra/backup/backup.sh` records the time of a backup written whole in `keep_meta`
  as `last_backup`, where the Keep's status reads it, and removes backups older than
  `BACKUP_KEEP_DAYS` (30).
- `infra/backup/nightly.sh` runs the backup once a day at `BACKUP_AT_UTC` (02:30). A
  failed backup is reported and the next day's is still tried. The stack runs it as
  the service `backup-nightly`; `up.sh` keeps both settings in `.env`.
- `pnpm --filter @gallants/keep run test:backup` (`backup-check.ts`) is the check.

Verified with `test:backup` on the Compose stack on the default Colima machine, from
a checkout of the commit: the stack came up in 7.5 s with the daily time set six
minutes ahead; no backup was recorded before it; at 21:33:00 UTC the service wrote
one backup and recorded 1797111180000; a backup on demand moved the time to
1797111207000; `GET /keep/status`, read by a Seneschal over the proxy, gave that
same `lastBackup`. The first run of the check failed, and found that the Keep's
health probe was refused by the new limit per address (PROG-100).

Not verified:
- EXP-005, the restore on a second host, was run once and failed before it reached
  the backup: its second Colima machine still held volumes and a proxy container of
  2026-12-06 with other secrets, so the Keep there could not sign in to its database.
  `colima delete` keeps a machine's data. The drill's cleanup then failed too and hid
  the first error. The stale data was left in place, the machine stopped, the Docker
  context put back to `colima`. So restore with the daily service running is unshown.
- Removal of old backups: no backup was old enough.
- The console's screen was not opened; TASK-068 showed it renders the status.
- The off-site copy and the restore from it need the owner's second provider.
