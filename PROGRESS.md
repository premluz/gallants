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

## PROG-108 (2026-12-13) The owner's answers; an awaited admission is listed; four ADRs proposed

Tasks: TASK-071, TASK-024, TASK-072 to TASK-077. Agent: Fable 5.2.

- The owner answered the open points (FACT-070). Q-040 and Q-039 are answered; DOC-017
  is accepted; the push plugin is approved (FACT-071 names its version for Capacitor 8).
- ADR-030, accepted by the answer to Q-040: a device that asked to join lists the
  admission it waited for. Built in `packages/store/src/notices.ts` and `pull.ts`: when
  a pull begins and the device holds its persona's own request to join, that persona's
  admission is kept out of the baseline. A first try in the shared derivation listed
  an old admission on every first pull and was undone.
- TEST-024 in the evidence run now expects all 14 types. Verified: `notices.test.ts`
  (a device that asked lists its admission, a second device does not);
  `evidence:notices` exited 0 twice; the full evidence run exited 0 with `membership`
  listed once, before and after a reload; `pnpm run check` alone, 216 files and 1,150
  tests passed. TASK-071 is done.
- Proposed, not decisions: ADR-031 (restricted payloads sealed at rest), ADR-032 (the
  Order's key per build), ADR-033 (one origin, strict headers, updates by consent;
  answers Q-016 if accepted), ADR-034 (account deletion, retention by rule). Each
  lists its open points for the owner. The facts under them were read from the code
  by an agent and not rerun.
- Seen and not changed: a Keep that answers a push with no outcome for a pending
  event makes the device's sync repeat without end (a test's stand-in did; the real
  Keep answers every event).
- TASK-076 did not move: no second provider had been recommended, so the owner's
  answer chose none.

## PROG-109 (2026-12-13) ADR-031 to ADR-034 accepted; TASK-074: the Order's key is a build setting

Tasks: TASK-074, TASK-073, TASK-075, TASK-076, TASK-077. Agent: Fable 5.2.

- The owner accepted ADR-031 to ADR-034 with their open points as proposed, and the
  backup recommendation (FACT-072).
- TASK-074, by ADR-032. The web app reads its Order's founding key from
  `VITE_ORDER_ROOT_KEY` (`apps/web/src/orderKey.ts`); no key is compiled in. `pnpm
  --filter @gallants/web run build` and `dev` name the development Order by mode
  (`.env.devorder`); `build:release` is the production build followed by a scan of
  the built files. The Keep answers `GET /order` with its founding key, and the app's
  transports ask it before the first sign-in. The evidence scripts take the
  development key from `scripts/devOrder.ts`.
