---
id: ARC-PROGRESS-2026-12
type: archive
status: archived
owner: gmem
date: 2026-12-05
summary: Archived progress for 2026-12. Not loaded by default; search with --include-archive.
tags: [area/memory]
related: []
---

# Archived progress, 2026-12

Moved here by `tools/gmem.py archive`. IDs stay valid. Do not edit.

## PROG-001 (2026-12-05) Memory structure and tooling created

Task: TASK-001. Agent: Fable 5.2 (architect).

Done: created the instruction, state, handoff, task, progress, constitution, glossary,
rules, tags, facts, questions and MCP proposal files, and the memory tool with validate,
index, search, task, next-id, archive and closeout commands.

Verified: `python3 -m unittest discover -s tools/tests` ran 8 tests, all passed.
`python3 tools/gmem.py closeout` reported 0 errors and 0 warnings on this repository.
`python3 tools/gmem.py task TASK-008` printed the task with its dependencies and the
requirements and decisions to read, with file and line references.

Not verified: behavior on Windows; behavior inside a Git repository with continuous
checks (TASK-004). No MCP server exists; DOC-012 is a proposal only.

## PROG-002 (2026-12-05) Specification, decisions and first plan written

Task: TASK-002. Agent: Fable 5.2 (architect).

Done: 17 specifications (SPEC-001 to SPEC-017) with 143 requirements and 29 verification
scenarios; 14 decision records (ADR-001 to ADR-014); PLAN-001 with six experiments; 24
tasks; 11 open questions; 10 facts.

Verified: Astryx license, React and StyleX requirements, beta status and absence of
stated React Native support were read from its site and repository README on 2026-12-05
and recorded as FACT-001 to FACT-004. Strict validation passes: every referenced ID
resolves, every link resolves, tags are controlled, task dependencies are acyclic.

Not verified: nothing in the specification is built or tested. Every ADR except ADR-001
and ADR-012 is a proposal. The comparison of existing networks in ADR-010 is the
architect's understanding and is marked as unverified there. Two Astryx facts rest on a
secondary source (FACT-006, FACT-007).

## PROG-003 (2026-12-05) Local Git repository and pre-commit check created

Task: TASK-004. Agent: Fable 5.2 (architect).

Done: on the owner's instruction, initialised a Git repository in the project folder on
branch `main`. First commit 5de32d4 holds the 51 files of TASK-001 and TASK-002 unchanged.
Added `.gitignore`, and `.githooks/pre-commit`, which runs
`python3 tools/gmem.py validate --strict` and `python3 -m unittest discover -s tools/tests`.
Set `core.hooksPath` to `.githooks` in this clone. FACT-009 superseded by FACT-011.

Verified: the hook run by hand printed "0 error(s), 0 warning(s)" and "Ran 8 tests ... OK",
exit 0. A commit that staged a Markdown file without front matter under `docs/` was
rejected: the hook printed 2 errors (front-matter, stale-index), `git commit` exited 1 and
the history stayed at one commit. The probe file was then removed.

Not verified: no remote exists, so nothing checks changes on a server (Q-010). The hook
can be skipped with `--no-verify` and is inactive in a clone until `core.hooksPath` is set.
It checks the working tree, not the staged content.

## PROG-004 (2026-12-05) Monorepo scaffolded

Task: TASK-005. Agent: Fable 5.2 (architect).

Done: pnpm workspace with the SPEC-002 layout (`apps/web`, `apps/mobile`, `apps/keep`,
`packages/protocol`, `packages/store`, `packages/ui`, `packages/i18n`, `infra/`). Root
`tsconfig.json` and `biome.json`. One placeholder function in `packages/protocol`, imported
and tested from `apps/web` and `apps/keep`. Toolchain choices proposed as ADR-015; versions
recorded as FACT-012.

Verified: `pnpm run check` ran Biome (14 files, no findings), `tsc --noEmit` (no errors)
and Vitest ("Test Files 2 passed (2)", "Tests 2 passed (2)"), exit 0. With a probe test
holding a type error and a failing assertion, the type check exited 1 (TS2322), the tests
exited 1 (1 failed, 2 passed) and `pnpm run check` exited 1. With a badly formatted probe
file the lint step exited 1. Both probes were removed and the check passed again.

Not verified: the tools' documentation sites were not read (see FACT-012). Nothing runs
in a browser or on a Keep yet; `apps/mobile`, `packages/store`, `packages/ui` and
`packages/i18n` are manifests only and `infra/` is empty. The pre-commit hook does not run
`pnpm run check`.

## PROG-005 (2026-12-05) Protocol core built and tested in Node.js; verification is too slow

Task: TASK-008 (EXP-003), not finished. Agent: Fable 5.2 (architect).

Done: `packages/protocol` now holds canonical encoding, the envelope, signing and
verification with machine-readable reject reasons, persona derivation, payload schemas,
the permission matrix of SPEC-013 as data, redaction, authority derived from role grants,
and reducers for `profile`, `role_grant`, `report` and `summons`. Test vectors published
as `packages/protocol/vectors/v1.json`. Libraries and constructions proposed in ADR-016,
audit references in FACT-013, encoding choices added to SPEC-003, Q-012 opened.

Verified, in Node.js 22.22.2 only: `pnpm run check` exit 0, "Test Files 7 passed (7)",
"Tests 21 passed (21)". TEST-001: 600 generated tamperings of header fields, payload, ID
and signature all rejected, with reasons `id_mismatch`, `bad_signature` and
`payload_hash_mismatch`; malformed inputs rejected as `malformed_event`. TEST-002: every
generated event verifies after its payload is removed, and a redacted Report reduces to
`removed` with its text absent from the log. TEST-003: 300 generated event sets reduced
to the same state in a shuffled order, with duplicates and with already-redacted copies;
the run reached 916 authorized grants, 126 revoked grants, 81 Reports moved past
`submitted`, 146 Summonses and 71 removed Reports, so the pass is not vacuous.

Measured on an Apple M3 Max, one thread, three runs of
`pnpm --filter @gallants/protocol run bench` with 10,000 events: verify 9,294 to 9,392 ms,
reduce 17 to 19 ms, signing 5,901 to 6,159 ms. The platform's own Ed25519 checked the
same 10,000 signatures in 1,011 to 1,194 ms. The budget in EXP-003 is 5,000 ms on a
mid-range phone, so verification fails it even on a desktop; reducing does not.

Not verified: nothing ran in a browser or a web view, and nothing was timed on a phone.
The first generator for TEST-003 passed while exercising almost no rules; the coverage
assertion now in the test is what caught it. Authority and redaction rules are the
experiment's own (see SPEC-003) and have had no second review.

## PROG-006 (2026-12-05) Protocol tests pass in Chromium and WebKit; browser timings

Task: TASK-008 (EXP-003), not finished. Agent: Fable 5.2 (architect).

Done: added a browser test project (`vitest.config.ts`, FACT-014). `pnpm run check` now
runs the `packages/protocol` tests in Node.js, headless Chromium and headless WebKit.

Verified: `pnpm run check` exit 0, "Test Files 17 passed (17)", "Tests 59 passed (59)".
The verbose run shows TEST-001, TEST-002 and TEST-003 passing under each of `node`,
`browser (chromium)` and `browser (webkit)`, with TEST-003 coverage counts of the same
size in each (for example 931 to 963 authorized grants, 77 to 82 Reports moved).

Measured on an Apple M3 Max with a temporary test that ran the 10,000-event benchmark in
all three runtimes at once, three runs: verify 2,601 to 3,835 ms in WebKit, 2,684 to
3,939 ms in Chromium, 9,322 to 9,686 ms in Node.js 22.22.2; reduce 13 to 21 ms
everywhere. The temporary test was removed; the three runtimes competed for the
processor, so these are upper bounds for this machine.

Not verified: desktop WebKit is not the iOS web view, and nothing ran in an Android web
view or on a phone. The 5,000 ms budget is for a mid-range phone, which these numbers
do not settle. The slow Node.js figure matters for the Keep, which verifies every event
it accepts.

## PROG-007 (2026-12-05) Astryx web shell, theme, three screens, PWA and evidence

Task: TASK-006 (EXP-001), not finished. Agent: Opus 5.5.

