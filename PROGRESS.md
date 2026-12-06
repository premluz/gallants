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
