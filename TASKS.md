---
id: DOC-003
type: tasks
status: active
owner: prez
date: 2026-12-05
summary: The only place task status lives. Each task has dependencies, the requirements it implements and observable acceptance criteria.
tags: [area/process, phase/r0, phase/r1]
related: [PLAN-001, DOC-008]
---

# Tasks

Format and rules: DOC-008. Get one task's full context with
`python3 tools/gmem.py task <TASK-ID>`. Finished tasks beyond the ten newest are archived
automatically.

## Phase r0: foundations and experiments

### TASK-001: Create the project memory structure and tooling
- status: done
- phase: r0
- owner: architect
- depends: none
- implements: ADR-012, DOC-008
- acceptance:
  - [x] Instruction, state, handoff, tasks, progress, constitution, rules, tags, facts and questions files exist with valid front matter
  - [x] `tools/gmem.py` validates, indexes, searches, gives task context and archives
  - [x] Eight behavioral tests pass
  - [x] Strict validation of the repository reports zero errors
- evidence: PROG-001
- completed: 2026-12-05

### TASK-002: Write the full specification, decisions and first plan
- status: done
- phase: r0
- owner: architect
- depends: TASK-001
- implements: SPEC-001, PLAN-001
- acceptance:
  - [x] Every module in the owner's brief has a spec with numbered requirements and an offline section
  - [x] Every requirement names how it is verified
  - [x] Every architectural choice is an ADR with options, rationale and a validation path
  - [x] Astryx license and mobile support checked and recorded as facts with sources
  - [x] Strict validation reports zero errors
- evidence: PROG-002
- completed: 2026-12-05

### TASK-003: Owner review of proposals and open questions
- status: done
- phase: r0
- owner: prez
- depends: TASK-002
- implements: DOC-011, DOC-006, DOC-007
- acceptance:
  - [x] Each open question in DOC-011 is answered or its default is confirmed
  - [x] The constitution and glossary are accepted or amended
  - [x] The owner has said which proposed ADRs they already accept or want changed before experiments
- evidence: PROG-010
- completed: 2026-12-05

### TASK-004: Create the Git repository and continuous checks
- status: done
- phase: r0
- owner: architect
- depends: TASK-001
- implements: ADR-012
- acceptance:
  - [x] These files are committed to a repository named by the owner (Q-010), history starting from this structure
  - [x] A check runs `gmem.py validate --strict` and the tool tests on every change and fails the change on error
  - [x] FACT-009 is superseded by a fact naming the repository
- evidence: PROG-003
- completed: 2026-12-05

### TASK-005: Scaffold the monorepo
- status: done
- phase: r0
- owner: architect
- depends: TASK-004
- implements: SPEC-002, ADR-004, ADR-015
- acceptance:
  - [x] Workspace layout of SPEC-002 exists with lint, type check and a test runner wired to one command
  - [x] A trivial function in `packages/protocol` is imported and tested from `apps/web` and `apps/keep`
  - [x] Tool and dependency versions are pinned and their documentation check is recorded as a fact
- evidence: PROG-004
- completed: 2026-12-05

### TASK-006: Run EXP-001, Astryx app shell and theme
- status: in_progress
- phase: r0
- owner: opus
- depends: TASK-005
- implements: EXP-001, ADR-001, REQ-135, REQ-136, REQ-139, REQ-140
- acceptance:
  - [x] Three screens built only from Astryx components and tokens, in light, dark and high contrast, with screenshots
  - [ ] Installed PWA starts with the network off, with a recording
  - [x] Accessibility scan output attached and clean
  - [x] FACT-006 and FACT-010 confirmed or superseded; `AGENTS.md` unchanged by Astryx tooling
- evidence: PROG-007 (partial)
- note: Installability (Chromium reports no errors) and an offline start served by the
  service worker are recorded in a browser tab (PROG-007). Open: install the app and
  start it with the network off, recorded; a headless browser cannot install a PWA.