Done: `apps/web` is a Vite 8 and React 19 app on Astryx 0.7.19 (FACT-016, FACT-017).
A Gallants theme and a high-contrast sibling extend the neutral theme; the reader picks
light, dark or system and toggles high contrast, which starts from the system's contrast
preference. Three screens with invented data: the Chronicle, a Coat of arms and Calls
for Aid. `vite-plugin-pwa` precaches the shell and the theme's local fonts. JSX and DOM
settings live only in `apps/web/tsconfig.json` (ADR-015). `scripts/evidence.ts` produces
the evidence. The Astryx guide is in DOC-015, rendered without running `init` (REQ-140).
FACT-006 and FACT-010 are superseded by FACT-015 and FACT-016.

Verified: `pnpm --filter @gallants/web run build` then `node scripts/evidence.ts`, exit 0.
Its report and files are in `docs/evidence/exp-001/`: 12 full-page screenshots (3
screens by light, dark, high-contrast light and high-contrast dark) at 412 by 915; axe
4.14.1 with WCAG 2.0, 2.1 and 2.2 A and AA tags, 0 violations in all 12 scans; Chromium's
`Page.getInstallabilityErrors` returned none; after the service worker took control the
network was cut, the reload came from the service worker, a fetch of an uncached URL
failed, and the app rendered and switched screens (`offline-start.png`,
`offline-start.webm`). `astryx doctor --built .` in `apps/web`: 14 passed, 0 failed,
including "no raw element Astryx has a component for ... and no custom styling";
`--built dist`: 13 passed. `pnpm run check` exit 0, "Tests 59 passed (59)". `git status`
shows `AGENTS.md` and `CLAUDE.md` unchanged. Bundle: JavaScript 896 KB (285 KB gzip),
CSS 327 KB (52 KB gzip), 18 precached files.

Found on the way: dark mode first failed the contrast scan because `Theme` paints no page
background; wrapping the app in `AppShell` fixed it. The service worker first never
controlled the page: `clientsClaim` is now set.

Not verified: installing the PWA and starting the installed app offline (headless
browsers cannot install); any phone or WebKit run of the shell; text scaling to 200
percent; screen-reader use. The theme choice is not persisted between visits. The
"Answer the Call" buttons do nothing. The bundle has not been split or measured against
REQ-142.

## PROG-008 (2026-12-05) Native shell on iOS and Android simulators; key storage and SQLite

Task: TASK-007 (EXP-002), not finished. Agent: Opus 5.5.

Done: `apps/mobile` is a Capacitor 8.3.7 shell for iOS (Swift Package Manager) and
Android around `../web/dist`, with the secure storage and SQLite plugins (FACT-018). It
holds no screen code. A self-check in `apps/web/src/platform/` is compiled in only when
the bundle is built with `VITE_SHELL_SELFCHECK=1`; it stores a random test value in
secure storage and counts launches in SQLite, logging fingerprints, never the value.
`viewport-fit=cover` was removed from the web page and the iOS shell sets
`contentInset: always`, because the header drew under the status bar on a notched iPhone.

Verified: `xcodebuild` BUILD SUCCEEDED; `./gradlew assembleDebug` built a 13.7 MB APK.
`docs/evidence/exp-002/ios-selfcheck.log` (iPhone SE 3rd generation, iOS 17.5
simulator): after uninstall and reinstall the Keychain value was found with the same
fingerprint, SQLite counted 1 then 2. `android-selfcheck.log` (Android 14 emulator,
system WebView 113): value created, found with the same fingerprint on the next launch,
SQLite 1 then 2; after reinstall a new value and SQLite 1. Android reported the activity
displayed in 1.42 s, 0.91 s and 1.46 s (emulator, not a measurement for REQ-142).
Screenshots for iPhone SE, iPhone 15 Pro and Android. The normal web build contains no
self-check or plugin code (checked by searching `dist`); `pnpm run check` exit 0, 59
tests; the EXP-001 evidence script still exits 0.

Found: in debug builds Capacitor logs every plugin call's arguments, so the stored value
appeared in plain text in Android logcat; release builds must keep plugin logging off.
The Android emulator's WebView 113 lacks the Popover API that Astryx uses and it fell
back from the theme font to Roboto; old system WebViews matter for REQ-142.

Not verified: real devices, background sync, push, scroll frame times, cold start on a
mid-range phone, the 500-item feed. The status bar strip on iOS stays white rather than
the page color.

## PROG-009 (2026-12-05) Background sync tick: runner on iOS and Android, OS wake on Android

Task: TASK-007 (EXP-002), not finished. Agent: Opus 5.5.

Done: added `@capacitor/background-runner` 3.0.0 (FACT-019) with a runner,
`apps/web/public/runners/sync-tick.js`, that counts ticks in the runner's key-value store;
configured as `org.gallants.exp002.sync`, every 15 minutes, started automatically. iOS:
background modes `fetch` and `processing`, the task identifier in `Info.plist`, and the
two registration calls in `AppDelegate.swift`. The self-check also dispatches the runner
once in the foreground.

Verified: `docs/evidence/exp-002/ios-background-runner.log` (iPhone SE 3rd generation,
iOS 17.5 simulator): the runner ran in its headless context and its count persisted, n=1
then n=2 over two launches. `android-background-runner.log` (Android 14 emulator):
foreground dispatch n=1; with the app on the Home screen, WorkManager started the runner
by itself 18 minutes later and logged `tick n=2 source=os`, "Worker result SUCCESS".
`pnpm run check` exit 0, 59 tests; Xcode and Gradle builds succeeded.

Not verified: an OS-triggered tick on iOS. The simulator refused to schedule the task
(BGTaskSchedulerErrorDomain code 1), so it needs a device. Nothing synchronizes yet: the
tick is a counter; real work belongs to TASK-009. Push wake-up is not started.

## PROG-010 (2026-12-05) Owner answered every open question

Task: TASK-003. Agent: Opus 5.5, with the owner.

Done: the owner answered Q-001 to Q-013, choosing among options that each stated the
default; every default was confirmed. The answers are recorded in FACT-020; each question
is marked answered with that resolution. The constitution (DOC-006) and the glossary
(DOC-007) are accepted. The proposed ADRs are endorsed as the working direction and stay
proposed until the TASK-012 gate.

Verified: `python3 tools/gmem.py closeout` reported 0 errors after the changes.

## PROG-011 (2026-12-05) CI workflow written ahead of the remote

Task: TASK-004 follow-up (Q-010). Agent: Opus 5.5, at the owner's request.

Done: committed the answers from PROG-010 and wrote `.github/workflows/check.yml`. It runs
the pre-commit gates (`gmem.py validate --strict`, the tool tests), installs with
`pnpm install --frozen-lockfile`, installs Chromium and WebKit, then runs
`pnpm run check`. Actions are pinned by commit SHA (FACT-021).

Verified: the YAML parses; `pnpm run check` passes locally (lint, typecheck, 17 files and
59 tests). Not verified: the workflow has not run on GitHub, because no remote exists yet.

## PROG-012 (2026-12-05) TASK-009 first slice: local store, minimal Keep, sync tests

Task: TASK-009 (EXP-004), started early by owner decision FACT-022. Agent: Opus 5.5.

Done: `packages/store` holds the event log, the outbox with backoff, per-Keep cursors
and read models behind one synchronous SQL interface, on SQLite WebAssembly (FACT-023).
`apps/keep` has a storage-agnostic Keep core: verify, de-duplicate, authorize, and pull
by cursor. The protocol core gained `parseEvent`, a shape-only check that `verifyEvent`
now uses, and exports its test fixtures as `@gallants/protocol/testing`.

Verified: `pnpm run check` passes (19 files, 70 tests). In Node.js, against the Keep core
in the same process: TEST-007 (offline writes, restart, single arrival), TEST-008 (five
seeds, 1,450 events, 40% of calls cut before or after the Keep, both kinds counted; no
loss and no duplicates), TEST-009 (a revoked Warden's change rolls back, shows its
reason, can be discarded).

Findings: read models are rebuilt in memory, not stored, because storing them needs a
validated schema for ScopeState (decide at TASK-012). The Keep authorizes by reducing
the event's entity plus the scope's role and redaction events; whole-scope reduction
was quadratic (64 s for the tests).

Not yet met: no HTTP Keep server, no container (no container runtime installed), no
browser run, no 50,000-event test, no storage measurements. The acceptance criteria
stay unchecked.

## PROG-013 (2026-12-05) TASK-009: Keep over HTTP, tested through a cutting proxy

Task: TASK-009 (EXP-004). Agent: Opus 5.5. `@types/node` 26.6.11 declared in
`apps/keep` with the owner's approval; `apps/keep` has its own tsconfig with Node.js
types and is part of `pnpm run typecheck`.