- Verified by command, in `apps/web`: `vite build` with no setting exited 1 ("set
  VITE_ORDER_ROOT_KEY"); with the development key exited 1 ("a published test key");
  `build:release` with an invented key exited 0 ("no test key in the built app");
  `scripts/releaseCheck.ts` on the development build exited 1 and named two files.
- Verified by test: `server.test.ts`, a device built for another Order is refused
  before any sign-in, twice; `releaseScan.test.ts`. The full evidence run exited 0
  through the check; `pnpm run check` alone, 217 files and 1,153 tests passed.
- Not verified: the mobile shells, which are built from the same setting but were not
  built here. No real Order key exists yet; the owner generates it (ADR-032,
  decision 5).

## PROG-110 (2026-12-13) TASK-073: restricted payloads are sealed at rest; ADR-035 proposed

Tasks: TASK-073. Agent: Fable 5.2.

- Built by ADR-031 in `apps/keep/src/sealing/`: a storage layer that seals on write
  and opens on read, AES-256-GCM from `node:crypto`, the event id as associated data,
  keys from the file `KEEP_PAYLOAD_KEY_FILE` names. A Keep with no key file says so in
  its log and files plain text; one that finds a row sealed under a key it does not
  hold does not start. `pnpm --filter @gallants/keep run reseal` moves every row to
  the first key of the file.
- The stack: `env.sh` makes `infra/keep/payload.key` once (mode 600, never
  committed), Compose mounts it as a secret, and `restore.sh` takes it from outside
  as `PAYLOAD_KEY`. DOC-018 is the host's runbook: the disk, the key's copy,
  replacing the key, restoring.
- Found while building: ADR-031's context is wrong. The Keep's SQL reads the
  reporter's key in a passed-on Report and the Gallant's key in a Summons, both inside
  restricted payloads. The build keeps those two keys in plain text beside the sealed
  payload, and ADR-035 proposes that. It is not a decision until the owner accepts
  it; TASK-073 stays open until then.
- Verified by test: `seal.test.ts`, `sealedStorage.test.ts` and
  `sealedScenarios.test.ts`, 11 tests. The Keep's intake, transfer and dispatch
  scenarios pass over sealed SQLite storage, and every restricted row then holds no
  payload key in plain text but its routing key; a sealed payload does not open on
  another event or under another key; an erasure removes the sealed text; `pnpm run
  check` alone, 220 files and 1,164 tests passed.
- Verified on the stack, at commit 43dd884: `pnpm --filter @gallants/keep run
  exp005` exited 0. A `pg_dump` of host A and of the restored host B held the
  restricted Report's id and not its words; B was restored with the key supplied from
  outside; the key was then replaced on B ("re-sealed 1 payloads") and all 1,309
  events still verified. `restore.sh` with no `PAYLOAD_KEY`, and with one that names
  no file, exited 1 before touching anything.
- Measured (FACT-073): opening 2,400 sealed Reports takes about 18 ms in process.
- Not verified: the drill seals one Report, since its other 1,300 are written with
  `circle` visibility. The disk encryption of decision 8 is a host's step in DOC-018,
  and the Keep's status does not yet show what the host stated. A real Linux host
  where the stack runs as another user than the container's was not tried; `env.sh`
  hands the key file to the container's user only when run as root.

## PROG-111 (2026-12-13) TASK-075: one origin, a strict policy, updates that wait; ADR-036 proposed

Tasks: TASK-075, TASK-077. Agent: Fable 5.2.

- Built by ADR-033. `infra/keep/headers.caddy` is the one table of headers. The
  stack's proxy imports it, serves the built web app at the site's root and the Keep
  under `/keep` (`proxy.Dockerfile` builds the app for the Keep's own Order), and the
  evidence run's preview server reads the same file (`@gallants/keep/site-headers`).
- The policy refused three style sheets the component library writes at run time
  (FACT-074). A build now compiles the two themes ahead of time
  (`build/builtThemes.ts`) and serves the library's layer rules as a file
  (`build/layerRules.ts`); the policy stays `style-src 'self'`.
- Updates wait: the service worker is built with `prompt`, and
  `src/platform/appUpdate.ts` with `UpdateNotice.tsx` show "An update is ready" and
  apply it on the member's word. Offline: the new version is already on the device.
- Q-016 now names what holds and what does not; TEST-004 is restated as ADR-033 says.
- Verified in the evidence run, exit 0: every header of the table on `/`, `sw.js` and
  the manifest; no refusal while each tab was opened; every other flow passed under
  the policy. The update flow (`evidence:update` runs it alone): a next version was
  only offered to two open pages, applied on consent with the account still there and
  what waited then sent to the Keep, and applied unasked when the second device's app
  was closed and started again.
- Verified on the stack: `test:backup` at commit 5feeb05 exited 0 with the app (200)
  and the Keep under `/keep` (200) each carrying every header; `exp005` at f0deb8a
  exited 0 with devices on `https://localhost:9443/keep`, 1,309 events verified. A
  first `test:backup` failed because the drills' fetch dropped response headers;
  fixed. A release build of the proxy image with the development key exited 1.
  `pnpm run check` alone: 220 files, 1,164 tests; `site-headers.test.ts` added after.
- Not verified: Firefox and Safari under the policy (the evidence run is Chromium);
  a refusal inside a worker, which the page's listener does not see (the flows would
  fail instead); a real domain and certificate; the mobile shells.
- For the owner to look at: `docs/evidence/exp-001/update-ready.png`, the notice.
- TASK-077 not started. Planning it found Q-041; ADR-036 (proposed) answers it.

## PROG-112 (2026-12-13) TASK-077: account deletion and retention by rule, shown with the backup cycle

Tasks: TASK-077. Agent: Fable 5.2.

- Retention (ADR-034, decisions 7 to 10; ADR-036). The protocol's `dueEntities`
  decides what has fallen due from the log, the Charter's `retention_days` and a
  clock. The Keep erases before it serves a Circle, once a day and when it starts,
  lists what it retired and files late events for it empty (SQLite and PostgreSQL).
  The device store does the same at start and after each sync, and leaves what it has
  not sent yet whole. A Steward sets the period in the Circle's settings.
- Account deletion (decisions 1 to 6). `leavesWithAccount` lists the member's own
  words; the device redacts each in every scope for both personas, leaves each Circle
  and marks itself. It then shows only "Deleting your account", sends to every Circle
  it wrote in, removes its push registration and recovery bundles from the Keep, and
  wipes the store's file and the browser's databases. Offline: it starts and waits.
- Verified, `pnpm run check` alone: 231 files, 1,194 tests, exit 0.
- Verified in the evidence run, exit 0 (`evidence:erasure` runs the flow alone): a
  member with a bundle, push and a second device deleted offline; the device said one
  change was waiting and showed no tabs; online it wiped itself (no database left, no
  account after reload); the Keep held one more valid tombstone, one event fewer with
  the alias, no registration and no bundle; the second device lost the coat of arms.
- Verified on the stack, `test:erasure` at 461954a, exit 0: a redaction and the rule
  emptied a Report, a Call's form, a Summons and a member's words in PostgreSQL, the
  closing kept its outcome; the Keep restored from the next backup held none of them;
  restored from the backup before the erasure it emptied the Call 317 ms after start
  and the member's words when the device synced; a new reader was served no payload.
  `test:postgres` passes the retention scenario.
- Not verified: a retired Call leaves the device's read model entirely, which no
  screen was checked against. Other browsers than Chromium. The Keep's retention
  count is a log line, not a status figure. Paths that serve without a pull (`GET
  /quests`, the audit log) rely on the daily check. The member's second device is not
  wiped and keeps its key (Q-042). The mobile shells.
- Found: `packages/store/src/store.ts` holds a comment whose method moved away
  ("Ends the wait of postponed events" above `keepMedia`); left as found.

## PROG-113 (2026-12-13) TASK-076: backups leave the host and a Keep is restored from the bucket alone

Tasks: TASK-076. Agent: Fable 5.2.

- The backup image gains rclone 1.76.1, built from source as `age` is (FACT-076).
  `keep-offsite` copies each backup to the bucket named by `BACKUP_S3_*`, checks both
  parts arrived, and removes what is older than `BACKUP_KEEP_DAYS` there. A copy that
  fails fails the backup, so its time is not recorded. Without a bucket `up.sh` and
  every backup say so. `restore.sh` fetches a backup the host does not hold. The
  settings are kept in `infra/keep/offsite.env` (not in Git). DOC-018, section 5.
- Verified on the stack, `test:offsite` at 7665620, exit 0, against a stand-in bucket
  (a second Garage outside the stack with its own keys): a backup dated 40 days ago
  was planted; after the stack's backup the bucket held exactly the two new files;
  the host was wiped and its `backups/` deleted; the Keep restored from the bucket in
  8.2 s served 59 of 59 events, each verified, the restricted Report still sealed.
- After the change `exp005` (1,309 of 1,309 events on the restored host) and
  `test:backup` (daily and on demand, time shown in the status) exit 0 with no bucket
  set.
- Not verified: a real provider. No bucket is named and no credentials were given
  (FACT-075). Provider-side settings such as object lock or versioning, which would
  keep a backup past 30 days. A bucket reached over TLS: the stand-in speaks HTTP.
  The nightly service against a bucket; the drill runs the backup on demand.

## PROG-114 (2026-12-13) TASK-031: the root secret in Keychain and Keystore in the mobile shells

Tasks: TASK-031. Agent: Opus 5.5.

- `apps/web/src/platform/nativeVault.ts` keeps the root secret, and the recovery
  bundle's record, in the system's secure storage through the plugin already in the
  shell (FACT-018), with the browser vault's rules: one secret, never overwritten,
  checked when read. `deviceVault.ts` chooses it inside a shell and the browser vault
  on the web; the shell's code is loaded only in a shell. Account deletion now also
  removes what the app keeps in secure storage, which would otherwise outlive it.
- Verified: `nativeVault.test.ts` (3 tests); `pnpm run check` alone, 232 files,
  1,197 tests, exit 0 (two earlier runs timed out on TEST-003 while other apps held
  the machine at a load of 20 to 48; it passes alone in 23 s); the evidence run, exit 0.
- Verified on simulators with the self-check, which goes through the app's own
  chooser: `docs/evidence/exp-002/task031-ios-vault.log` (iPhone SE 3rd generation,
  iOS 17.5): sealed on the first launch, the same fingerprint on three more launches,
  the last two through the chooser. `task031-android-vault.log` (Android 14 emulator,
  WebView 113): sealed, then the same fingerprint after the process was stopped,
  twice. Fingerprints only; the logs keep the self-check's own lines.
- Not verified: real devices; a reinstall on Android, where the Keystore's entry goes
  with the app; the app's registration screens in a shell. Debug builds still log
  plugin arguments, the secret included (PROG-008): a release build must keep
  Capacitor's logging off, which nothing checks yet.

## PROG-115 (2026-12-13) TASK-081: the founding key grants and revokes roles in the Order from a command line

Tasks: TASK-081. Agent: Fable 5.2.

- `apps/keep/src/founding/`: `order new-key` writes a founding key to an owner-only
  file and prints its public half; `order grant` and `order revoke` sign a role event
  in the Order's scope to a file, with no network; `order send` carries a file to a
  Keep with a key made for the occasion, after asking the Keep which Order it serves;
  `order clock` reads the clock value a revocation should use. The steps are DOC-019.
  Before this only test scripts signed such grants, with the published test keys.
- Verified: `founding.test.ts` (5 tests) against a Keep over HTTP: a stranger is
  refused `GET /keep/status` (403), reads it after the grant's file is sent, and is
  refused again after the revocation; a second send answers `duplicate`; a grant
  signed by another key is stopped by the sender and rejected by the Keep; a key file
  others can read, a second `new-key` on the same path, a revocation clocked at its
  grant, and an altered file are refused. `pnpm run check`: 233 files, 1,202 tests,
  exit 0. By hand: `order new-key` made a `-rw-------` file and printed only the
  public half; `order grant` wrote a file; a missing command prints the usage.
- Not verified: the real key, a production Keep, and a browser showing the Keep tab
  to a member granted this way (the evidence run's own grant has the same shape).

## PROG-116 (2026-12-13) TASK-082 built; the owner waives the gate (FACT-078)

Tasks: TASK-082, TASK-012, TASK-024, TASK-073, TASK-074, TASK-075, TASK-078, TASK-081. Agent: Fable 5.2.

- The Keep tab shows someone who holds no `manage_order` their named persona's code,
  read from the device (`keepService.personaCode`, `KeepScreen.tsx`); DOC-019 names it.
- The owner waived the gates (FACT-078): TASK-012 is cancelled, and TASK-024, TASK-073,
  TASK-074, TASK-075, TASK-078 and TASK-081, whose criteria were all met, are done.
  Tasks behind a criterion that needs a device, a server or the owner's key stay open.
- Verified: `keepConsole.test.ts` (4 tests) reads the code a member would hand over.
  `pnpm run check`: lint and type check clean; 231 of 233 files and 1,200 of 1,202
  tests passed, the two failures being TEST-003 in Node.js and WebKit, timed out at a
  load average of 20 to 30; `reduce.test.ts` then passed alone, 9 tests in 3 files.
  Two earlier runs at a load above 100 failed 12 and 23 tests by timeouts.
- Not verified: the Keep tab's new state in a browser; the evidence run was not rerun,
  so TASK-082's criterion stays unchecked.

## PROG-117 (2026-12-13) TASK-083: a Warden passes a Report on from the intake console

Tasks: TASK-083. Agent: Fable 5.2.

- `intakeService.passOn` takes the receiving Chapter's Circle code and writes
  `report.transferred` and the copy in that Chapter's scope, signed by the same
  persona, with the form as assessed (no marks, no note), `origin` and `reporter`. A
  code that is not another Chapter the Order recognizes is refused first: the store
  answers a new `chapters` call from the Order's recognitions. The console has the
  step under "Decide". `ReportView` now carries `reporter`, so a copy passed on again
  still names the first reporter.
- Sync: `pushScopesOf` adds the scopes where a `report.submitted` by the session's own
  persona still waits (`LocalStore.scopesAwaiting`). Before, the copy would never have
  left the device: a session pushed only to scopes its persona had joined.
- Verified: `intakePassOn.test.ts` (2 tests: the transfer and the copy, the three
  refusals leaving nothing written), `pushScopes.test.ts` (1 test on a real store:
  pushed to the receiving Chapter by its author only, and no longer once accepted),
  `intakeService.test.ts` unchanged in what it asserts (5 tests). Lint and type check
  clean. `pnpm run test`: 229 of 235 files passed; five timed out at a load average of
  60 to 86 (`matrix`, `server`, `sync`, `recoveryBundle`, `reduce`) and passed alone,
  161 tests.
- Not verified: the step in a browser, and the copy's admission by a Keep after a
  device's own sync (the Keep's side is TASK-047's test; the evidence run still plays
  the transfer by script).

## PROG-118 (2026-12-13) TASK-084: a member adds to or withdraws their own Report

Tasks: TASK-084. Agent: Fable 5.2.

- `memberReports.addInformation` and `withdraw` sign `report.info_added` and
  `report.withdrawn` as the persona that joined the Chapter, for a Report that persona
  created or is named the reporter of, and keep them on the device first. On the
  Chapter's page a member's Report now opens (`MemberReport.tsx`): its state, its log
  with a Warden's question, and both steps while no Warden has decided. The log and the
  form are the status page's own, now exported.
- Verified: `memberReports.test.ts` (4 tests; the new one: a Warden's question shows,
  an answer moves `needs_info` to `in_review`, a withdrawal ends it, both events
  verify, nothing is synced, and a Report that is not the member's is refused with
  nothing written). Lint and type check clean. `pnpm run test`: 228 of 235 files and
  1,195 of 1,200 tests passed; five files timed out at a load average of 85 to 280
  (`storage-probe` in Firefox, `requestLimits`, `server`, `sync`, `reduce`) and passed
  alone, 31 tests in 8 runs.
- Not verified: the page in a browser; the evidence run was not rerun.

## PROG-119 (2026-12-13) TASK-085: a Warden of the Order works the Order's queue

Tasks: TASK-085. Agent: Fable 5.2.

- A Report for a place no Chapter covers is sent to the Order's scope, and no screen
  read it. The store answers a new `orderQueue` call: the Order's Reports and the grant
  of the persona that holds `qualify_reports` there. `intakeDesk.ts` finds who signs a
  step, a Chapter's Warden by the Circle they joined and the Order's by that grant, so
  the one intake service now works in both; the console shows the Order's queue from
  the Circles tab (`OrderQueue.tsx`) without the step that opens a Call. DOC-019 says
  a pilot with one Chapter needs one Warden of the Order.
- Verified: `orderQueue.test.ts` (2 tests: someone without the grant reads nothing and
  writes nothing; a Warden of the Order asks, rejects and passes a Report on to a
  Chapter, every step citing the grant in the Order, the copy naming the Visitor as
  reporter). Lint and type check clean; the web tests of intake, Reports, Circles, the
  Keep console and the store: 14 files, 166 tests. `pnpm run test`: 222 of 236 files
  passed; ten failed at a load average of 50 to 100, nine of them passed one at a time
  (179 tests).
- Not verified, so not committed: `matchSpeed.browser.test.ts` (TEST-015, 2,000 members
  matched inside a second in a browser) took 1.2 to 1.8 s and then timed out in three
  runs at a load average of 80 to 100. This change does not touch matching, and the
  test passed in the two full runs before it today. Also not verified: the queue in a
  browser, and the Keep serving the Order's Reports to its Warden's device.

## PROG-120 (2026-12-13) TASK-086: a Summons for every unfilled place in one step

Tasks: TASK-086. Agent: Fable 5.2.

- `unfilledPlaces` in `dispatchRules.ts` counts the places of a Call nobody is summoned
  for: a Summons sent, accepted, confirmed or done holds one; declined, withdrawn or
  past its reply time does not. On a Call with two or more free, the candidates list
  offers "Summon the first n" (`SummonFirst.tsx`), which sends one Summons after the
  other in a single step.
- Verified: `unfilledPlaces.test.ts` (1 test on the dispatch scenario: one and three
  places before any Summons, none and two with one waiting and one declined, one and
  three past the reply time); the dispatch tests, 3 files, 4 tests. Lint and type
  check clean.
- Not verified, so not committed with TASK-085: `pnpm run test` on a quiet machine
  (load average 115 to 150 at the time), and the button in a browser.

## PROG-121 (2026-12-13) TASK-087: a Marshal's filter by distance; TASK-085 and TASK-086 committed

Tasks: TASK-087, TASK-085, TASK-086. Agent: Fable 5.2.

- TASK-085 and TASK-086 were committed at the owner's word (FACT-079) before a full
  run was green; what failed is in PROG-119.
- `withinBand.ts` keeps the candidates no further than a chosen distance band, in
  ranked order; `DistanceFilter.tsx` offers the same area, the same and neighbouring
  areas, or any distance, and says how many candidates it leaves out. "Summon the
  first n" takes from the filtered list.
- Verified: `withinBand.test.ts` (2 tests, on the dispatch scenario's own ranking with
  its first three candidates put in three bands); the dispatch tests, 4 files, 6
  tests. Lint and type check clean.
- Not verified: the filter in a browser. The mark on a Summons not yet sent to the
  Keep, the last item of TASK-054's note, is not built: the Summons' state does not
  carry the id of the event that sent it, so the mark needs a store query by entity.

## PROG-122 (2026-12-13) TASK-088: a Summons not yet sent to the Keep is marked

Tasks: TASK-088. Agent: Fable 5.2.

- `LocalStore.entitiesAwaiting(scope)` names the entities with an event still in the
  outbox. The store worker hands them to `circleView`, which sets `isWaiting` on each
  Summons; the dispatch console adds "not yet sent to the Keep; it goes when this
  device next syncs" to its line. The mark covers every event of the Summons this
  device recorded, a withdrawal or confirmation as well as the sending.
- Verified: `store.test.ts` (an entity waits until a sync has its event accepted, and
  another scope is not named); `summonsWaiting.test.ts` (marked when sent, cleared when
  the Keep has it, and another device's answer does not clear it). All node tests of
  `apps/web`: 46 files, 298 tests. Lint and type check clean.
- A full run before this change: 11 tests in 9 files timed out with the machine's load
  average above 50 (TEST-003, TEST-008, TEST-015, the recovery bundle, two Firefox
  store tests, the Keep's matrix); each is a timeout, none an assertion.
- Not verified: the mark in a browser, and the worker's path end to end (the store
  query and the view are each tested; the worker line joining them is type-checked
  only). `pnpm run check` is still owed on a quiet machine.
