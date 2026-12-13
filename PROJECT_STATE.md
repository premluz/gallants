---
id: DOC-002
type: state
status: active
owner: prez
date: 2026-12-05
updated: 2026-12-13
summary: Where Gallants is right now: phase, what exists, what is decided, what was accepted before the gate, risks and where to look next.
tags: [area/process, area/product, phase/r0]
related: [DOC-005, DOC-003, PLAN-001, SPEC-001]
---

# Project state

Read this first, then DOC-005 (handoff). Keep under 100 lines.

## Now

- Phase: r0, foundations, with r1 identity work begun (FACT-038). No users.
- Local Git repository on branch `main`, no remote yet (FACT-011, Q-010). Every commit
  is checked by `.githooks/pre-commit` (PROG-003).
- Product code: the protocol core and an Astryx web shell; registration is real, the
  Calls screen shows invented data (PROG-007, PROG-035); the Chronicle reads the device store (PROG-076). `pnpm run check` runs lint, type check and tests (PROG-004).

## What exists and is verified

- Project memory structure and tool: 8 tests pass, strict validation clean (PROG-001).
- Full specification: SPEC-001 to SPEC-017, 143 requirements, 29 test scenarios
  (PROG-002). Start from the module map in SPEC-001.
- Protocol core in `packages/protocol`: TEST-001 to TEST-003 pass as property tests in
  Node.js, Chromium and WebKit; test vectors published (PROG-005, PROG-006).
- Web shell in `apps/web`: light, dark and high contrast; axe scan clean on 12 screens;
  installable per Chromium; starts offline from its service worker (PROG-007).
- Native shell in `apps/mobile` (Capacitor 8): same bundle on iOS and Android
  simulators; secure storage and SQLite persist; background tick woken by Android
  (PROG-008, PROG-009).

## Decided (binding)

- ADR-001: the design system is Astryx. ADR-012: project memory is structured Markdown.
- Fable 5.2 does architecture work; agents (Opus and Fable) build (FACT-008).
- The constitution (DOC-006), the glossary (DOC-007), the owner's answers (FACT-020).

## Accepted before the gate

ADR-002 to ADR-011 and ADR-013 to ADR-016, accepted by the owner on 2026-12-06 ahead of
TASK-012 (FACT-038); the open experiments may still supersede one. In short:
signed event log, user-held keys with a named and a masked persona, TypeScript monorepo,
PWA plus Capacitor shell, local SQLite with outbox sync, portable Keep on one EU server,
staged decentralization D0 to D3; later ADR-017 (FACT-039) and ADR-018 (FACT-043).

## Active work

TASK-006 (Astryx shell) needs only the owner's recorded start of the installed app.
TASK-007 (native shell) is part done: devices, the iOS background tick and push are open.

TASK-008 (protocol core) is part done and blocked on TASK-007: tests pass in Node.js,
Chromium and WebKit (PROG-006); web view and phone runs are open; verification speed is
unsettled (Q-012).