Done: the Keep serves `POST /push` and `GET /pull` over HTTP on Node.js's built-in
SQLite (`pnpm --filter @gallants/keep start`, configured by KEEP_PORT, KEEP_DB and
KEEP_ROOT; it refuses to start without them). The store gained `HttpTransport` with a
request timeout. A TCP proxy cuts a share of data chunks partway in either direction.

Verified: `pnpm run check` passes (20 files, 73 tests). Over real HTTP through the proxy
(30% of chunks cut, cuts counted both ways): 750 events, none lost or duplicated
(TEST-008); the rejection reason reaches the device (TEST-009); bad requests get 400 or
404 and are logged. A manual start answered a pull and a 404 and logged both.

Finding: HTTP clients reuse connections, so cutting once per connection almost never
fired; the proxy cuts per chunk. Open: `hello` (signed challenge, scope list) and
`subscribe` (WebSocket) are not built; no container; no browser run yet.

## PROG-014 (2026-12-05) TASK-009: 50,000 events stored and queried in Chromium

Task: TASK-009 (EXP-004). Agent: Opus 5.5.

Done: a storage probe runs in a dedicated worker on OPFS (`opfs-sahpool`): it signs
events, stores them through `LocalStore.sync` from a paged source, times queries and
the read model, closes, reopens and counts, and reads the storage estimate. A
1,000-event run is part of `pnpm run check` (project `browser-opfs`); the 50,000-event
run is `pnpm run probe:store`. SQL drivers gained `close()`; the WebAssembly module and
the pool are initialized once per worker.

Verified: `pnpm run check` passes (21 files, 74 tests). `pnpm run probe:store` passed
in Chromium; the measurements are FACT-024.

Finding: Playwright's WebKit has no OPFS at all, so OPFS tests run in Chromium only
(reason in `vitest.config.ts`). Still open for the storage criterion: real Safari,
Firefox and mobile browsers, persistence requests and eviction behavior.

## PROG-015 (2026-12-05) TASK-009: storage probe in Firefox

Task: TASK-009 (EXP-004). Agent: Opus 5.5. The owner approved downloading Playwright's
Firefox build (firefox-1572, Firefox 159.0).

Done: OPFS tests and the probe run in Chromium and Firefox; CI installs Firefox too.

Verified: the 1,000-event OPFS test passes in both; `pnpm run probe:store` passed in
both with 50,000 events (FACT-025). Still open: real Safari, mobile browsers, and the
behavior of persistence requests and eviction.

## PROG-016 (2026-12-05) TASK-009: Keep `hello` and sessions

Task: TASK-009 (EXP-004). Agent: Opus 5.5.

Done: `GET /hello` issues a one-time challenge (60 s); `POST /hello` checks the
persona's signature over a domain-separated digest (`signHello`, `verifyHello` in the
protocol core, label `gallants/hello/v1`) and returns a bearer token (1 h) and the
scopes the persona may read. Push and pull need the token; pull refuses other scopes
with 403. `HttpTransport` takes the persona's key pair, says hello on first use and
again after a 401.

Verified: `pnpm run check` passes. Tests: a forged signature and a reused challenge
are refused; scopes follow role grants and authorship, another Circle gets 403; an
expired session fails once and the client recovers with a new hello. TEST-007 to
TEST-009 still pass over HTTP with cuts.

For TASK-012 (experimental choices, not decisions): the proof is not bound to a Keep
identity, so a malicious Keep could relay a challenge from another Keep; Circle
membership is approximated by role grants and authorship; scopes are fixed for a
session, so a revoked role keeps read access until the session ends; sessions live in
memory. `subscribe` is not built: a WebSocket server on Node.js needs a dependency.

## PROG-017 (2026-12-05) TASK-011: cell matching, search and precision scan

Task: TASK-011 (EXP-006), started early by owner decision FACT-022. Agent: Opus 5.5.

Done: geohash cells in the protocol core (encode, bounds, neighbours, distance, cells
within a radius, SPEC-009 bands), checked against the published reference value.
`packages/store/src/geo`: local tables (members hold only a cell), candidate matching
for a Call, offline Quest search, a seeded city generator, a comparison with exact
distances, and a scan of responses for anything finer than a cell. The seeded random
generator moved to `@gallants/protocol/testing`.

Verified: `pnpm run check` passes (32 files, 105 tests); the experiment runs in Node.js,
Chromium and WebKit. Results are FACT-026. The scan of 200 matching responses found no
position field, no finer cell and no fractional number.

Findings for TASK-012 (ADR-013): a quarter of matches lie slightly outside the member's
radius because reach is measured from the cell edge; a Marshal sees them in the
"further" band, so this is visible, not hidden. Bands can invert by up to two cell
diagonals in theory, 1.2 measured. Not done: the PostGIS comparison (Q-014) and a
phone timing.

## PROG-018 (2026-12-05) TASK-011: local matching compared with PostGIS

Task: TASK-011 (EXP-006). Agent: Opus 5.5. The owner chose Colima (Q-014); Colima and
the Docker CLI were installed with Homebrew.

Done: `infra/postgis/Dockerfile` (official postgres image plus PostGIS from the
PostgreSQL apt repository, because the PostGIS image is amd64 only).
`pnpm --filter @gallants/keep run compare:postgis` builds it, starts a throwaway
container with no published port, loads the seeded city, runs PostGIS's matching and
Quest search, compares with the local code and removes the container. It fails if any
disagreement is wider than 100 m.

Verified: the comparison passed (FACT-027): every disagreement lies within 51 m of a
radius boundary or is a swap of Quests within 17 m of each other, from ellipsoid versus
sphere; bands never disagreed. `pnpm run check` passes (105 tests).

## PROG-019 (2026-12-05) TASK-009: sync tests against a containerized Keep

Task: TASK-009 (EXP-004). Agent: Opus 5.5.

Done: `apps/keep/Dockerfile` (official Node.js 22.22.2 slim image pinned by digest,
production install of the Keep and its workspace packages; 563 MB, not yet trimmed) and
a root `.dockerignore`. `pnpm --filter @gallants/keep run test:container` builds the
image and runs TEST-007, TEST-008 and TEST-009 each against a fresh container on a
random loopback port, TEST-008 through the cutting proxy, then removes the containers.
A shared Docker helper replaced the one in the PostGIS comparison.

Verified: all three passed: two offline writes arrived once after a restart; 750
events, none lost or duplicated, over 33 rounds with 9 cuts towards the Keep and 24
towards the device; the revoked Warden's change rejected as unauthorized.
`pnpm run check` passes (106 tests).

Bug found and fixed: scopes were fixed at `hello`, so a new member who wrote to a
Circle could not read it back for the session. The session now holds only the persona,
and every pull checks entitlement again, which also ends the stale-revocation gap noted
in PROG-016. A regression test covers it. TEST-007 here covers what r0 has (writes,
restart, single arrival); its interface parts wait for r1.

## PROG-020 (2026-12-06) TASK-009: storage probe in real Safari

Task: TASK-009 (EXP-004). Agent: Opus 5.5, with the owner's approval to open Safari.

Done: `packages/store/probe.html` runs the storage probe in any browser and shows the
result; `pnpm --filter @gallants/keep run test:safari [events]` serves it with Vite (via
`vitest/node`, no new dependency), opens it in Safari and waits for the page to post
its result. WebDriver was tried first: `safaridriver` sessions timed out three times,
so the script does not use it.

Verified: 1,000 and 50,000 events passed in Safari 26.6.2 (FACT-028). `pnpm run check`
passes. Still open for the storage criterion: mobile browsers, and what persistence
requests and eviction do (nothing requested persistence yet).

## PROG-021 (2026-12-06) TASK-009: `subscribe` over WebSocket

Task: TASK-009 (SPEC-005). Agent: Opus 5.5, with the owner's approval of ws (FACT-029).

Done: the Keep accepts a WebSocket at `/subscribe?token=…&scope=…` and announces
`{scope, cursor}` after each committed push. Session and entitlement are checked at the
upgrade (401, 403) and again before every announcement (close 1008). On the device,
`startLiveSync` pulls on each announcement, one sync at a time, and reports the close.