### TASK-007: Run EXP-002, the same bundle in a native shell
- status: in_progress
- phase: r0
- owner: opus
- depends: TASK-006
- implements: EXP-002, ADR-005, REQ-137
- acceptance:
  - [ ] The EXP-001 bundle runs on a real iOS and a real Android device with no screen code in `apps/mobile`
  - [ ] Secure key storage, native SQLite, background sync tick and push wake-up each demonstrated
  - [ ] Cold start and scroll measurements recorded against REQ-142
- evidence: PROG-008, PROG-009 (partial)
- note: The bundle runs unchanged on iOS simulators and an Android emulator; secure
  storage and SQLite persist (PROG-008); the background tick ran by OS schedule on
  Android and in the foreground on iOS (PROG-009). Open: real devices, the OS-triggered
  iOS tick, push wake-up (needs Apple signing and a Firebase project), measurements.

### TASK-008: Run EXP-003, protocol core
- status: blocked
- phase: r0
- owner: architect
- depends: TASK-005
- implements: EXP-003, ADR-002, ADR-003, ADR-009, ADR-011, REQ-020, REQ-022, REQ-023, REQ-024
- acceptance:
  - [ ] TEST-001, TEST-002 and TEST-003 pass as property tests in browser, Node.js and web view, with output
  - [x] Test vectors published in the repository
  - [ ] 10,000 events verify and reduce within the time stated in EXP-003, with numbers
  - [x] Cryptographic libraries listed with audit references in a new ADR
- evidence: PROG-005, PROG-006, PROG-028 (partial; verify missed the budget on one phone), PROG-029
- note: Node.js, Chromium and WebKit runs done (PROG-006). The phone page now runs the
  property tests too (PROG-029). Open: web view run (needs TASK-007), phone timing, Q-012.

### TASK-009: Run EXP-004, local store and offline sync
- status: in_progress
- phase: r0
- owner: agent (Opus 5.5); started before TASK-008 closed, by owner decision FACT-022
- depends: TASK-008
- implements: EXP-004, ADR-006, REQ-045, REQ-046, REQ-047, REQ-048, REQ-049
- acceptance:
  - [x] TEST-007, TEST-008 and TEST-009 pass against a containerized Keep with random network cuts (PROG-019)
  - [x] 50,000 events stored and queried in a browser (PROG-014, FACT-024)
  - [ ] Storage behavior per browser measured and recorded as facts
- evidence: PROG-012 to PROG-016, PROG-019 to PROG-022, PROG-028 (partial)

### TASK-010: Run EXP-005, Keep portability
- status: in_progress
- phase: r0
- owner: agent (Opus 5.5); started before TASK-009 closed, by owner decision FACT-031
- depends: TASK-009
- implements: EXP-005, ADR-007, ADR-008, REQ-055, REQ-056, REQ-057, REQ-058, REQ-059
- acceptance:
  - [x] Clean host to working Keep with one documented command, timed (PROG-024, FACT-033)
  - [x] Restore on a second host from backup with clients re-pushing the gap, timed (PROG-024)
  - [x] Client failover between two addresses demonstrated (PROG-024)
  - [x] Sizing and cost estimate recorded as a fact; Q-008 answered or narrowed (FACT-034, FACT-035)
- evidence: PROG-023, PROG-024, PROG-025 (all criteria met; closes when TASK-009 does)

### TASK-011: Run EXP-006, location matching
- status: in_progress
- phase: r0
- owner: agent (Opus 5.5); started before TASK-008 closed, by owner decision FACT-022
- depends: TASK-008
- implements: EXP-006, ADR-013, REQ-085, REQ-104
- acceptance:
  - [x] Cell matching in local SQLite and PostGIS agree within band tolerance on seeded data, with a report (PROG-018)
  - [x] Matching under one second on a phone, with numbers (PROG-028, FACT-037)
  - [x] No response contains a member position finer than a cell (PROG-017)
- evidence: PROG-017, PROG-018, PROG-028 (all criteria met; closes when TASK-008 does)

