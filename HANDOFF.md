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

2026-12-05, Fable 5.2 (architect): created the local Git repository (TASK-004) and
scaffolded the monorepo (TASK-005). See PROG-003 and PROG-004.

## Next concrete action

1. Any agent: TASK-006 (EXP-001, Astryx shell) and TASK-008 (EXP-003, protocol core).
   They are independent and can run in separate sessions. In a fresh clone first run
   `git config core.hooksPath .githooks` and `pnpm install`. `pnpm run check` must pass
   before every commit; the hook does not run it yet.
2. Owner: do TASK-003. Most useful now: Q-007 (accept the proposals or name changes,
   now including ADR-015) and Q-010 (where the remote lives). When a remote exists, add
   a server-side check that runs the hook's two commands and `pnpm run check`.

## Can start without the owner

TASK-006, TASK-008 and the experiments after them. Feature work may not start (see below).

## Watch out

- Do not run the Astryx CLI `init` in the repository root (REQ-140).
- TASK-008 replaces the placeholder `protocolPackageName` and the two tests that use it.
- TASK-006 will need browser and JSX compiler settings; see the consequences in ADR-015.
- Every ADR except ADR-001 and ADR-012 is a proposal. Experiments may proceed under them;
  r1 feature work may not start before TASK-012.
- The comparison of existing protocols in ADR-010 is unverified background. Verify before
  quoting it.
- Use invented people and places in every fixture.

## Open questions touching the next tasks

Q-010 (remote only) blocks nothing today. Q-008 is needed by TASK-010. Q-005 is needed by TASK-006 only for
the second language; default to English and Polish.