Verified: `apps/keep/src/subscribe.test.ts`, 3 tests: a push reaches a subscribed device
without polling; a forged session and a forbidden scope are refused at the upgrade;
TEST-008 through the cutting proxy (seed 21, cut rate 0.2): 3 sockets cut, then a pull
recovered all 20 events. `pnpm run check` passes (109 tests). Found on the way: `?.`
skipped a sync whose result fed an optional handler.

## PROG-022 (2026-12-06) TASK-009: persistence requests in real desktop browsers

Task: TASK-009 (EXP-004). Agent: Opus 5.5.

Done: the probe page now asks for persistent storage before it stores events, with a
15 s deadline, and the page runner takes a browser name (`test:safari [events] [app]`).

Verified: runs in Safari, Chrome, Firefox and Brave on the build machine, all with
1,000 of 1,000 events reopened (FACT-030). Safari and Brave deny persistence to a site
that is not installed; Chrome granted it silently; Firefox asked the user, and the
owner accepted. `pnpm run check` passes (109
tests). Still open for the storage criterion: phones, and eviction under pressure.

## PROG-023 (2026-12-06) TASK-010: the Keep runs on PostgreSQL

Task: TASK-010 (EXP-005), started early by owner decision FACT-031. Agent: Opus 5.5.

Done: the Keep's storage sits behind an async `KeepStorage` seam with a SQLite and a
PostgreSQL implementation (`postgres` 4.2.0, FACT-032). The Keep serializes its own
pushes, so a check and its insert never interleave. `KEEP_DATABASE_URL` selects
PostgreSQL. TEST-007 to TEST-009 moved to `testing/sync-scenarios.ts` so they run
against any Keep over HTTP; `test:postgres` runs them on a Keep backed by the PostGIS
image, one fresh database per scenario.

Verified: `test:postgres`: TEST-007, TEST-008 (750 events, 22 cuts, none lost or
doubled) and TEST-009 pass. The first run lost 49 events in paging: ordering by the
text alias of `seq` sorted positions as strings; fixed. `test:container` still passes
on SQLite; `pnpm run check` passes (109 tests). Docker Compose is not installed on the
build machine, so the Compose stack waits on the owner.

## PROG-024 (2026-12-06) TASK-010: Compose stack, restore elsewhere, failover

Task: TASK-010 (EXP-005). Agent: Opus 5.5, with the owner's approval of the stack
components (FACT-032) and of Docker Compose 5.8.1 (installed with Homebrew).

Done: `infra/keep/` holds the Compose stack (Keep on PostgreSQL with PostGIS, Garage,
Caddy), `up.sh` (the one command), `restore.sh`, and a backup image (`infra/backup`)
that encrypts a database dump and the object store with age to the operator's public
key. Each Keep database has a lineage that a restore replaces; a device that sees it
change re-pushes what it holds (Q-015 default, open). `FailoverTransport` moves a
device between Keep addresses on network or server failure, not on refusals.

Verified: `exp005` on two Colima machines (FACT-033): clean host to Keep in 48 s;
restore on the second host in 37 s; both devices failed over and refilled the 300
events the backup missed in 6 s; 1,302 of 1,302 events on the restored Keep verify.
New tests: `restore.test.ts` (lineage change triggers re-push) and `failover.test.ts`
(down address skipped, refusal not). `pnpm run check` passes (112 tests). Not shown:
a second provider, real latency, object content in the restore, sizing and cost.

## PROG-025 (2026-12-06) TASK-010: load at the REQ-006 scale, sizing and cost

Task: TASK-010 (EXP-005). Agent: Opus 5.5. Owner chose Hetzner (FACT-034).

Done: `pnpm --filter @gallants/keep run load [seconds]` brings up the stack from a
checkout of HEAD, seeds 200 open Calls, runs a burst of 2,000 members and a steady
phase of 20 Marshals and 200 polling members, samples `docker stats`, and wipes the
stack. Hetzner prices were read from its pages.

Verified: FACT-035: steady use is light (5 to 30 % of one core); the all-at-once burst
saturates the single-threaded Keep for 89 s and times out 0.7 % of pulls, which retry.
Estimate about 9.50 EUR a month for one CX33 with IPv4. Fixed on the way: Vitest picked
up the experiment's checkouts in `.exp005/` (now excluded; one commit had gone in with
that gate red), and deleting the second Colima machine reset the Docker context (exp005
now restores it). `pnpm run check` passes (112 tests). Not done on real Hetzner servers:
that needs the owner's account.

## PROG-026 (2026-12-06) TASK-025: verification on worker threads

Task: TASK-025, added by owner decision after PROG-025. Agent: Opus 5.5.

Done: `apps/keep/src/verify/`: a `Verifier` seam with an inline default and a
`VerifierPool` of worker threads (one per core, or `KEEP_VERIFY_THREADS`). The Keep
verifies a push before taking its push lock, so pushes verify in parallel and pulls are
not held up; workers answer with small verdicts the main thread checks. A failed worker
breaks the pool and the Keep exits, for the container to restart it.

Verified: `verify-pool.test.ts`, 3 tests: worker verdicts equal main-thread verdicts on
120 valid, altered and malformed inputs; a Keep on the pool refuses an altered event; a
non-verdict answer is refused. Load again (FACT-036): burst 89 s to 21.9 s, no failures.
`pnpm run check` passes (115 tests).

## PROG-027 (2026-12-06) Phone run page and the owner's checklist

Tasks: TASK-008, TASK-009, TASK-011 (and TASK-007 Part B). Agent: Opus 5.5, at the
owner's request.

Done: `packages/store/phone.html` runs, in a phone browser, the 10,000-event protocol
benchmark, a persistence request, the storage probe and the 200-Call matching timing,
and posts the result. `pnpm --filter @gallants/keep run phone:serve` serves it over
HTTPS on the local network with a one-day self-signed certificate made by openssl and
saves each result in `docs/evidence/phones/`. The serving code is shared with
`test:safari` (`probe-server.ts`); the persistence request is shared with the probe page.
DOC-016 is the owner's checklist, including the native shell on a real device.

Verified: the page in desktop Chrome over localhost: all four steps ok (10,000 events
verified in 2,305 ms, persistence granted, 1,000 of 1,000 events reopened, matching p95
4.1 ms). `phone:serve` answered 200 over HTTPS on localhost and on the network address.
`pnpm run check` passes (115 tests). No phone has run it yet.

## PROG-028 (2026-12-06) First phone run

Tasks: TASK-008, TASK-009, TASK-011. Agent: Opus 5.5, then Sonnet 5.5; the owner ran
the page (DOC-016, Part A) on an Android phone.

Done: the phone reached `phone:serve` and its result was saved (FACT-037). The first
attempt showed "empty response": the address had been opened as plain http on the
HTTPS port, reproduced with curl (exit 52). It worked once opened as https. A fix that
redirects plain http to https on the same port is written (`tls-or-redirect.ts`) but not
yet run, so it is not committed.

Verified: the saved JSON. Verify of 10,000 events missed the budget (7.1 s against 5 s);
matching met it (p95 12 ms against 1 s). The owner's first paste was the Mac's own
Chrome tab from a smoke test, not the phone; the file in `docs/evidence/phones/` is the
phone's, told apart by its user agent and timings.

Not done: an iPhone, other Android browsers, eviction over days, the protocol property
tests on the phone, the native shell on a device (DOC-016 Part B).

## PROG-029 (2026-12-06) Redirect on the phone port; property tests on the phone page

Tasks: TASK-008. Agent: Opus 5.5.

Done: `phone:serve` now listens on 5443 with a small front (`tls-or-redirect.ts`) that
passes TLS to the local HTTPS server and answers plain http with a 308 to https, the
cause of PROG-028's "empty response". TEST-001 to TEST-003 moved from the three protocol
test files into `packages/protocol/src/testing/properties*.ts` (export
`@gallants/protocol/properties`); the Vitest tests call them, and the phone page runs them
as a "properties" step after the benchmark. Every assertion was kept.

Verified: on spare port 5444, curl over http got 308 with the same path and query;
https GET and POST reached the server; a request without Host got 400. `pnpm run check`
passes (115 tests, same count as before). The runner in Node.js: all six checks pass in
about 10 s. The phone page in headless Chromium: all five steps ok, properties about
3.6 s, TEST-003 reached every rule kind (at least 64 hits each).

Not done: a phone run of the new step; the web view run TASK-008 also needs (TASK-007).

## PROG-030 (2026-12-06) Devices verify pulled events on every core

Tasks: TASK-026. Agent: Opus 5.5.

