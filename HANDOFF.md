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

2026-12-05, Fable 5.2 (architect): created the memory structure and tool (TASK-001) and
wrote the full specification, ADRs and first plan (TASK-002). See PROG-001 and PROG-002.

## Next concrete action

1. Owner: do TASK-003. The fastest useful answer is Q-010, a repository to put this in.
2. Then any agent: TASK-004. Commit this tree unchanged as the first commit, add a check
   that runs `python3 tools/gmem.py validate --strict` and
   `python3 -m unittest discover -s tools/tests`, and supersede FACT-009.
3. Then TASK-005, after which TASK-006 and TASK-008 can run in parallel in separate
   sessions.

## Can start without the owner

Nothing in the task list is unblocked today: TASK-004 needs the repository. An agent with
spare time may draft the test vectors' format for EXP-003 as a proposal under SPEC-003,
without creating product code outside a repository.

## Watch out

- Do not run the Astryx CLI `init` in the repository root (REQ-140).
- Every ADR except ADR-001 and ADR-012 is a proposal. Experiments may proceed under them;
  r1 feature work may not start before TASK-012.
- The comparison of existing protocols in ADR-010 is unverified background. Verify before
  quoting it.
- Use invented people and places in every fixture.

## Open questions touching the next tasks

Q-010 blocks TASK-004. Q-008 is needed by TASK-010. Q-005 is needed by TASK-006 only for
the second language; default to English and Polish.
