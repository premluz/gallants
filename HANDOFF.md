---
id: DOC-005
type: handoff
status: active
owner: architect
date: 2026-12-05
updated: 2026-12-05
summary: The next concrete action for whoever picks up the work, and what the last session left unfinished.
tags: [area/process, phase/r0]
related: [DOC-002, DOC-003]
---

# Handoff

Rewritten, not appended to, whenever the next action changes. Keep under 60 lines.

## Last session

2026-12-05, Fable 5.2 (architect): repository (TASK-004), monorepo (TASK-005) and the
protocol core in Node.js (TASK-008, part done). See PROG-003 to PROG-005.

## Next concrete action

1. Any agent: TASK-006 (EXP-001, Astryx shell), then TASK-007 (native shell). TASK-008
   cannot finish without them: its browser and web view runs and its phone timing need
   a browser test runner (a new dependency, ask the owner first) and the shell.
2. When TASK-006 has a browser runner: run the `packages/protocol` tests in it, then in
   the TASK-007 web view, and run `pnpm --filter @gallants/protocol run bench` on a
   mid-range phone. Record the numbers and close or fail TASK-008.
3. Owner: TASK-003. Most useful now: Q-007 (accept the proposals or name changes, now
   including ADR-015 and ADR-016), Q-012 (verification speed) and Q-010 (remote).

In a fresh clone first run `git config core.hooksPath .githooks` and `pnpm install`.
`pnpm run check` must pass before every commit; the hook does not run it yet.

## Can start without the owner

TASK-006. TASK-009 and TASK-011 depend on TASK-008 being done. Feature work may not
start (see below).

## Watch out

- Verification in pure JavaScript took about 9.3 s for 10,000 events on a desktop; the
  budget is 5 s on a phone (PROG-005). Do not design around verifying on every rebuild.
- The authority, revocation and redaction rules in `packages/protocol` are the
  experiment's own, listed in SPEC-003. They need review at TASK-012 before r1 relies
  on them.
- After changing protocol behavior run `pnpm --filter @gallants/protocol run vectors`;
  a test fails if the published vectors are stale.
- Do not run the Astryx CLI `init` in the repository root (REQ-140).
- TASK-006 will need browser and JSX compiler settings; see the consequences in ADR-015.
- Every ADR except ADR-001 and ADR-012 is a proposal. Experiments may proceed under them;
  r1 feature work may not start before TASK-012.
- The protocol comparison in ADR-010 is unverified. Verify before quoting it.
- Use invented people and places in every fixture.

## Open questions touching the next tasks

Q-012 decides how TASK-009 treats verification. Q-008 is needed by TASK-010. Q-005 is
needed by TASK-006 only for the second language; default to English and Polish.