Done: the Keep's verifier pool became `PooledVerifier` in `packages/protocol/src/batch/`
over a small worker port; the Keep wraps Node.js threads, the store wraps Web Workers
(`@gallants/store/browser-verify`). `LocalStore` takes a `Verifier` (default: the
calling thread) and verifies each pulled page before the write transaction; `ingest`
takes the verdicts. A request that cannot be sent to a worker now fails that call
instead of staying pending forever, a gap the Keep's pool also had. The phone page has
a "pooled" step: 10,000 events on one worker per core, first and second call.

Verified: `pnpm run check` passes (119 tests); the new browser tests show worker
verdicts equal the page's, in order, in Chromium and Firefox. The phone page in
headless browsers on the Mac, 10,000 events, one thread against the pool's second call:
Chromium 16 workers 2,307 to 850 ms, Chromium 4 workers 3,281 to 1,134 ms, Firefox 4
workers 12,179 to 3,982 ms. First calls, which include starting workers: 1,908, 1,676
and 4,157 ms.

Not done: a phone run of the pooled step. That the phone gets under 5 s is a projection
from these ratios, not a measurement.

## PROG-031 (2026-12-06) A placeholder "Answer the Call" that works offline

Tasks: TASK-027. Agent: Opus 5.5.

Done: on the Calls for Aid screen, "Answer the Call" records an offer to help in the
browser's local storage and the card shows "You offered to help" with a note that the
offer stays on this device; "Withdraw offer" removes it. No address or contact is shown
or sent, as REQ-089 keeps those until a Summons is accepted. TASK-018 replaces it.
The EXP-001 evidence script now answers a Call with the network off, reloads, and scans
the offered state.

Verified: four unit tests on the offer store (reload, withdraw, other Calls untouched,
corrupt data fails loudly); `pnpm --filter @gallants/web run evidence` passes: the
offer is present after an offline reload and axe finds no violations; `astryx doctor`
passes on source and build; `pnpm run check` passes.

Not done: no person has looked at the offered state yet; it is in the refreshed
`docs/evidence/exp-001/offline-start.webm`.

## PROG-032 (2026-12-06) ADRs accepted by the owner; root secret and browser vault

Tasks: TASK-012 (note only), TASK-013, TASK-028. Agent: Fable 5.2.

Done: recorded the owner's acceptance of ADR-002 to ADR-011 and ADR-013 to ADR-016
(FACT-038) in each ADR, the state and the handoff; TASK-012 stays open for the evidence
review. Split TASK-013 into TASK-028 to TASK-032. Built TASK-028: `generateRootSecret`
in the protocol core, and a browser vault in `apps/web/src/platform/rootSecretVault.ts`
that keeps the root secret in IndexedDB encrypted with AES-GCM under a non-extractable
WebCrypto key. Raised Q-016 and Q-017.

Verified: `pnpm run check` passes. New tests: the root secret is 32 random bytes and
gives two distinct, repeatable personas (Node.js, Chromium, WebKit); in Chromium and
WebKit the vault opens the same secret from a new instance, refuses a second account,
refuses a malformed secret, and the stored record holds a key that `exportKey` rejects
and no plaintext.

Not done: nothing uses the vault yet, so there is nothing to see in the app. TEST-004
is not met (Q-016): no network capture was made, and page script can still open the
secret. Firefox and the mobile shells were not run.

## PROG-033 (2026-12-06) TASK-029: recovery phrase encoding

Tasks: TASK-029. Agent: Fable 5.2.

Done: the owner approved `@scure/bip39` (Q-017, FACT-039); ADR-017 records the
construction. `recoveryPhraseOf` and `rootSecretFromPhrase` in the protocol core turn the
root secret into 24 BIP-39 English words and back.

Verified: `pnpm run check` passes. `recovery.test.ts` in Node.js, Chromium and WebKit:
the published BIP-39 vector for 32 zero bytes; a round-trip property over random
secrets; the phrase restores both personas; spacing and case are ignored; an unknown
word, a failed checksum and a 12-word phrase are refused.

Not done: no screen shows or accepts a phrase yet, so "shown once" and "restores on a
clean device" are open. The library's audit claims were read, not checked (FACT-039).

## PROG-034 (2026-12-06) TASK-033: the local store runs in the web app

Tasks: TASK-033. Agent: Fable 5.2.

Done: `apps/web/src/store/`: a dedicated worker opens the EXP-004 `LocalStore` on the
origin private file system; a page-side client records signed events and reads a
persona's profile. Both sides parse every message; requests are answered in order.

Verified: `pnpm run check` passes. `storeClient.browser.test.ts` in Chromium and
Firefox: two profile events recorded, the store closed and reopened, the merged profile
read back; an unknown persona gives nothing; an event with a broken signature field is
refused with a message and the next call still works.

Not done: no screen uses the store, so the worker is not in the production bundle yet
and the WebAssembly file is not in the offline precache. Safari was not run (Playwright's
WebKit has no origin private file system, PROG-014). The mobile shell needs its own driver.

## PROG-035 (2026-12-06) TASK-030: registration on the web, offline

Tasks: TASK-030, TASK-029 (phrase shown once). Agent: Fable 5.2.

Done: the Coat of arms screen now holds the member's own account. With none on the
device it shows "Join the Order": alias, first craft with a level, area; then the
24-word recovery phrase, shown once and confirmed; then the root secret is sealed in the
vault, the masked persona signs a first `profile.set` event, the store worker keeps it,
and the screen shows the coat of arms read back from the store. The area is reduced to
its cell on the device. The invented profile fixture is gone. Encoding choices are in
SPEC-007; the Order's founding key is a development constant (Q-018). The service worker
now precaches the SQLite WebAssembly file.

Verified: `pnpm run check` passes (51 files, 166 tests), including unit tests for the
field encoding and for the account service (both personas, a valid signed event by the
masked persona in its own scope, no trace of the named key in it, a second account
refused). `pnpm --filter @gallants/web run evidence` on the production build, Chromium,
network off: an empty form shows its problems, the form is filled, 24 numbered words are
shown, the coat of arms appears and is still there after a reload; axe finds no WCAG
2.2 AA violations on the form (four appearances), the phrase step and the coat of arms.
`astryx doctor` passes on source and build. One screenshot of the form was looked at.

Not done: TEST-012 needs the mobile shells and a Circle roster. Firefox, Safari and a
phone were not run. A second tab cannot open the store. No restore from the phrase. One
of five full test runs reported an error that was not captured and did not recur in
three further runs or in eight runs of the storage project; cause unknown. The refreshed
`offline-start.webm` shows the phrase of a throwaway account that exists nowhere else.

## PROG-036 (2026-12-06) TASK-029: restore from the recovery phrase on a clean device

Tasks: TASK-029. Agent: Fable 5.2.

Done: "I have a recovery phrase" on the Join screen opens a restore step: the 24 words
are typed into a field with spelling checks, autocorrect and autofill off; a phrase that
does not decode is refused with one message; a valid one seals the root secret and the
device has its account. With no history on the device the screen says it returns when
the device can reach its Keep, and offers the coat of arms form. The evidence script was
split into three files.

Verified: `pnpm run check` passes. Unit test: an account made from the phrase of
another has the same named and masked keys and no profile. Evidence run on the
production build in Chromium: the phrase read from a registration is typed, reversed,
into a second browser profile with the network off and refused; typed correctly it gives
"Finish your coat of arms", still there after a reload; axe finds no WCAG 2.2 AA
violations on the refused and restored states. The phrase is not in the printed report.
`astryx doctor` passes on source and build.

Not done: history does not come back, because the web app does not sync (TEST-005 stays
open). A wrong phrase that passes the checksum (1 in 256) restores an empty account and
nothing tells the member; that needs the sync. Filling the form after a restore writes a
second first-profile event with the same clock value as the original. Firefox, Safari
and phones were not run.

Test runs under load: one full run in this session failed with three 60 s timeouts in
tests this work does not touch (Keep sync, reducer order, cell matching), 144 s in all,
while the machine's load average was above 60 from headless browsers of another agent
session. The next run passed in 40 s (51 files, 167 tests). The uncaptured error noted
in PROG-035 came from a run that was slow in the same way; that it had the same cause
is likely, not shown.

## PROG-037 (2026-12-07) TASK-034: the web app syncs with a Keep

Tasks: TASK-034. Agent: Fable 5.2.

