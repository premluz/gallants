---
id: DOC-005
type: handoff
status: active
owner: architect
date: 2026-12-05
updated: 2026-12-06
summary: The next concrete action for whoever picks up the work, and what the last session left unfinished.
tags: [area/process, phase/r0]
related: [DOC-002, DOC-003]
---

# Handoff

Rewritten, not appended to, whenever the next action changes. Keep under 60 lines.

## Last session

2026-12-06, Opus 5.5: device verify pool (PROG-030); placeholder "Answer the Call", device only (PROG-031).

## Next concrete action

1. Owner, five minutes, to finish TASK-006: build and `preview` `apps/web`, install the
   app from Chrome, stop the server, start the installed app and record it. Agents
   cannot install a PWA headless.
2. TASK-007 needs the owner: Apple signing and a Firebase project, then push, real
   devices, the iOS background tick and measurements (PROG-008, PROG-009).
3. Phone testing outstanding (DOC-016; one Android done, FACT-037, verify 7.1 s vs 5 s):
   restart `phone:serve` (new: redirect, property and pooled steps, PROG-029, PROG-030); rerun Android
   and record the model; an iPhone; other browsers; Part B on a device (web view for
   TASK-008); eviction over days (TASK-009).
4. Owner: push `main` (remote premluz/gallants is set); then check CI passes (PROG-011).

Fresh clone: `git config core.hooksPath .githooks`, `pnpm install`. `pnpm run check`
before every commit.

## Can start without the owner

TASK-010 criteria met, closes with TASK-009; TASK-011 met (PROG-028), closes with TASK-008.

## Watch out

- Verifying 10,000 events: 9.3 s in Node.js, 2.6 to 3.9 s in desktop browsers, budget
  5 s on a phone (PROG-006). Do not verify on every rebuild.
- New machine: `pnpm exec playwright install chromium firefox webkit`; `colima start`.
- After protocol changes run `pnpm --filter @gallants/protocol run vectors`.
- Interface code: read DOC-015 first; never run `astryx init` (REQ-140). After a build,
  `pnpm --filter @gallants/web run evidence` refreshes `docs/evidence/exp-001/`.
- The service worker skips waiting and claims clients; REQ-136's safe update is r1 work.
- Shell: build web with `VITE_SHELL_SELFCHECK=1`, then `pnpm exec cap sync` in
  `apps/mobile`. Android needs `JAVA_HOME=/opt/homebrew/opt/openjdk@21`. Debug builds
  log plugin arguments, secrets included (PROG-008).
- Only ADR-001 and ADR-012 are accepted; r1 waits for TASK-012, which also reviews
  SPEC-003's authority and redaction rules. ADR-010's comparison is unverified.
- Use invented people and places in every fixture.

## Open questions touching the next tasks

Q-015 (open): how devices notice a restored Keep. Keep verifies on all cores (FACT-036).
TASK-009 verifies each event once on arrival (Q-012); TASK-010 chooses the host (Q-008).