### TASK-012: Decision gate for the architecture
- status: todo
- phase: r0
- owner: architect
- depends: TASK-003, TASK-006, TASK-007, TASK-008, TASK-009, TASK-010, TASK-011
- implements: PLAN-001, Q-007
- acceptance:
  - [ ] Every proposed ADR is accepted, amended or superseded, citing experiment evidence
  - [ ] Spec statuses updated; REQ-002 checked for every module
  - [ ] A detailed r1 plan exists with tasks split to session size
  - [ ] State snapshot taken with `closeout --snapshot`
- note: The owner accepted every proposed ADR on 2026-12-06 without the evidence review
  (FACT-038). The first criterion stays open until each ADR cites its experiment evidence
  or is superseded.

## Phase r1: beta (outline; split into session-size tasks at TASK-012)

### TASK-013: Identity and onboarding
- status: in_progress
- phase: r1
- owner: agent (Fable 5.2); started before TASK-012 closed, by owner decision FACT-038
- depends: TASK-012
- implements: SPEC-004, REQ-030, REQ-031, REQ-032, REQ-033, REQ-065
- acceptance:
  - [ ] TEST-004, TEST-005 and TEST-012 pass end to end on web and both mobile shells
- note: Split to session size into TASK-028 to TASK-032; this task closes when they and TASK-033
  have and the three scenarios pass end to end.

### TASK-014: Profiles and skills
- status: in_progress
- phase: r1
- owner: agent (Fable 5.2); started before TASK-013 closed, as its web part is done and the rest waits for the mobile shell
- note: Slices done: TASK-035 (editing), TASK-036 (availability), TASK-037 (the named
  persona's profile; TEST-006 waits for Circles), TASK-038 (the craft list as events and
  the regulated mark). Still open: suggesting a craft and confirming a regulated one, the craft list as events (REQ-066, REQ-067), a map or place search
  (REQ-068), trust marks (REQ-071), roster search (REQ-072, needs TASK-015).
- depends: TASK-013
- implements: SPEC-007
- acceptance:
  - [ ] TEST-006 and TEST-027 pass; roster search works offline

### TASK-015: Circles and roles
- status: in_progress
- phase: r1
- owner: agent (Opus 5.5)
- depends: TASK-013
- implements: SPEC-012, SPEC-013
- acceptance:
  - [ ] TEST-019 and TEST-020 pass
- note: ADR-020 accepted (FACT-046). Split to session size into TASK-039 to TASK-042;
  this task closes when they have.

### TASK-016: Report form and Report log
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-015
- implements: SPEC-008, REQ-075, REQ-076, REQ-081, REQ-084
- acceptance:
  - [ ] TEST-013 passes, including the scripted flood

### TASK-017: Intake console and qualification
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-016
- implements: SPEC-008, REQ-077, REQ-078, REQ-082
- acceptance:
  - [ ] TEST-014 passes

### TASK-018: Dispatch console, Summons and Deeds
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-017, TASK-014
- implements: SPEC-009
- acceptance:
  - [ ] TEST-015, TEST-016 and TEST-026 pass

### TASK-019: The Chronicle
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-015
- implements: SPEC-010
- acceptance:
  - [ ] TEST-017 passes

### TASK-020: Quests and Musters
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-015
- implements: SPEC-011
- acceptance:
  - [ ] TEST-018 passes

### TASK-021: Admin and moderation consoles
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-015
- implements: SPEC-014
- acceptance:
  - [ ] TEST-021 passes

### TASK-022: Notifications
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-018, TASK-019, TASK-020
- implements: SPEC-016
- acceptance:
  - [ ] TEST-024 passes on web and both mobile shells

### TASK-023: Beta hardening and deployment
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-021, TASK-022, TASK-024
- implements: SPEC-006, REQ-006, REQ-017
- acceptance:
  - [ ] TEST-010, TEST-011, TEST-022, TEST-023 and TEST-025 pass on the production Keep
  - [ ] Load check at the REQ-006 scale and a log audit for personal data, with results
  - [ ] Restore drill completed inside the REQ-057 limits