Done: the store worker has a `sync` call (push, then pull, as one persona) that reports
what was sent, pulled and is still waiting; the account service syncs the masked
persona's scope; the Coat of arms screen shows whether the Keep was reached, with "Sync
now". The Keep answers cross-origin requests. `LocalStore.retryNow` ends the outbox's
wait when the member or the returning network asks. Fixed a bug found on the way:
`HttpTransport` called `fetch` as a method, which browsers refuse, so it had never
worked outside Node.js. Choices are recorded in SPEC-005.

Verified: `pnpm run check` passes (51 files, 174 tests). Chromium and Firefox, against
a real local Keep: a profile pushed by one store is pulled by a clean store with the
same keys; with the Keep unreachable the failure is reported and one event waits, a
plain sync leaves it waiting (backoff), a retry sends it. Node.js: the Keep answers a
preflight with 204 and the allow headers and still returns 401 without a session; the
account service says hello only as the masked persona. Evidence run on the production
build in Chromium with a local Keep behind `/keep`: registered offline, the screen says
the Keep was not reached; network back, "Up to date with your Keep"; a second, empty
browser profile restored from the phrase offline shows "Finish your coat of arms", and
after the network returns shows the original alias. `astryx doctor` passes.

Not done: only the phrase path of TEST-005; the passphrase bundle is TASK-032. Safari,
phones and the mobile shells were not run. The sync line is on one screen. The first
version said "up to date" while an event was still postponed; the evidence run caught
it, and the summary now counts waiting events. The quiet five-second look also pulls
each time while online, which is more traffic than needed.

## PROG-038 (2026-12-07) TASK-035: editing the coat of arms

Tasks: TASK-035, TASK-014 (started). Agent: Fable 5.2.