TASK-009 (local store) started before TASK-008 closed (FACT-022): store, Keep core and
TEST-007 to TEST-009 pass against a containerized Keep with cuts (PROG-019); 50,000
events stored in Chromium, Firefox and Safari (FACT-024, 025, 028); live `subscribe`
over WebSocket works and survives cuts (PROG-021). Safari and Brave deny persistence
to an uninstalled site; Chrome grants it, Firefox asks the user (FACT-030).
TASK-010 (portability) criteria met (PROG-024, PROG-025): Compose stack, restore elsewhere with
devices refilling the gap; Hetzner chosen, about 9.50 EUR a month (FACT-034, FACT-035).
TASK-025: the Keep verifies on worker threads; the 2,000-member burst fell from 89 s to 22 s (FACT-036).
TASK-026: devices verify on Web Workers, desktop 2.7x to 3x faster (PROG-030); TASK-027: "Answer the Call" is a placeholder (PROG-031).
TASK-011 (location) started early: cell matching measured, no positions leak (PROG-017).
TASK-015 (Circles), its work done, open until TASK-013 closes (FACT-046, FACT-047): protocol, Keep and web screens (TASK-039 to TASK-041); the matrix test covers 8 of 15 actions, the rest moved to TASK-019 to TASK-021 (TASK-042, PROG-051, PROG-067). TASK-016 (Reports): ADR-021 accepted (FACT-048); TASK-043 done, TASK-044 built and open for a phone measurement (PROG-055), TASK-045 (web) built, open until TASK-044 closes (PROG-058); TASK-017 (qualification, Calls): ADR-022 accepted (FACT-050); TASK-046 done, TASK-047 (Keep) and TASK-048 (intake console) built, open behind TASK-044 (PROG-060 to PROG-062); TASK-018 (dispatch): ADR-023 accepted (FACT-051), split into TASK-049 to TASK-055; TASK-049 to TASK-053 (protocol, matching, the Keep, the restarted pull, cards and the roster on the web) done (PROG-069); TASK-054 (console, Summons, Deeds on the web) built, open behind TASK-048 (PROG-070); TASK-055 (a Fellowship assists) built, its first criterion waits on Q-031 (PROG-071); ADR-024 accepted (FACT-052) and built. ADR-025 (the Chronicle; answers Q-024) written by Opus 5.5 at the owner's word (FACT-053) and accepted (FACT-054); TASK-019 split into TASK-056 to TASK-058, TASK-056 (protocol) and TASK-057 (the Keep, images included) done (PROG-073 to PROG-075, Q-032); TASK-058 (web) done with TEST-017 in the evidence run (PROG-076 to PROG-078); TASK-019 open only behind TASK-015; Q-033. TASK-059: redaction erases payload bytes on the Keep (SQLite, PostgreSQL) and the device (PROG-079). ADR-026 (Quests and Musters) written by Opus 5.5 at the owner's word (FACT-055) and accepted (FACT-056); TASK-020 split into TASK-060 to TASK-062; TASK-060 (protocol) and TASK-061 (the Keep: Order-wide serving, `attendees`, `GET /quests`) done (PROG-081, PROG-082, Q-034); TASK-062 (web) done with TEST-018 and the Muster case of TEST-026 in the evidence run (PROG-083 to PROG-086); ADR-027 answers Q-035; Q-036 answered, no radius (FACT-058); TASK-020 open only behind TASK-015. ADR-028 (moderation, audit log, consoles) written at the owner's word (FACT-059) and accepted (FACT-060); TASK-021 split into TASK-063 to TASK-068; TASK-063 (protocol) and TASK-064 (the Keep: refusals, erasure, `GET /audit`, `GET /keep/status`) done (PROG-088, PROG-089; encodings confirmed, FACT-061); TASK-065 (moderation on the web) and TASK-066 (audit log, export, overview) and TASK-067 (Circle administration) done (PROG-090 to PROG-092; Q-038); TASK-068 (Keep console, TEST-021 in the evidence run, a Keep merge refusal fixed) done (PROG-093); TASK-021 open only behind TASK-015. ADR-029 (notifications) accepted (FACT-063); TASK-022 split into TASK-069 to TASK-072, TASK-069 (protocol) and TASK-070 (the Keep wakes devices, `web-push` approved) done (PROG-095, PROG-096). TASK-071 (web) done, all 14 types in the evidence run (PROG-108, ADR-030). ADR-031 to ADR-034 accepted (FACT-072); TASK-074 (the Order's key per build) built (PROG-109); TASK-073 (payloads sealed at rest) and TASK-075 (one origin, strict headers, waiting updates) built (PROG-110, PROG-111); ADR-035 and ADR-036 accepted (FACT-075); TASK-077 (account deletion, retention by rule) done (PROG-112); TASK-076 copies backups off the host, shown with a stand-in bucket (PROG-113). TASK-024: threat model DOC-017 proposed, high risks in TASK-073 to TASK-079 (PROG-098); failed requests are logged without their query (PROG-099); the Keep limits requests (TASK-078), checks images (TASK-080, done) and backs up daily with its time recorded (TASK-076) (PROG-100 to PROG-102). An ended assist agreement reaches its Marshals again (PROG-085). Q-027: joins by Circle code can miss an open join mode. A removed member's device is not told (Q-030). TASK-014's roster search is built (TASK-053).
TASK-012 (gate) stays open for the evidence review, spec statuses and the r1 plan.
TASK-013, TASK-014 (r1): on the web, registration, phrase restore, sync with a Keep, profile editing, availability, both personas, the Order's craft list and the recovery bundle work (PROG-032 to PROG-044). The second device waits on Q-021 (PROG-045).

## Waiting on the owner

- Generate the real Order's key and grant the first Seneschal (ADR-032, DOC-019, PROG-115); name the backup bucket and its credentials (TASK-076). Record the installed PWA starting offline (TASK-006).
- Push `main` to github.com/premluz/gallants (remote set); Apple signing and a Firebase project
  (TASK-007); a mid-range phone run (TASK-008).

## Top risks

1. Astryx is in beta and web-only (FACT-003, FACT-004). Mitigation: EXP-001, EXP-002,
   pinned versions, composites behind `packages/ui`.
2. An own protocol (ADR-010) is the largest design bet. Mitigation: keep it small,
   property tests, EXP-003, review at TASK-012.
3. Personal data of vulnerable people from day one. Mitigation: SPEC-004, DOC-017 and
   its tasks before any real user.
4. Browser storage limits may undermine offline on the web. Mitigation: EXP-004, the
   mobile shell, recovery bundle.
5. "Cannot be shut down" needs governance and legal answers that code cannot give.
   Mitigation: decide before stage D1 (SPEC-006).
6. Web view performance on modest phones. Mitigation: EXP-002 measurements.

## Finding things

- By topic: `python3 tools/gmem.py search --tag area/dispatch`
- By ID: `python3 tools/gmem.py search --id REQ-085`
- For a task: `python3 tools/gmem.py task TASK-008`
- Everything: the generated index in `docs/memory/INDEX.md`
