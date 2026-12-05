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

2026-12-05, Fable 5.2 (architect): created the local Git repository and the pre-commit
check (TASK-004). See PROG-003.

## Next concrete action

1. Any agent: TASK-005, scaffold the monorepo. In a fresh clone first run
   `git config core.hooksPath .githooks`.
2. Then TASK-006 and TASK-008 can run in parallel in separate sessions.
3. Owner: do TASK-003. Most useful now: Q-007 (accept the proposals or name changes) and
   Q-010 (where the remote lives). When a remote exists, add a server-side check that
   runs the same two commands as the hook.

## Can start without the owner

TASK-005 and the r0 experiments after it. Feature work may not start (see below).

## Watch out

- Do not run the Astryx CLI `init` in the repository root (REQ-140).
- Every ADR except ADR-001 and ADR-012 is a proposal. Experiments may proceed under them;
  r1 feature work may not start before TASK-012.
- The comparison of existing protocols in ADR-010 is unverified background. Verify before
  quoting it.
- Use invented people and places in every fixture.

## Open questions touching the next tasks

Q-010 (remote only) blocks nothing today. Q-008 is needed by TASK-010. Q-005 is needed by TASK-006 only for
the second language; default to English and Polish.