Done: "Edit coat of arms" opens an editor for the alias, the area and the crafts: a
level per craft, a remove button, and a searchable "Add a craft" grouped as in SPEC-007.
Saving writes one `profile.set` event with only the changed fields, at the next clock
value of the scope, and syncs. The store gained `head` (the next clock value and the
author's latest event of a type) and the worker a call for it; the store's queries moved
to their own file. The craft list is now twelve crafts in six groups, still a stand-in.
Encoding rules are in SPEC-007.

Verified: `pnpm run check` passes (51 files, 178 tests): the field diff (only changes,
an empty level for a craft given up, nothing for no change, no crafts refused); the
account service (the edit is valid, clock value 2, same entity, parent named, and a
repeat writes nothing); the store's `head`. Evidence run on the production build in
Chromium, network off: First aid added as Expert, Carpentry removed, the area changed
to Fenwick Cross, all still so after a reload; axe finds no WCAG 2.2 AA violations in
the editor; with the network back the device is up to date, and a second browser
profile restored from the phrase shows the alias and "First aid: Expert" after its sync.
`astryx doctor` passes on source and build.

Not done: no person has looked at the editor. Firefox, Safari and phones were not run
for the screens. An area outside the short place list cannot be chosen. Two devices
editing the same craft offline are merged by clock value and event id, untested here.

## PROG-039 (2026-12-07) TASK-036: availability on the coat of arms

Tasks: TASK-036, TASK-014. Agent: Fable 5.2.

Done: the Coat of arms screen has an Availability card: an "Available now" switch, an
"Away until" date and the weekly pattern with its own editor (parts of the day per
weekday). Each switch writes one `profile.set` event at once; the pattern editor writes
one event with only the days that changed. These events have `role:marshal` visibility
and continue the same profile; `profileEvent` now takes the visibility. Encoding rules
are in SPEC-007; Q-019 asks when "available now" lapses and what hours the parts mean.

Verified: `pnpm run check` passes (52 files, 186 tests): the field encoding (one field
per switch and per day, only changes written, unknown values read as unset, the away
date against the member's calendar) and the account service (three changes give three
valid events, each `role:marshal`, same entity, parent named; a repeat writes nothing;
refused without a coat of arms). Evidence run on the production build in Chromium,
network off: the switch on, away until 14 March 2031 and Saturday morning are all still
so after a reload; axe finds no WCAG 2.2 AA violations on the card or in the editor;
after the sync a second browser profile restored from the phrase shows the same three.
`astryx doctor` passes on source and build.

Not done: no person has looked at the card or the editor. Firefox, Safari and phones
were not run. The Keep stores the `role:marshal` events but nothing yet checks who may
read them: there are no Circles or Marshals (TASK-015). Only the masked persona has
availability. Of the two evidence runs that reached the restore screen, one counted
its refusal message twice, which fails the run's "exactly one" check; the next run
counted one with that screen unchanged, so the check is flaky and was not investigated.

## PROG-040 (2026-12-07) TASK-037: the named persona's coat of arms

Tasks: TASK-037, TASK-014. Agent: Fable 5.2.

Done: the Coat of arms screen has a "Visor down / Visor up" choice. Visor up asks for a
real name, a craft and an area and writes the named persona's first profile; after that
each persona has its own coat of arms, editor and availability. The account service
takes the persona for every change, and a sync is one exchange per persona, each with
its own hello and scope. The store's outbox used to send every waiting event in
whichever session was syncing, which would have carried one persona's events in the
other's session; it now sends only the events of the scopes being synced. The profile
screen was split in two files. Encoding rules are in SPEC-007, sync rules in SPEC-005.

Verified: `pnpm run check` passes (53 files, 189 tests): the named profile's fields
(`name`, not `alias`); four events from two personas, each valid, in its own scope with
its own clock, entity and chain, and neither set containing the other's key; a change
to one profile leaves the other as it was; two hellos, neither naming both keys; the
store sends nothing for a scope it was not asked to sync and leaves it waiting.
Evidence run on the production build in Chromium, network off: the visor raised as an
invented person, and after a reload the named coat of arms shows the name once, the
masked one never shows it, the named one never shows the alias, and "available now",
on for the masked persona, is off for the named. No WCAG 2.2 AA violations on the form
or the view. After the sync a second browser profile restored from the phrase shows
both coats of arms. `astryx doctor` passes on source and build.

Not done: TEST-006 as written needs a second member in a shared Circle and was not
run; what the Keep received per session was checked in unit tests, not observed at the
Keep. The Keep can still tie the personas by address and timing (stage D0). No person
has looked at the screens. Firefox, Safari and phones were not run. The property that
holds the display name is still called `alias` in the web app's types for both
personas. How others learn that a persona is the named one is undecided.

## PROG-041 (2026-12-07) TASK-038: the craft list as events

Tasks: TASK-038, TASK-014. Agent: Fable 5.2.

Done: the protocol has a `skill.set` event and a reducer for the Order's skill list:
entries count only from an author allowed to manage the Order, and merge per field under
the skill's key. The vectors were regenerated with a Seneschal grant and two skill
events. The web app reads the list from the store's `order` scope, laid over a copy
bundled with the build, and reloads it after each sync; the masked persona's session
reads that scope. A regulated craft shows as "unconfirmed" on the coat of arms; Nursing
was added to the bundled copy as one. The local test Keep can start with seed events.
The evidence run's refusal check now reads the field's invalid state instead of counting
the message text (the flaky count of PROG-039, which failed one more run here).

Verified: `pnpm run check` passes (57 files, 205 tests): Seneschal entries merge and a
later write wins; an entry by a Marshal, one citing no grant, one made before its
author's grant and one with a malformed key change nothing; reversed arrival gives the
same state, and TEST-003's any-order property now requires skill entries to be reached;
the published vectors match; the list model (bundled copy, overrides, retired, a craft
under an unnamed group). Evidence run on the production build in Chromium against a
Keep seeded with a Seneschal's regulated craft "Wound care": offline and never synced
the editor does not offer it and registration works from the bundled list; after the
sync it can be picked and shows as "Wound care: Capable, unconfirmed". No WCAG 2.2 AA
violations on the scanned screens. `astryx doctor` passes on source and build.

Not done: nobody can edit the list in the app (the seed is made by a script with the
published test keys); suggesting a craft; a Steward's confirmation; leaving unconfirmed
crafts out of matching. The Keep serves the `order` scope to any session and does not
yet check visibility. Why the refusal text was sometimes on the page twice was assumed
(a screen reader announcement), not confirmed. No person has looked at the screens;
Firefox, Safari and phones were not run. A device in a Circle with a different Order
key would trust no entry: the founding key is still the build's constant (Q-018).

## PROG-042 (2026-12-07) TASK-032: proposals for the recovery bundle and a second device

Tasks: TASK-032. Agent: Fable 5.2.

Done: no feature code. Wrote ADR-018 (the recovery bundle) and ADR-019 (a second device
by two codes), both proposed, with the facts behind them (FACT-040 to FACT-042) and
Q-020 (a QR library is a new dependency).

Verified: what the installed `@noble/hashes` offers and what its audit covers, read
from its README; the OWASP settings and the QR facts, quoted by a fetch agent; one
scrypt timing in Node.js (275 ms at the proposed setting on a laptop).

Not done: the owner has not accepted either ADR. No browser or phone timing of scrypt.
The QR library was not installed or tried.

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

## PROG-072 (2026-12-11) ADR-025 proposed: the Chronicle

Tasks: TASK-019 (preparation only). Agent: Opus 5.5, at the owner's instruction
(FACT-053).

ADR-025 proposes the Chronicle's event model for SPEC-010: `post.published`,
`post.edited`, `post.pinned`, `comment.added`, `comment.edited`, `reaction.set` and
`notice.posted`; deletion by the author's redaction with a tombstone; Charter fields
`squires_post` and `deed_notices`; content-addressed images re-encoded on the device
and served by citation. It answers Q-024 with a new `members` audience read only by
members of the Order, leaving `order` open to every signed-in persona, because
recognitions are already signed with `order` (checked in `scripts/reportHarness.ts`) and
a new persona needs them before it joins. Not accepted: TASK-019 does not start until
the owner accepts it. Verification: `python3 tools/gmem.py closeout`; no code changed.

## PROG-073 (2026-12-11) TASK-056: the Chronicle in the protocol

Tasks: TASK-056. Agent: Opus 5.5.

ADR-025 accepted (FACT-054); TASK-019 split into TASK-056 to TASK-058. Protocol
(`packages/protocol/src/chronicle/`): schemas for `post.published`, `post.edited`,
`post.pinned`, `comment.added`, `comment.edited`, `reaction.set`, `notice.posted`; a
Chronicle reducer in `reduceEvents` that judges each event by the grants, Charter and
memberships of its point in protocol order (news by `publish_circle_news`; member posts
and comments by `post_in_circle` or a Squire under `squires_post`; notices by
`dispatch_calls`, Deed notices only under `deed_notices`; visibility `circle` in a Circle
and `members` in `order`, else skipped). Tombstones for redacted posts and comments,
author-only edits, last pin and last reaction per member in protocol order. The
`members` audience in `visibility.ts`, read in the Order's scope by whoever the caller's
`OrderMembers` admits (none on a device). `EVENT` moved to `events.ts`;
`testing/arbitraries.ts` split into `plan.ts` and `founding.ts`; the skill-key check
shared in `reducers/skillKey.ts`. Encoding choices in SPEC-010; Q-032.

Verified: 9 Chronicle tests and a visibility test; TEST-003 reaches posts 293, comments
150, reactions 200 times and holds; vectors regenerated (state gains an empty
`chronicle`). `pnpm run check` exit 0: 139 files, 813 passed, 56 todo. A first run under
load average 25 timed out in TEST-003 (81 s), the matrix hook and EXP-006's timing; all
passed on rerun. TEST-003 alone takes 15.9 s against 14.1 s on the previous commit.

## PROG-074 (2026-12-11) TASK-057, first part: the Keep's Chronicle rules

Tasks: TASK-057 (two of three criteria). Agent: Opus 5.5.

Keep: `orderRules.ts` decides who is a member of the Order (a standing Order grant of a
role that may `read_order_content`, or membership of a recognized Circle the persona
wrote to or was granted in); `visible` serves `members` by the reader's own
membership; `refusal` refuses Order comments and reactions by non-members
(`not_order_member`); the Chronicle's skip reasons join `REFUSED`, under names no other
reducer uses (the protocol's `superseded` and `not_circle` became `post_exists`,
`notice_exists` and `member_post_in_order`). `participants.ts` holds the participant
cache `visible` used. Protocol: `verify.ts` admits the `members` audience, which
TASK-056 had missed because its tests reduce without verifying.

Verified: `apps/keep/src/matrix.test.ts` now runs read_order_content, post_in_circle and
publish_circle_news for all eight roles (121 passed with verify.test.ts, 32 todo left);
`apps/keep/src/chronicle.test.ts` (a Squire posts once `squires_post` is yes; Order news
refused under `order`, accepted under `members`, served to a Circle member and not to
a persona with no standing; a non-member's comment refused). `pnpm run check` under load
average 30 failed three timing-bound tests (TEST-003 at 83 s, TEST-015 in Firefox, and
the intake stamp test seen flaky in PROG-071); all three passed on rerun. The image
store (the second criterion) is next.

## PROG-075 (2026-12-11) TASK-057 done: the Keep's image store

Tasks: TASK-057. Agent: Opus 5.5.

Keep: `media.ts` (`MediaShelf`) files base64 images under their SHA-256 up to
`MAX_IMAGE_BYTES` (512 KiB, in `packages/protocol`), refuses a post or edit citing an
image it lacks (`missing_media`), records citations on arrival with the citing event's
author and scope, forgets them on that author's redaction in that scope and drops the
image when nothing cites it, keeps an uncited upload 24 hours, and serves an image
only to a persona `visible` lets read a citing event. Tables `keep_media` and
`keep_citations` in SQLite and PostgreSQL. Routes `POST /media` and `GET /media` need a
session (`mediaRoutes.ts`). `pushInputs.ts` takes `idOf` out of `keep.ts` for size.

Verified: `apps/keep/src/media.test.ts` (5 tests: upload before citing, readers only,
author's redaction drops and another's does not, grace period, base64 and size);
`mediaRoutes.test.ts` over HTTP (401 without a session, upload, 200 for a reader, 404
for an outsider); `pnpm --filter @gallants/keep run test:postgres` exit 0 with every
scenario and the new `media` scenario passing (a first attempt failed on its first
statement with "terminating connection due to administrator command", before any
scenario, and passed when rerun). `pnpm run check` exit 0: 142 files, 845 passed,
32 todo.

## PROG-076 (2026-12-11) TASK-058 part 1: the text Chronicle on the web

Tasks: TASK-058. Agent: Opus 5.5.

Protocol: `PostState` and `CommentState` keep their clock and the ids of their edits,
so the author's deletion redacts every event that holds the words. Store worker: a
`chronicle` call builds the feed from the Order and the Circles the device's personas
are members of, pinned first and then newest first (`chronicleView.ts`). What each
persona may do in each scope, and the grant the event will carry, comes from the
protocol's table (`chronicleRights.ts`). In the Order this means holding an Order
grant of a role that reads it, or membership of a recognized Circle; news there needs
a Herald or Steward Order grant (ADR-025, decisions 1 and 2). Web:
`chronicle/chronicleService.ts` (publish, edit, delete, pin, comment, react, all kept
on the device first), `contactCheck.ts` (the composer's phone and address warning),
and the screen in `screens/Chronicle*.tsx` (Astryx only, with filters by Circle and by
kind, notices included). The old `CHRONICLE` fixture in `fixtures.ts` and
`COPY.chronicle.postedBy` are now unused.

Verified: `apps/web/src/chronicle/chronicle.test.ts` (5 tests: rights by the table;
news pinned, answered and reacted to across two devices; edit then delete leaving a
tombstone; Order news commented on under `members`; an Order Herald publishing under
the Order grant). `chronicleMatrix.test.ts`: the client offers post_in_circle,
publish_circle_news and read_order_content to each of the eight roles as SPEC-013
says (8 tests). `contactCheck.test.ts` (2 tests). `pnpm run check` at load average
36: 858 passed and two timing-bound tests failed (TEST-003 at its 60 s limit, EXP-006
matching at 19 s); both passed on rerun (6 tests). Vectors unchanged. `pnpm --filter @gallants/web run evidence` exit 0: the Chronicle screen has 0
axe violations in all four appearances.

## PROG-077 (2026-12-11) TASK-058 part 2: Chronicle images on the web

Tasks: TASK-058. Agent: Opus 5.5 (the re-encoder drafted by a Sonnet agent, reviewed and
tightened here).

`apps/web/src/platform/imageEncode.ts` decodes a photo, draws it onto a fresh canvas at
most 1600 px on its longest side and encodes JPEG at falling quality, then smaller,
until it fits `MAX_IMAGE_BYTES`. It drops every APP1 segment, because WebKit writes
its own EXIF block. The service names the bytes by SHA-256 (`sha256HexOfBytes`, new
in `packages/protocol`, on `@noble/hashes`) and keeps them in the local store's new
`media` table as `pending`. The worker's sync uploads every pending image with
`HttpTransport.uploadMedia` before the outbox drains, and a failed upload stops the
sync, since the Keep's `missing_media` refusal is final. Reading checks the device
first, then `HttpTransport.fetchMedia` (`GET /media`), and keeps what it fetched. The
composer has a photo picker (Astryx `FileInput`, up to four photos) and posts show
Astryx `Thumbnail`s.

Verified: `imageEncode.browser.test.ts` in Chromium and WebKit (6 passed): a JPEG with
a planted EXIF block holding "GPS" comes out with no Exif segment and no "GPS" bytes,
and still decodes; a 4000 × 3000 noise image fits the limit at 1600 px; non-image
bytes reject. `packages/store/src/media.test.ts` (pending until sent; fetched never
pending). `apps/keep/src/mediaRoutes.test.ts`: against the real Keep server, the
transport uploads under the bytes' SHA-256, and fetches for a reader but not for an
outsider. `chronicle.test.ts`: a post cites a kept image. `pnpm run check` exit 0: 148
files, 869 passed, 32 todo. `vite build` exit 0. Not yet shown in a browser: the
upload before the push, which is left for TEST-017's evidence flow.

## PROG-078 (2026-12-11) TASK-058 done: TEST-017 in the evidence run, and the Order read by its member

Tasks: TASK-058, TASK-019. Agent: Opus 5.5 (the evidence flow drafted by a Sonnet agent,
reviewed and completed here).

The flow's first run found that no device showed the Order's news. Only the masked
persona pulled the `order` scope, and the Keep serves `members` only to a member of the
Order. The unit tests missed it because the fakes do not filter by audience. Fixed in
two places. `personaSync.ts` has the Order's scope pulled by the persona that
`orderRights` finds is a member of the Order, and by the masked persona until there is
one. `packages/store/src/cursorReader.ts` ties a cursor to the persona it was pulled
for: the Keep filters each page by its reader, so another persona starts over. The
deletion dialog no longer says the words are erased from the Keep: redaction erases
payloads on no Keep or device yet (TEST-002's byte check, TEST-025). The evidence also
showed that ADR-025 says a Seneschal grants an Order Herald, which the permission table
refuses (Q-033); the flow has the Order's founding key grant it.

`apps/web/scripts/chronicle*.ts` plays TEST-017 against a local Keep, in the Report
chapter run. A new Squire sees the Chapter's, the Order's and 89-day-old news newest
first, with no composer and the Call notice. A Steward posts with a JPEG carrying a
planted EXIF block with "GPS", then edits it, thanks the Order's news and deletes a
second post. The Keep then holds the post with one image, the edit, the reaction and
the redaction. The image it serves has no Exif or "GPS" bytes and fits the limit, so it
was uploaded before the push. Offline after a reload, every post and the notice are
still readable. The notice on the Keep carries only about, craft, cell, count and the
salt. The feed has 0 axe violations in four appearances.

Verified: `pnpm --filter @gallants/web run evidence` exit 0, with the chronicle section
as above (`docs/evidence/exp-001/*-chronicle-feed.png`). `cursorReader.test.ts` (1
test) and `orderReader.test.ts` (2 tests). `pnpm run check` exit 0: 150 files, 872
passed, 32 todo.

## PROG-079 (2026-12-11) TASK-059 done: redaction erases payload bytes on the Keep and the device

Tasks: TASK-059. Agent: Opus 5.5, by owner decision of 2026-12-11.

The protocol's rule for which redaction erases what now lives in one place,
`erasureOf` and `mayErase` in `redaction.ts`: the author's redaction, in the same
scope, never of a redaction. `honorRedactions` uses it, and so do both stores. The
Keep (`apps/keep/src/erasure.ts`) and the device store (`packages/store/src/erasure.ts`)
note every redaction they file and rewrite the target's stored body without its payload,
keeping header and signature. A target that arrives after its redaction is filed
erased. New tables: `keep_erasures` (SQLite and PostgreSQL) and `erasures` on the
device.

The first full run found a real break. An assist agreement ends by its author's
redaction (ADR-023, decision 15), and the Keep found the Chapter whose Marshal should
be served the end in the agreement's payload, which is now erased. The Keep therefore
notes each agreement's Chapter when it arrives (`keep_agreements`; a Chapter's key is a
public Circle id), and `AssistRules.chaptersOf` reads that note.
`sqlite-schema.ts` is split out for size. Agreements stored before this change are
not back-filled: development data only.

Verified: `apps/keep/src/erasure.test.ts` (the scenario on SQLite) and `pnpm --filter
@gallants/keep run test:postgres` exit 0 with "POSTGRES erasure passed: erased either
way; others erase nothing". `packages/store/src/erasure.test.ts` (2 tests: own
redaction recorded here erases at once; pulled, a late target is filed erased and
another's redaction erases nothing). The tombstones verify with `verifyEvent` in both
stores. The Keep accepts an erased post pushed with its redaction, as when a post is
deleted before its first sync. `pnpm run check` ran at load average 90 while other
projects ran Playwright, and 18 tests timed out. Every file touching changed code was
rerun and passed. TEST-003: 3 passed with a longer timeout; at 60 s it is
timing-bound. Also passed: all `apps/keep/src` (22 files; `matrix.test.ts` alone,
since its 10 s setup hook times out beside other files), the store's OPFS sync-path
browser tests, the store and recovery-bundle tests, and the assist test the first run
broke. TEST-015's browser speed test was not rerun: it only measures time and touches
no changed code.

## PROG-080 (2026-12-11) ADR-026 proposed: Quests and Musters

Tasks: TASK-020. Agent: Opus 5.5, at the owner's instruction (FACT-055).

ADR-026 proposes how SPEC-011 becomes events:
- Quests and Musters live in their Circle's scope; Gallants propose and a Steward
  publishes, unless the Charter's `quests_direct` reads yes.
- Proposals are visible to the Circle, since an audience cannot change later.
- Order-wide listing extends ADR-025's `members` audience to these events in a Circle's
  scope. The Keep serves them beyond the Circle only once a Steward published with
  `order: true`, the way lent rosters are served.
- Places and the waiting list follow protocol order, which settles TEST-026's last
  place.
- A Muster's exact place may go to a new `attendees` audience, for TEST-027.
- Search ranks by cell band, start and id with one function shared by the device and
  the Keep's `GET /quests`, with no PostGIS for Quests in r1. This amends REQ-104's
  wording.
- The map waits for a tile-source decision.

It names three points for the owner. While writing it I found that FACT-054 already
accepts Seneschals granting Herald and Steward in the Order, so Q-033 now asks only for
confirmation before a task widens the authority check.

Verified: `python3 tools/gmem.py closeout` passes with the new ADR, fact and question.
No code changed.

## PROG-081 (2026-12-11) TASK-060: Quests and Musters in the protocol

Tasks: TASK-060. Agent: Opus 5.5.

ADR-026 is encoded in `packages/protocol/src/quests/`:
- Schemas for the thirteen event types.
- A reducer in protocol order: proposing; publishing, including the Charter's
  `quests_direct` and a Muster published with its Quest; organizers; edits field by
  field; updates; closing and cancelling.
- Places and the waiting list, ordered by the event that made a member joined or
  going.
- `attendeesOf` and the `attendees` audience in `canRead`. Its new last argument is
  optional, so the Keep and the web are unchanged until TASK-061.
- `listingsOf` and `searchListings`, the shared ranking.

The Charter and membership pass that the Chronicle used is now one helper,
`circleStanding`. The example of an unknown type in the vectors and in the REQ-022 test
was `quest.proposed`, which is now a real type, so both now use `future.event`. Choices
the ADR leaves open are listed in SPEC-011 ("Choices made in TASK-060"), and Q-034 asks
the owner to confirm them.

Verified:
- `pnpm run lint` and `pnpm run typecheck` pass.
- `pnpm exec vitest run packages/protocol` passes 435 tests on node, chromium and
  webkit, including the property test that places are independent of arrival order
  and the test of two members taking the last place.
- `pnpm run test` passes 925 tests with 1 failure, Firefox's OPFS probe
  (SQLITE_CANTOPEN), which passes when rerun alone.
- `apps/keep` `pnpm run test:postgres` passes.
- Vectors regenerated: an empty `quests` state and the renamed unknown example.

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

