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
  the regulated mark). Still open: suggesting a craft (REQ-066), a map or place search (REQ-068). Confirming a
  regulated craft (REQ-067), trust marks (REQ-071) and roster search (REQ-072) are
  TASK-053's.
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
  - [x] TEST-019 and TEST-020 pass
- evidence: PROG-050, PROG-051
- note: ADR-020 accepted (FACT-046). Split to session size into TASK-039 to TASK-042;
  this task closes when they have. TEST-020 here means the actions built by then; the
  rest moved to TASK-016 to TASK-021 (FACT-047). Its own work is done; it stays open
  only until TASK-013 closes, and TASK-016 to TASK-021 may start meanwhile (FACT-047).

### TASK-016: Report form and Report log
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-015
- implements: SPEC-008, REQ-075, REQ-076, REQ-081, REQ-084
- note: ADR-021 accepted (FACT-048). Split to session size into TASK-043 to TASK-045;
  this task closes when they have.
- acceptance:
  - [ ] TEST-013 passes, including the scripted flood

### TASK-017: Intake console and qualification
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-016
- implements: SPEC-008, REQ-077, REQ-078, REQ-082
- note: ADR-022 accepted (FACT-050). Split to session size into TASK-046 to TASK-048;
  this task closes when they have.
- acceptance:
  - [ ] TEST-014 passes

### TASK-018: Dispatch console, Summons and Deeds
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-017, TASK-014
- implements: SPEC-009
- note: ADR-023 accepted (FACT-051). Split to session size into TASK-049 to TASK-055;
  this task closes when they have.
- acceptance:
  - [ ] TEST-015, TEST-016 and TEST-026 pass
  - [ ] TEST-020 cells for be_summoned pass in `apps/keep/src/matrix.test.ts` and the client (FACT-047)

### TASK-019: The Chronicle
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-015
- implements: SPEC-010
- note: ADR-025 accepted (FACT-054). Split to session size into TASK-056 to TASK-058;
  this task closes when they have.
- acceptance:
  - [ ] TEST-017 passes
  - [ ] TEST-020 cells for read_order_content (Q-024), post_in_circle, publish_circle_news pass in `apps/keep/src/matrix.test.ts` and the client (FACT-047)

### TASK-020: Quests and Musters
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-015
- implements: SPEC-011
- acceptance:
  - [ ] TEST-018 passes
  - [ ] TEST-020 cells for join_quests, propose_quest pass in `apps/keep/src/matrix.test.ts` and the client (FACT-047)

### TASK-021: Admin and moderation consoles
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-015
- implements: SPEC-014
- acceptance:
  - [ ] TEST-021 passes
  - [ ] TEST-020 cells for handle_flags, view_audit_log pass in `apps/keep/src/matrix.test.ts` and the client (FACT-047)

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

### TASK-044: The Keep takes Reports in
- status: in_progress
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-043
- implements: ADR-021 decisions 2, 7, 9 and 10, REQ-076, part of TASK-016
- acceptance:
  - [x] `GET /intake/chapters` lists the Chapters covering a cell with `intake` and `emergency`, without a session
  - [x] A Report from a non-member is refused without a valid stamp, with a spent or expired salt, over a rate limit, or when the Charter says `members`
  - [x] A creator outside the Circle pulls only their own Report's readable events, headers included; `hello` lists the scope
  - [ ] The stamp time on a phone is measured and recorded as a fact; a scripted flood is throttled
- evidence: PROG-055
- note: Open: the stamp time on a phone. Desktop rates are FACT-049 and the flood is
  throttled (PROG-055); a phone needs the owner (DOC-016). TASK-045 may start meanwhile.

