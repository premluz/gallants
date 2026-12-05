---
id: PLAN-001
type: plan
status: proposed
owner: architect
date: 2026-12-05
summary: The first work plan: phase r0 experiments that test the proposed architecture, the decision gate, and the order of r1 feature work.
tags: [area/process, area/architecture, phase/r0, phase/r1]
related: [SPEC-001, SPEC-017, DOC-003, ADR-002, ADR-005, ADR-006]
---

# PLAN-001: First implementation plan

## Approach

Build nothing user-facing until the risky assumptions have been tested. Phase r0 is six
experiments, each a thin vertical slice kept as the seed of the real code if it succeeds.
Each experiment states what is expected, what evidence proves it, and what to do if it
fails. Then a decision gate (TASK-012) turns proposals into accepted or superseded ADRs,
and r1 feature work starts. Task status lives in DOC-003, not here.

```
TASK-004 repo -> TASK-005 scaffold -+-> EXP-001 Astryx shell -> EXP-002 mobile shell --+
                                    |                                                  |
                                    +-> EXP-003 protocol core -+-> EXP-004 store+sync -+-> TASK-012 gate -> r1
                                                               |        |              |
                                                               |        +-> EXP-005 Keep portability
                                                               +-> EXP-006 location ---+
```

## Experiments

### EXP-001: Astryx app shell and Gallants theme
- Task: TASK-006. Tests: ADR-001, ADR-005 (web half).
- Do: scaffold `apps/web` with React 19 and Astryx; build a Gallants theme; build three
  screens with invented data (Chronicle feed, profile, Call card list); make it an
  installable PWA that starts offline. Confirm the canonical Astryx repository, package
  names and whether an MCP endpoint exists (FACT-006, FACT-010).
- Expected: all three screens built from Astryx components and tokens only; theme
  switches light, dark and high contrast; automated accessibility scan clean.
- Evidence: screenshots of each screen in each theme; scan output; bundle size report;
  recording of an offline start.
- Recovery: if a needed component is missing or inaccessible, try tokens, then swizzle
  with an ADR. If Astryx blocks progress in more than two places, stop and bring the
  owner the list with the shadcn alternative costed.

### EXP-002: The same bundle in a native shell
- Task: TASK-007. Tests: ADR-005, REQ-135, REQ-137.
- Do: wrap the EXP-001 build with Capacitor for iOS and Android; add secure storage of a
  test key, native SQLite, a background sync tick and a push wake-up.
- Expected: one bundle, zero screen code in `apps/mobile`; key survives restart and is not
  readable from the web layer; a 500-item feed scrolls smoothly on a mid-range Android.
- Evidence: device recordings; measured cold start and scroll frame times; the plugin
  list with versions and the date their documentation was checked.
- Recovery: if a capability fails in Capacitor, test one alternative shell for that
  capability only. If web view performance fails REQ-142, record measurements and
  supersede ADR-005 with the options re-costed.

### EXP-003: Protocol core
- Task: TASK-008. Tests: ADR-002, ADR-003, ADR-004, ADR-009, ADR-011.
- Do: implement in `packages/protocol` the envelope, canonical encoding, persona
  derivation, sign and verify, redaction, the permission table, and reducers for
  `profile`, `role_grant`, `report` and `summons`; publish test vectors.
- Expected: TEST-001, TEST-002 and TEST-003 pass as property tests in browser, Node.js
  and the shell's web view; 10,000 events verify and reduce in under five seconds on a
  mid-range phone.
- Evidence: test run output in all three runtimes; benchmark numbers; the list of
  cryptographic libraries with their audit references.
- Recovery: if performance fails, move verification to a worker, then to WebAssembly
  behind the same interface (ADR-004). If redaction or order-independence cannot be made
  to hold, stop: ADR-002 must be reworked before anything else is built.

### EXP-004: Local store and offline sync
- Task: TASK-009. Tests: ADR-006, SPEC-005.
- Do: implement `packages/store` with SQLite in the browser and a minimal Keep endpoint
  (hello, pull, push, subscribe); drive it from a test page.
- Expected: TEST-007, TEST-008 and TEST-009 pass against a real Keep in a container with
  the network cut at random; 50,000 events stored and queried in the browser; measured
  answers to: how much can be stored, is persistence granted, what is evicted and when,
  in current Chrome, Safari and Firefox on desktop and mobile.
- Evidence: test output; a table of storage behavior per browser, recorded as facts.
- Recovery: if browser SQLite is unreliable on a platform, fall back to IndexedDB behind
  the same storage interface on that platform and record the query limits; the mobile
  shell is unaffected.

### EXP-005: Keep portability
- Task: TASK-010. Tests: ADR-007, ADR-008, REQ-055 to REQ-058.
- Do: package the EXP-004 Keep as a Compose stack with PostgreSQL, PostGIS, object store
  and proxy; script backup and restore; run it on two different hosts.
- Expected: clean host to working Keep with one command; restore on the second host from
  backup, with clients re-pushing what the backup missed (TEST-010 in miniature); client
  fails over between two addresses (TEST-011).
- Evidence: terminal recordings with timings; resource use under a synthetic load at the
  REQ-006 scale; a first sizing and cost estimate, recorded as a fact with its date.
- Recovery: if restore exceeds two hours or loses data, fix before the gate; this is not
  optional for a beta holding personal data.

### EXP-006: Location matching
- Task: TASK-011. Tests: ADR-013, REQ-085, REQ-104.
- Do: seed 2,000 invented members and 500 Quests over a real city's extent; implement
  cell-based matching and radius search in local SQLite and in PostGIS.
- Expected: the two give the same ordering within band tolerance; matching returns in
  under one second on a phone; no response contains a member position finer than a cell
  (TEST-027 in miniature).
- Evidence: comparison report; timings; a scan of responses for coordinate precision.
- Recovery: if cells distort too much, test a coarser or finer size, then a hexagonal
  grid, and update ADR-013.

## Decision gate

TASK-012. Inputs: the evidence above and the owner's answers to DOC-011. Output: each
proposed ADR accepted, amended or superseded; SPEC statuses updated; this plan replaced or
extended with a detailed r1 plan; a state snapshot taken.

## r1 order of work

Identity and onboarding, then Circles and roles (everything is scoped to them), then in
parallel: profiles; intake then dispatch; Chronicle; Quests; admin; then notifications
across all, then hardening and the restore drill. The threat model (TASK-024) runs
beside the first feature work and must finish before any real person is invited.

## Working agreement for agents

One task per session where possible. Take a task only if its dependencies are done. An
experiment ends with a progress entry that states plainly whether the expectation was met.
A failed expectation is a valid, valuable result: record it and follow the recovery line.