### TASK-024: Threat model and data protection assessment
- status: todo
- phase: r1
- owner: architect
- depends: TASK-012
- implements: REQ-044, SPEC-004
- acceptance:
  - [ ] Threat model and impact assessment written, reviewed by the owner, and every high risk has an owner and a mitigation task

### TASK-025: Verify pushed events on every core of the Keep
- status: in_progress
- phase: r0
- owner: agent (Opus 5.5), by owner decision of 2026-12-06 (option 2 after PROG-025)
- depends: TASK-010
- implements: REQ-006
- acceptance:
  - [x] Signature verification of pushed events runs in worker threads, off the Keep's main thread (PROG-026)
  - [x] Verdicts from the workers match verification in the main thread, valid and tampered events alike (PROG-026)
  - [x] The REQ-006 load burst measured again and compared with FACT-035 (FACT-036)
- evidence: PROG-026 (all criteria met; closes when TASK-010 does)

### TASK-026: Verify pulled events on every core of the device
- status: in_progress
- phase: r0
- owner: agent (Opus 5.5), by owner decision of 2026-12-06
- depends: TASK-008
- implements: EXP-003, REQ-006
- acceptance:
  - [x] A device's store verifies pulled events on Web Workers, off the page's main thread (PROG-030)
  - [x] Verdicts from the workers match the page's, in order, valid and tampered alike, in Chromium and Firefox (PROG-030)
  - [ ] 10,000 events verify within 5 s on the phone that missed it with one core (FACT-037)
- evidence: PROG-030 (desktop only; the phone run is outstanding)
- note: The Keep's pool (TASK-025) and the device's share one implementation in the
  protocol package. The web app does not sync yet; it passes the pool to `LocalStore`
  when it does (r1).

### TASK-031: Vault in the mobile shell
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-028, TASK-007
- implements: REQ-030 (Keychain and Keystore), part of TASK-013
- acceptance:
  - [ ] The same vault interface keeps the root secret in Keychain on iOS and Keystore on Android across a restart

### TASK-032: Recovery bundle and a second device
- status: in_progress
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-029, TASK-030
- implements: REQ-032 (b), TEST-005, part of TASK-013
- acceptance:
  - [x] A passphrase-protected bundle on the Keep restores both personas and their history on a new device (PROG-043)
  - [ ] A second device is added by scanning a code from the first
  - [x] With neither phrase nor bundle the account cannot be restored, and the interface says so (PROG-043)
- note: ADR-018 accepted (FACT-043) and built (PROG-043); a new passphrase deletes the
  old bundle (PROG-044), retried after every sync (PROG-046). Still open for the bundle: the phone timing of the derivation.
  The second device: `qr` approved (FACT-044, PROG-045); waits on Q-021, a flaw in
  ADR-019's check number, then the owner's acceptance of ADR-019.

### TASK-035: Edit the coat of arms
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-030, TASK-034
- implements: REQ-066 (levels, from a stand-in list), REQ-068 (cell only), part of TASK-014
- acceptance:
  - [x] With the network off a member adds a craft with a level, gives one up and changes the area, and it is so after a reload (PROG-038)
  - [x] The edit is one signed event with only the changed fields, continuing the same profile (PROG-038)
  - [x] After a sync another device with the same keys shows the edited coat of arms (PROG-038)
  - [x] The editor passes the WCAG 2.2 AA scan and `astryx doctor` (PROG-038)
- evidence: PROG-038

### TASK-036: Availability on the coat of arms
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-035
- implements: REQ-069, part of TASK-014
- acceptance:
  - [x] With the network off a member turns "available now" on, sets "away until" and changes the weekly pattern, and it is so after a reload (PROG-039)
  - [x] Each switch is one action and one signed event with `role:marshal` visibility, continuing the same profile (PROG-039)
  - [x] After a sync another device with the same keys shows the same availability (PROG-039)
  - [x] The availability controls pass the WCAG 2.2 AA scan and `astryx doctor` (PROG-039)
