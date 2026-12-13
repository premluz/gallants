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

## PROG-103 (2026-12-12) EXP-005 passes again; a lost preference fixed; TASK-078 built

Tasks: TASK-076, TASK-078, TASK-071. Agent: Fable 5.2.

- The second Colima machine's old data was deleted at the owner's word (FACT-067's
  message). EXP-005 then failed at its first write: it recorded the founding on a
  device, whose outbox does not send the Order's events before the Circle's, and the
  Keep refused the Circle as unrecognized. That has been so since ADR-020. The drill
  now pushes the founding to the Keep in order, counts the founding from the
  fixtures, reports a failed cleanup step without hiding the drill's own error, and
  deletes its machine with its data.
- `pnpm --filter @gallants/keep run exp005` then exited 0, on the commit holding the
  limits and the daily backup service: clean host up in 67.7 s, backup 0.5 s, restore
  on the second host 8.1 s, refill 5.8 s; 1,308 events expected, 1,308 verified on
  the restored Keep, both devices hold 1,308 and answer from the second host; the
  restored stack runs `backup-nightly`.
- Notification preferences: `changePrefs` applies a change to the record as stored,
  one change at a time, and the cards send changes, not whole records. Before, two
  quick changes from one drawn screen could lose the first. `notices.test.ts` shows
  two changes made without waiting both hold.
- TASK-078 has every criterion met and stays open behind TASK-024: its criterion on
  refused Reports was dropped (FACT-067, low confidence).

Verified: `pnpm run check` run alone exited 0: 215 files, 1146 tests.

Not verified: the evidence run. It was run once more after the preference fix and
stopped at "a notification for summons never happened", the worker's second wake;
it has not passed since PROG-097. The cause is not known. Its regenerated images were
discarded each time.

## PROG-104 (2026-12-12) The evidence run passes again; a dropped notification is redelivered

Tasks: TASK-071. Agent: Fable 5.2.

- The run stopped at "a notification for summons never happened" in two runs of three.
  Traced in the worker: the wake arrived, `showNotification` resolved, no click and no
  close followed, and the registration then listed no notification. Headless Chromium
  drops a notification it has accepted, more often when the machine is busy. The
  product's worker is unchanged.
- The harness (`apps/web/scripts/noticeWorker.ts`) now delivers a wake again when no
  notification is listed within 5 s, up to 4 deliveries, fails loudly after that, and
  reports the count as `deliveries` in the run's output, so a redelivery is never
  silent.
- `pnpm --filter @gallants/web run evidence:notices` (new, `scripts/noticeOnly.ts`)
  runs TEST-024 alone in about 45 s. It passed 6 times of 6 with ten processes
  loading the processors.
- Verified: the full evidence run exited 0 twice in a row, each with deliveries 1 and
  2 for its two wakes; `pnpm run check` alone, 215 files and 1,146 tests passed.
- Not verified: why the roster's offline Craft filter failed in earlier full runs
  (PROG-093); it did not fail in these two.

## PROG-105 (2026-12-12) TEST-024 raises 13 of the 14 types in a browser; admissions are not listed

Tasks: TASK-071. Agent: Fable 5.2.

- The notifications part of the evidence run now raises every type for one Gallant.
  Scripted members sign what others sign (a Summons confirmed and one withdrawn, a
  Call opened 31 minutes ago, a question on the Gallant's Report, a Muster two hours
  off and its edit, urgent news, a warning). The Gallant signs their own part in the
  browser: accepts a Summons, writes a Report, answers a Muster, asks to join a
  Fellowship. Files: `apps/web/scripts/noticeRaise.ts`, `noticeActs.ts`,
  `noticeCircle.ts`, `noticeFellowship.ts`.
- Listed with push off, and again after a reload: 13 types, each the expected number
  of times (role 4, report_new 2, summons 3, the other ten once).
- Not listed: `membership`. The Keep accepted the admission; the device then listed
  later news from the same Fellowship (a one-off experiment, not kept in the run),
  so the Circle was pulled and shown. The admission came in the first pull the Keep
  allowed, which is the baseline. Recorded as Q-040; the run reports
  `membershipOnAdmission: 0` and does not check it.
- With three clocked types due at once the Keep sends one wake a device a window; the
  run now expects the waiting Call's, as the herald picks it. Preferences are kept per
  Circle, so the run sets them in both Circles before it checks that a type off
  everywhere wakes no device.
- Verified: `pnpm --filter @gallants/web run evidence:notices` exited 0 four times in
  a row; the full evidence run exited 0 once with the counts above; `pnpm run check`
  alone, 215 files and 1,146 tests passed.

## PROG-106 (2026-12-13) Stray recordings removed; FACT-067 confirmed

Tasks: TASK-078. Agent: Fable 5.2.

- Eight `page@*.webm` files in `docs/evidence/exp-001/`, tracked since TASK-035's
  commit and written by no step of the evidence run, were removed at the owner's word.
  Nothing in the scripts or documents names them (checked with grep).
- The owner confirmed FACT-067: its confidence is now high.

## PROG-107 (2026-12-13) TASK-079: a push endpoint must be on a listed push service

Tasks: TASK-079. Agent: Fable 5.2.

- `PUT /push` refuses a web push endpoint whose host is not listed, with a 400
  (`apps/keep/src/push/pushHosts.ts`). The default list is the four vendors' hosts
  (FACT-068); `KEEP_PUSH_HOSTS` replaces it and a malformed entry stops the Keep at
  start. The Compose stack passes the setting through.
- Verified: `pushHosts.test.ts` passes the four vendors' endpoints and refuses a
  metadata address, localhost, an inside name, a look-alike host and a bare suffix;
  `push.test.ts` gets a 400 over HTTP for `https://169.254.169.254/latest`.
  `pnpm run check` alone: 216 files, 1,149 tests passed. The notifications evidence
  (`evidence:notices`) exited 0 against the local Keep, which lists its test host.
- Not verified: a real browser's subscription against the default list. Registrations
  filed before the list are not checked again when a wake is sent; there are none on
  any real Keep.
- Third criterion, not met: Capacitor itself logs nothing in a release build, but the
  SQLite plugin logs without asking the build (FACT-069). Closing it needs a release
  build with those calls stripped and its log read on a device; neither `adb` nor an
  emulator is on this machine.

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
