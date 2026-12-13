---
id: DOC-005
type: handoff
status: active
owner: architect
date: 2026-12-05
updated: 2026-12-13
summary: The next concrete action for whoever picks up the work, and what the last session left unfinished.
tags: [area/process, phase/r0]
related: [DOC-002, DOC-003]
---

# Handoff

Rewritten, not appended to, whenever the next action changes. Keep under 60 lines.

## Last session

2026-12-13, Fable 5.2: TASK-081 done, the founding key's command line (PROG-115, DOC-019). TASK-082 built and the gate waived (PROG-116, FACT-078); TASK-082 needs its screen seen in a browser. TASK-083 (a Warden passes a Report on) built (PROG-117); play it in the evidence run in place of the scripted transfer. TASK-084 (a member adds to or withdraws a Report) built (PROG-118), not seen in a browser. TASK-085 (the Order's queue) and TASK-086 (a Summons for every unfilled place) are built and committed at the owner's word (PROG-119, PROG-120, FACT-079); TASK-087 (a Marshal's filter by distance) and TASK-088 (a Summons not yet sent to the Keep is marked) built (PROG-121, PROG-122), neither seen in a browser: on a quiet machine run `pnpm run check` and see TEST-015 pass in the browser. Opus 5.5: TASK-031 built and shown on simulators (PROG-114). Fable 5.2: TASK-077 done and TASK-076 built with a stand-in bucket (PROG-112, PROG-113); TASK-073 and TASK-075 built (PROG-110, PROG-111). Before: TASK-071 done with all 14 types in a browser (PROG-097 to PROG-108); TASK-024's threat model DOC-017 proposed with TASK-073 to TASK-080 and Q-039 (PROG-098, FACT-066); TASK-079's first criterion, logs without queries (PROG-099); limits on the Keep, image checks, daily backups (PROG-100 to PROG-102). Earlier sessions: see the progress log and its archive.

## Next concrete action

1. Owner, five minutes, to finish TASK-006: build and `preview` `apps/web`, install the
   app from Chrome, stop the server, start the installed app and record it. Agents
   cannot install a PWA headless.
2. TASK-007 needs the owner: Apple signing and a Firebase project, then push, real
   devices, the iOS background tick and measurements (PROG-008, PROG-009).
3. Phone testing outstanding (DOC-016; one Android done, FACT-037, verify 7.1 s vs 5 s):
   restart `phone:serve` (new: redirect, property and pooled steps, PROG-029, PROG-030); rerun Android
   and record the model; an iPhone; other browsers; Part B on a device (web view for
   TASK-008); eviction over days (TASK-009); the stamp time for TASK-044 (FACT-049).
4. Owner: check CI on `main` (PROG-011).

Fresh clone: `git config core.hooksPath .githooks`, `pnpm install`; `pnpm run check` before commits.

## Can start without the owner