- evidence: PROG-039
- note: Choices are in SPEC-007. Masked persona only. When "available now" lapses and
  what hours the parts of a day mean are open (Q-019).

### TASK-037: The named persona's coat of arms
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-036
- implements: REQ-070, REQ-033, part of REQ-034, part of TASK-014
- acceptance:
  - [x] With the network off a member gives a real name and gets a second coat of arms, kept after a reload; the first one is unchanged (PROG-040)
  - [x] Each persona's events are signed by its own key in its own scope, and no event or sync request of one carries the other's key (PROG-040)
  - [x] A sync sends each persona's events only in that persona's own session (PROG-040)
  - [x] After a sync a device restored from the phrase shows both coats of arms (PROG-040)
  - [x] The new screens pass the WCAG 2.2 AA scan and `astryx doctor` (PROG-040)
- evidence: PROG-040
- note: Choices are in SPEC-007 and SPEC-005. This is the part of REQ-070 that one
  device can show. TEST-006 itself (a second member watching data and traffic in a
  shared Circle) needs Circles (TASK-015) and is not run.

### TASK-038: The craft list as events
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-037
- implements: REQ-066 (the shared list), REQ-067 (the regulated mark), part of TASK-014
- acceptance:
  - [x] A craft set by a Seneschal in the Order's scope is reduced into the list; one set without that authority is not, in any arrival order (PROG-041)
  - [x] A device that has never met a Keep still offers the list bundled with the build, offline (PROG-041)
  - [x] After a sync a craft the Seneschal added can be picked, and a regulated craft shows as unconfirmed on the coat of arms (PROG-041)
  - [x] The screens pass the WCAG 2.2 AA scan and `astryx doctor` (PROG-041)
- evidence: PROG-041
- note: Choices are in SPEC-003 and SPEC-007. Not built: suggesting a craft, a
  Steward's confirmation of a regulated craft (needs TASK-015), any screen for a
  Seneschal to edit the list.

### TASK-039: Circles in the protocol
- status: done
- phase: r1
- owner: agent (Opus 5.5)
- depends: TASK-038
- implements: ADR-020 decisions 1 to 8, REQ-026, REQ-038, REQ-111, REQ-112, REQ-119, REQ-122, part of TASK-015
- acceptance:
  - [x] A Circle's events count only under its founding key and after a Seneschal's recognition, in any arrival order (PROG-048)
  - [x] Joining (open, by request, by invite), admitting, leaving and removing follow the membership machine; an invite admits once, before it expires, while its Steward holds the grant (PROG-048)
  - [x] A `gallant` grant counts only after two vouches; Warden, Marshal and Steward only for a named visor with Gallant status (PROG-048)
  - [x] Property tests show order independence with all of these mixed; vectors regenerated (PROG-048)
- evidence: PROG-048
- note: Details beyond ADR-020 are in SPEC-012 (a repeat join changes the visor; an
  invite carries the Steward's lamport). The Keep loads joins, vouches and the Charter
  for its checks but does not yet refuse unrecognized Circles (TASK-040).

### TASK-040: The Keep holds Circles
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-039
- implements: ADR-020 decisions 2, 9, 10, REQ-120, REQ-123, part of TASK-015
- acceptance:
  - [ ] The Keep refuses events in an unrecognized Circle and events by a revoked role holder
  - [ ] A reader gets only what its membership and roles admit, headers included; `hello` lists only its Circles

### TASK-041: Circles on the web
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-040
- implements: REQ-111, REQ-112, REQ-115, REQ-124, the web path of TEST-019, part of TASK-015
- acceptance:
  - [ ] Found a Chapter, invite by code offline, vouch twice, confirm an Accolade, grant and revoke a Marshal, see role holders, end to end against a local Keep
  - [ ] The screens pass the WCAG 2.2 AA scan and `astryx doctor`

### TASK-042: The permission matrix holds everywhere
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-041
- implements: TEST-020, REQ-120, REQ-121, part of TASK-015
- acceptance:
  - [ ] A generated test per matrix cell: the client hides the action, the Keep refuses the event and the read, a Keep administrator included
