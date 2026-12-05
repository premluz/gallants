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

2026-12-05, Opus 5.5: Astryx web shell and PWA (TASK-006, 3 of 4 criteria, PROG-007).

## Next concrete action

1. Owner, five minutes: finish TASK-006. Run `pnpm --filter @gallants/web run build`
   and `pnpm --filter @gallants/web run preview`, install the app from Chrome's address
   bar, stop the preview server, start the installed app and record it. Agents cannot
   install a PWA headless. Then any agent: TASK-007 on the same build.
2. TASK-008 cannot finish before TASK-007: run the `packages/protocol` tests and the
   10,000-event benchmark in the shell's web view on a mid-range phone, record the
   numbers, then close or fail it. Node.js, Chromium and WebKit are done (PROG-006).
3. Owner: TASK-003. Most useful now: Q-007 (accept the proposals or name changes, now
   including ADR-015 and ADR-016), Q-012 (verification speed) and Q-010 (remote).

In a fresh clone first run `git config core.hooksPath .githooks` and `pnpm install`.
`pnpm run check` must pass before every commit; the hook does not run it yet.

## Can start without the owner

TASK-007. TASK-009 and TASK-011 wait for TASK-008. No feature work yet (see below).

## Watch out

- Verifying 10,000 events: 9.3 s in Node.js, 2.6 to 3.9 s in desktop browsers, budget
  5 s on a phone (PROG-006). Do not verify on every rebuild.
- New machine: `pnpm exec playwright install chromium webkit` before `pnpm run check`.
- The authority, revocation and redaction rules in `packages/protocol` (SPEC-003) need
  review at TASK-012 before r1 relies on them.
- After changing protocol behavior run `pnpm --filter @gallants/protocol run vectors`;
  a test fails if the published vectors are stale.
- Interface code: read DOC-015 first; never run `astryx init` (REQ-140). After a build,
  `pnpm --filter @gallants/web run evidence` refreshes `docs/evidence/exp-001/`.
- The service worker skips waiting and claims clients; REQ-136's safe update is r1 work.
- Every ADR except ADR-001 and ADR-012 is a proposal. Experiments may proceed under them;
  r1 feature work may not start before TASK-012.
- The protocol comparison in ADR-010 is unverified. Verify before quoting it.
- Use invented people and places in every fixture.

## Open questions touching the next tasks

Q-012 decides how TASK-009 treats verification. Q-008 is needed by TASK-010. Q-005
(second language) defaults to English and Polish.
