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

2026-12-05, Opus 5.5: TASK-006 (PROG-007), TASK-007 on simulators (PROG-008).

## Next concrete action

1. Owner, five minutes, to finish TASK-006: build and `preview` `apps/web`, install the
   app from Chrome, stop the server, start the installed app and record it. Agents
   cannot install a PWA headless.
2. TASK-007: background sync tick (`@capacitor/background-runner`), then push and real
   devices once the owner provides Apple signing and a Firebase project (PROG-008).
3. TASK-008 needs a phone: run the protocol tests and the 10,000-event benchmark in
   the shell's web view, then close or fail it (PROG-006).
4. Owner: TASK-003. Most useful: Q-007 (accept proposals, ADR-015 and ADR-016 too),
   Q-013 (key handling), Q-012 (verification speed) and Q-010 (remote).

In a fresh clone first run `git config core.hooksPath .githooks` and `pnpm install`.
`pnpm run check` must pass before every commit; the hook does not run it yet.

## Can start without the owner

TASK-007's background tick. TASK-009 and TASK-011 wait for TASK-008. No feature work.

## Watch out

- Verifying 10,000 events: 9.3 s in Node.js, 2.6 to 3.9 s in desktop browsers, budget
  5 s on a phone (PROG-006). Do not verify on every rebuild.
- New machine: `pnpm exec playwright install chromium webkit` before `pnpm run check`.
- Protocol authority and redaction rules (SPEC-003) need review at TASK-012.
- After protocol changes run `pnpm --filter @gallants/protocol run vectors`.
- Interface code: read DOC-015 first; never run `astryx init` (REQ-140). After a build,
  `pnpm --filter @gallants/web run evidence` refreshes `docs/evidence/exp-001/`.
- The service worker skips waiting and claims clients; REQ-136's safe update is r1 work.
- Shell: build web with `VITE_SHELL_SELFCHECK=1`, then `pnpm exec cap sync` in
  `apps/mobile`. Android needs `JAVA_HOME=/opt/homebrew/opt/openjdk@21`. Debug builds
  log plugin arguments, secrets included (PROG-008).
- Only ADR-001 and ADR-012 are accepted; r1 feature work waits for TASK-012.
- The protocol comparison in ADR-010 is unverified. Verify before quoting it.
- Use invented people and places in every fixture.

## Open questions touching the next tasks

Q-012 decides how TASK-009 treats verification. Q-008 is needed by TASK-010. Q-005
(second language) defaults to English and Polish.