### TASK-045: The Report form and the status link on the web
- status: in_progress
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-044
- implements: ADR-021 decisions 1, 4, 5 and 11, REQ-075, REQ-079, REQ-081, REQ-084, REQ-040, part of TASK-016
- acceptance:
  - [x] TEST-013 passes: a Visitor submits, sees the emergency notice and the sensitive-detail warning, and follows, adds to and withdraws the Report from the status link (PROG-057)
  - [x] A member writes a Report offline and it arrives once on sync (TEST-007's Report step) (PROG-058)
  - [x] No WCAG 2.2 AA violations on the form and the status page (PROG-058)
- evidence: PROG-056, PROG-057, PROG-058
- note: Every criterion is met; open only until TASK-044, which it depends on, closes
  with a phone's stamp time. Built in three slices. A member reports only to a Chapter they belong to, from
  that Chapter's page, and sees each Report's state there. Not built, and in no task
  yet: a member adding to or withdrawing a Report from the app, and a member's Report
  to another Chapter or to the Order (a stamp worked at sync, ADR-021 decision 11).

### TASK-047: The Keep takes transfers and serves reporters
- status: in_progress
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-046, TASK-044
- implements: ADR-022 decisions 7 and 8, part of TASK-017
- acceptance:
  - [x] A transferred Report's copy is admitted without a stamp when the original stands transferred to that scope by the same author; any other copy naming an origin pays as a Report from a non-member
  - [x] `hello` lists a scope to a key named as a reporter there, and that key is served the copy's `participants` steps and nothing else
  - [x] Matrix cells for `qualify_reports` pass in `apps/keep/src/matrix.test.ts` (FACT-047); the new steps' cells are in `qualification.test.ts`
  - [x] The scenarios pass on SQLite and PostgreSQL
- evidence: PROG-061
- note: Every criterion is met; open only until TASK-044, which it depends on, closes
  with a phone's stamp time.

### TASK-048: The intake console on the web
- status: in_progress
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-046, TASK-047, TASK-045
- implements: ADR-022 decisions 1, 2, 5, 6, 8, 10 and 11, REQ-077, REQ-078, REQ-082, part of TASK-017
- acceptance:
  - [x] TEST-014 passes in the evidence run: a Report routed to the covering Chapter, a duplicate flagged and merged, a correction and an assessment, qualification, and a Call whose log names the Report and the Warden
  - [x] A Warden works a Report offline and the steps arrive on sync
  - [x] The status link follows a transferred Report into its new Chapter
  - [x] No WCAG 2.2 AA violations on the console in the four appearances; client matrix cells for `qualify_reports` pass
- evidence: PROG-062
- note: Every criterion is met; open only until TASK-045, which it depends on, closes
  behind TASK-044. Not built and held by no task: passing a Report on from the console
  (the evidence run plays the Warden's transfer by script), the console for the Order's
  queue, and Reports written before a Warden's grant reaching that Warden (Q-028).

### TASK-049: Roster cards, Summons and Deeds in the protocol
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-046
- implements: ADR-023 decisions 1 to 4 and 8 to 14, part of TASK-018
- acceptance:
  - [x] A card is `profile.set` in a Circle's scope on the entity derived from the scope and the member's key, counted only from a standing member; `craft.confirmed` holds until redacted; a roster reducer joins cards, status, visor and confirmations
  - [x] `summons.sent` carries `summary` and `reply_by` and stands only for an open Call and a persona who may be summoned to it (Squire for non-sensitive; Gallant with the named visor for sensitive)
  - [x] At most the Call's `gallants` count of `summons.confirmed` stand, in protocol order; the rest are superseded; a decline after accepting frees the place
  - [x] `summons.note`, `summons.done`, `report.feedback`, `deed.recorded` (only for a done Summons) and `call.closed` (Summons to a closed Call refused) reduce as decided
  - [x] A Gallant is never shown a Call or another's Summons; a non-Marshal is never shown availability; property tests show the state independent of event order; vectors regenerated
- evidence: PROG-064

### TASK-050: Matching in the protocol
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-049
- implements: ADR-023 decisions 5 to 7, REQ-085, REQ-086, part of TASK-018
- acceptance:
  - [x] One pure function returns every member as a candidate with a score and its parts, or as excluded with the reason
  - [x] The hard filters and the ranking signals of decisions 6 and 7 each have a test; unconfirmed regulated crafts and masked personas are excluded from a sensitive Call
  - [x] 2,000 invented members are matched in under one second, measured in Node.js and recorded
- evidence: PROG-065

### TASK-051: The Keep enforces dispatch
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-049
- implements: ADR-023 decisions 1, 3, 8 to 14, ADR-024, part of TASK-018
- acceptance:
  - [x] ADR-024: a Marshal's device holds the one Call the Wardens hold, after one qualification and after two rival ones; the Keep refuses a `call.opened` whose qualification does not stand
  - [x] The Keep refuses a card from a non-member, a Summons naming a persona who may not be summoned, a confirmation or Deed from a non-Marshal, and a Summons to a closed Call
  - [x] TEST-020 cells for `be_summoned` and `dispatch_calls` pass in `apps/keep/src/matrix.test.ts` (FACT-047)
  - [x] A Gallant is served their own Summons and no Call; a member who is no Marshal is served no availability
  - [x] The scenarios pass on SQLite and PostgreSQL
- evidence: PROG-067
- note: the matrix test now covers 8 of 15 actions; 7 wait as `test.todo` cells.

### TASK-052: A change of standing restarts the scope's pull
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-046
- implements: ADR-023 decision 16
- acceptance:
  - [x] A device that reduces a grant, revocation, admission or removal naming its own persona drops that scope's cursor and pulls from the start; nothing is applied twice
  - [x] On a revocation the device deletes what it may no longer read
  - [x] In the evidence run a member made a Warden is shown the Reports written before the grant
- evidence: PROG-068
- note: a pull restarts at most once. A removed member's device is never served the
  removal, so it deletes nothing (Q-030).

### TASK-053: Cards and the roster on the web
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-049, TASK-051
- implements: ADR-023 decisions 1 to 4, REQ-072, REQ-115, part of TASK-018 and TASK-014
- acceptance:
  - [x] Joining a Circle and editing the profile write the card; leaving empties it; the profile has languages and a travel radius
  - [x] The Circle page lists members by name or alias with crafts and trust marks, filtered by craft, language and area, offline
  - [x] A Steward confirms a regulated craft and withdraws the confirmation
  - [x] No WCAG 2.2 AA violations on the roster in the four appearances
- evidence: PROG-069
- note: the card is the whole profile in every Circle; choosing per Circle what a card
  shows is not built and no task holds it. The radius and availability go to Marshals
  only, so the evidence run's Warden does not read them; unit tests cover that split.

### TASK-054: The dispatch console, Summons and Deeds on the web
- status: in_progress
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-050, TASK-051, TASK-053, TASK-048
- implements: ADR-023 decisions 5 to 14 and 17, REQ-085 to REQ-092, REQ-147, part of TASK-018
- acceptance:
  - [x] TEST-015 in a browser: 2,000 seeded members, a Call needing two crafts, ranked candidates with reasons in under one second, online and offline
  - [x] TEST-016 in the evidence run: three Summons; one accepted with a released contact, the address seen only after the confirmation; one declined; one expired with the next candidate proposed; notes both ways; the Deed recorded after feedback through the private link
  - [x] TEST-026 for Summons: three Gallants accept a Call needing one offline; every device shows the same one confirmed and the others superseded
  - [x] No WCAG 2.2 AA violations on the console and the Summons in the four appearances; client matrix cells for `be_summoned` and `dispatch_calls` pass
- evidence: PROG-070
- note: Every criterion is met; open only until TASK-048, which it depends on, closes
  (behind TASK-044's phone stamp time). Not built, held by no task yet: several
  Summons sent in one step, a mark on a Summons not yet sent to the Keep, a filter by
  travel radius. The placeholder Calls of the first shell (`callOffers.ts` and its
  fixtures) still show under a member's Summons; removing them is the owner's call.

### TASK-055: A Fellowship assists a Chapter
- status: in_progress
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-054
- implements: ADR-023 decision 15, REQ-117
- acceptance:
  - [ ] `assist.agreed` by the Fellowship's Steward lets the Chapter's Marshals be served the Fellowship's cards, memberships, grants, vouches and confirmations and nothing else
  - [x] A member of an assisting Fellowship is matched, summoned in the Chapter's scope and answers there
  - [x] Ending the agreement stops both
- evidence: PROG-071
- note: Built and demonstrated. The first criterion stays unchecked for one reason: the
  Keep also serves the Chapter's Marshal the Fellowship's Charter, because its join
  mode decides who is a member; Q-031 asks the owner to confirm that and the other
  encodings. The task also waits on TASK-054, which is open behind TASK-048. Not built:
  a Fellowship's name on the console or the Summons; deleting a lent roster from the
  device once the agreement ends (it is kept and no longer used).

### TASK-056: The Chronicle in the protocol
- status: in_progress
- phase: r1
- owner: agent (Opus 5.5)
- depends: TASK-015
- implements: ADR-025 decisions 1 to 8, part of TASK-019
- acceptance:
  - [ ] `post.published`, `post.edited`, `post.pinned`, `comment.added`, `comment.edited`, `reaction.set` and `notice.posted` have schemas; a Chronicle reducer applies the authority of decisions 2 to 8, Charter fields `squires_post` and `deed_notices` included
  - [ ] Redacting a post or comment leaves a tombstone; only the author edits; the last reaction per member and the last pin win in protocol order; property tests show the state independent of event order
  - [ ] The `members` audience is read only by members of the Order; `order` is unchanged; vectors regenerated

### TASK-057: The Keep holds the Chronicle
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-056
- implements: ADR-025 decisions 1, 2, 5, 8 and 9, part of TASK-019
- acceptance:
  - [ ] The Keep serves `members` only to members of the Order and refuses Chronicle events the reducer would skip
  - [ ] Images are uploaded by SHA-256, refused as `missing_media` when cited before upload, served only to a reader of an unredacted citing event, and dropped when nothing cites them
  - [ ] TEST-020 cells for read_order_content, post_in_circle and publish_circle_news pass in `apps/keep/src/matrix.test.ts`

### TASK-058: The Chronicle on the web
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-057
- implements: ADR-025 decisions 9 to 11, SPEC-010, part of TASK-019
- acceptance:
  - [ ] The feed merges the Order and the member's Circles, pinned first, with filters by Circle and kind; posting, editing, deleting, commenting and reacting work and queue offline
  - [ ] Images are re-encoded on the device with no location metadata; the composer warns on a phone number or address
  - [ ] The client hides the actions of the three TEST-020 cells by the same table; TEST-017 passes in the evidence run