TASK-016 as ADR-021 (accepted, FACT-048): TASK-043 done (PROG-054); TASK-044 built, open only for a phone's stamp time (PROG-055, FACT-049); TASK-045 built, every criterion met, open until TASK-044 closes (PROG-056 to PROG-058; its note lists member Report work that no task holds yet); TASK-017 as ADR-022 (accepted, FACT-050): TASK-046 done (PROG-060); TASK-047 and TASK-048 built, every criterion met, open behind TASK-044 (PROG-061, PROG-062; TASK-048's note lists console work that no task holds yet); next TASK-018 as ADR-023 (accepted, FACT-051; it answers Q-026 and Q-028), split into TASK-049 to TASK-055: TASK-049 to TASK-053 (protocol, matching, the Keep, the pull restarted on a change of standing, cards and the roster on the web) done (PROG-064 to PROG-069); TASK-054 (dispatch console, Summons and Deeds on the web) built, every criterion met, open behind TASK-048 (PROG-070; its note lists dispatch work that no task holds yet); TASK-055 (a Fellowship assists) built, two of three criteria checked, the first waits on Q-031 (PROG-071); all of TASK-018 is now built; then TASK-019 to TASK-021, each with its matrix cells (FACT-047). TASK-019 as ADR-025 (accepted, FACT-054; it answers Q-024), split into TASK-056 to TASK-058: TASK-056 (protocol) done (PROG-073; Q-032 asks to confirm its encodings); TASK-057 (the Keep: `members` serving, refusals, the image store) done (PROG-074, PROG-075); TASK-058 (the web, TEST-017 in the evidence run) done (PROG-076 to PROG-078); TASK-019 has every criterion met, open behind TASK-015; Q-033 (who grants roles in the Order). TASK-059 (redaction erases payload bytes on the Keep and the device, ADR-009) done (PROG-079); backups and account deletion remain with TEST-025. TASK-020 as ADR-026 (accepted, FACT-056), split into TASK-060 to TASK-062: TASK-060 (protocol) and TASK-061 (the Keep) done (PROG-081, PROG-082; Q-034 asks to confirm the encodings); TASK-062 (web, TEST-018 and the Muster case of TEST-026 in the evidence run) done (PROG-083 to PROG-086); ADR-027 (a possible Muster place restarts the pull, FACT-057) answers Q-035; Q-036 answered, no radius (FACT-058); TASK-020 has every criterion met, open behind TASK-015. TASK-021 as ADR-028 (accepted, FACT-060), split into TASK-063 to TASK-067: TASK-063 (protocol) and TASK-064 (the Keep: refusals by sanction and clock, removal erasing bytes, `GET /audit`, `GET /keep/status`, matrix cells) done (PROG-088, PROG-089; the owner confirmed the encodings, FACT-061); TASK-065 (moderation on the web, client handle_flags cell) and TASK-066 (audit log, export, overview, view_audit_log cell) done (PROG-090, PROG-091; Q-038 asks who counts two overview figures); TASK-067 (Circle administration, settings, multi-use invites, the Order's queue) done (PROG-092); TASK-068 (the Keep console, TEST-021 in the evidence run; the Keep had refused every Report merge since TASK-064, fixed) done (PROG-093); TASK-021 has every criterion met, open behind TASK-015. TASK-022 (notifications): ADR-029 accepted (FACT-063), split into TASK-069 to TASK-072; TASK-069 (protocol table, audiences, derivation, clocked types) done (PROG-095); TASK-070 (the Keep wakes registered devices; `web-push` 4.0.0 approved, FACT-064, FACT-065) done (PROG-096); TASK-071 done: all 14 types listed in the evidence run, an awaited admission by ADR-030 (PROG-108); From DOC-017: TASK-080 done (PROG-101); TASK-078 has every criterion met, open behind TASK-024 (PROG-100, PROG-103, FACT-067); TASK-076's schedule and `last_backup` done (PROG-102), the rest needs a second provider; TASK-079's push host list done (PROG-107, FACT-068), its last criterion needs a release mobile build and a device (FACT-069). The evidence run passes again, twice in a row: headless Chromium drops some accepted notifications and the run redelivers the wake (PROG-104); `pnpm --filter @gallants/web run evidence:notices` runs TEST-024 alone. EXP-005 passes again (PROG-103). ADR-031 to ADR-034 accepted (FACT-072); TASK-074 built, every criterion met, open behind TASK-024 (PROG-109); ADR-035 and ADR-036 accepted (FACT-075); TASK-073 (payloads sealed at rest) and TASK-075 (one origin, strict headers, updates that wait) built, every criterion met (PROG-110, PROG-111); TASK-077 (account deletion, retention by rule) done (PROG-112); TASK-076 copies backups to an S3-compatible bucket and restores from it alone, shown with a stand-in (PROG-113). Stack drills: `exp005`, `test:backup`, `test:erasure`, `test:offsite`, `test:postgres`; `evidence:erasure` runs the deletion flow alone. Next for an agent: nothing in DOC-017 is left that needs no owner. The stack now serves the app at the site's root and the Keep under `/keep`; `evidence:update` runs the update flow alone. Build the web app with `run build` (development Order) or `run build:release` (needs `VITE_ORDER_ROOT_KEY`). Owner: generate the real Order's key with `order new-key` and grant the first Seneschal (ADR-032, DOC-019); name the bucket and give its credentials (TASK-076, DOC-018 section 5); look at RISK-04 again; TASK-072 has its plugin approved and needs Apple signing, Firebase and two devices (FACT-070, FACT-071). Run `pnpm run check` alone: two runs at once fail on timing (PROG-097). The roster's offline Craft filter fails in some full evidence runs and passes alone (PROG-093): find out why before trusting a single red run. Owner calls in PROG-050.
ADR-024 accepted (FACT-052; a Marshal reads the qualification) and built (PROG-067). Q-027: a join by Circle code can sort before the Charter and miss an open join mode.
TASK-032's second device waits on Q-021; `qr` is approved.

## Watch out

- Verifying 10,000 events: 9.3 s in Node.js, 2.6 to 3.9 s in desktop browsers, budget
  5 s on a phone (PROG-006). Do not verify on every rebuild.
- New machine: `pnpm exec playwright install chromium firefox webkit`; `colima start`.
- After protocol changes run `pnpm --filter @gallants/protocol run vectors`.
- Interface code: read DOC-015 first; never run `astryx init` (REQ-140). After a build,
  `pnpm --filter @gallants/web run evidence` refreshes `docs/evidence/exp-001/`.
- The service worker waits (FACT-074): an Astryx upgrade must pass the evidence run's header check.
- Shell: build web with `VITE_SHELL_SELFCHECK=1`, then `pnpm exec cap sync` in
  `apps/mobile`. Android needs `JAVA_HOME=/opt/homebrew/opt/openjdk@21`. Debug builds
  log plugin arguments, secrets included (PROG-008).
- ADRs were accepted ahead of TASK-012's evidence review (FACT-038).
- Use invented people and places in every fixture.

## Open questions touching the next tasks

Open: Q-039 (controller and legal basis, with a lawyer), Q-038 (two overview figures a Steward's device cannot count), Q-034 (the Quest encodings), Q-033 (who grants Herald and Steward in the Order), Q-032 (the Chronicle's encodings), Q-031 (the encodings of a Fellowship's assist; the Charter is served with a lent roster), Q-030 (a removed member's device is not told), Q-027 (joins by Circle code), Q-021 (ADR-019's check number), Q-019 (when "available now" lapses; hours of the day parts),
Q-015 (how devices notice a restored Keep). Q-012: verify once on arrival. Q-008: the host.
