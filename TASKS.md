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
- status: cancelled
- completed: 2026-12-13
- phase: r0
- owner: architect
- depends: TASK-003, TASK-006, TASK-007, TASK-008, TASK-009, TASK-010, TASK-011
- implements: PLAN-001, Q-007
- acceptance:
  - [ ] Every proposed ADR is accepted, amended or superseded, citing experiment evidence
  - [ ] Spec statuses updated; REQ-002 checked for every module
  - [ ] A detailed r1 plan exists with tasks split to session size
  - [ ] State snapshot taken with `closeout --snapshot`
- note: Waived by the owner on 2026-12-13 (FACT-078): none of its criteria was met
  and it holds no task any more. The owner accepted every proposed ADR on 2026-12-06 without the evidence review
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
- status: in_progress
- phase: r1
- owner: Opus 5.5
- depends: TASK-015
- implements: SPEC-010
- note: ADR-025 accepted (FACT-054). Split to session size into TASK-056 to TASK-058,
  all done; every criterion met, open until TASK-015 closes. Q-033 asks who grants
  roles in the Order's scope.
- evidence: PROG-073 to PROG-078
- acceptance:
  - [x] TEST-017 passes
  - [x] TEST-020 cells for read_order_content (Q-024), post_in_circle, publish_circle_news pass in `apps/keep/src/matrix.test.ts` and the client (FACT-047)

### TASK-020: Quests and Musters
- status: in_progress
- phase: r1
- owner: Opus 5.5
- depends: TASK-015
- implements: SPEC-011
- note: ADR-026 accepted (FACT-056), widened by ADR-027 (FACT-057). Split to session
  size into TASK-060 to TASK-062, all done. The owner answered Q-036 with no radius
  (FACT-058), so TEST-018 passes in the evidence run. Every criterion met, open until
  TASK-015 closes. Q-034 asks to confirm the encodings.
- evidence: PROG-081 to PROG-087
- acceptance:
  - [x] TEST-018 passes
  - [x] TEST-020 cells for join_quests, propose_quest pass in `apps/keep/src/matrix.test.ts` and the client (FACT-047)

### TASK-021: Admin and moderation consoles
- status: in_progress
- phase: r1
- owner: Opus 5.5
- depends: TASK-015
- implements: SPEC-014
- note: ADR-028 accepted (FACT-060). Split to session size into TASK-063 to TASK-065.
  TASK-015 is open only behind TASK-013, and TASK-016 to TASK-021 may start (FACT-047).
  TASK-063 (protocol) and TASK-064 (the Keep) done; the owner confirmed the
  encodings (FACT-061). The web part is split into TASK-065 to TASK-068, all done.
  Every criterion met, open until TASK-015 closes; the Keep's cells moved to
  `matrixAudit.test.ts`. Q-038 asks who counts two overview figures.
- evidence: PROG-087 to PROG-093
- acceptance:
  - [x] TEST-021 passes
  - [x] TEST-020 cells for handle_flags, view_audit_log pass in `apps/keep/src/matrix.test.ts` and the client (FACT-047)

### TASK-022: Notifications
- status: in_progress
- phase: r1
- owner: unassigned
- depends: TASK-018, TASK-019, TASK-020
- implements: SPEC-016
- note: ADR-029 accepted (FACT-063). Split to session size into TASK-069 to TASK-072.
  TEST-024 on the shells waits for TASK-007's push and the owner's accounts.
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
- status: done
- completed: 2026-12-13
- phase: r1
- owner: architect
- depends: TASK-012
- implements: REQ-044, SPEC-004
- note: Started before TASK-012 closed, at the owner's word (FACT-066). DOC-017 is
  written and every high risk has an owner and a task (TASK-073 to TASK-079, TASK-031).
  The owner accepted it and answered Q-039 for the pilot (FACT-070). Every criterion
  met; closed when the owner waived TASK-012 (FACT-078).
- evidence: PROG-098, PROG-108
- acceptance:
  - [x] Threat model and impact assessment written, reviewed by the owner, and every high risk has an owner and a mitigation task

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
- status: in_progress
- phase: r1
- owner: unassigned
- depends: TASK-028, TASK-007
- implements: REQ-030 (Keychain and Keystore), part of TASK-013
- note: Built and shown on the iOS simulator and the Android emulator (PROG-114).
  Every criterion met; open behind TASK-007, whose real devices are the owner's.
- evidence: PROG-114
- acceptance:
  - [x] The same vault interface keeps the root secret in Keychain on iOS and Keystore on Android across a restart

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

### TASK-072: Notifications in the mobile shells
- status: todo
- phase: r1
- owner: unassigned
- depends: TASK-071, TASK-007
- implements: ADR-029 decisions 5 and 7, part of TASK-022
- note: The Capacitor push plugin is approved (FACT-070): `@capacitor/push-notifications`
  8.1.3 is the line for Capacitor 8 (FACT-071). Still needs the owner's Apple signing
  and Firebase project (TASK-007) and two real devices.
- acceptance:
  - [ ] TEST-024 on both mobile shells on real devices

### TASK-073: Restricted payloads encrypted at rest on the Keep
- status: done
- completed: 2026-12-13
- phase: r1
- owner: architect
- depends: TASK-024
- implements: REQ-042, RISK-01 of DOC-017
- note: ADR-031 is proposed (PROG-108): AES-256-GCM from Node's own crypto, a key file
  outside the database, rotation by re-sealing. Accepted (FACT-072). Built and
  demonstrated (PROG-110). ADR-035, which keeps two routing keys in plain text beside a sealed
  payload, is accepted (FACT-075). Every criterion met; open only until
  TASK-024 closes.
- evidence: PROG-110
- acceptance:
  - [x] An accepted ADR names the scheme and the key's home
  - [x] A dump of the database shows no `role` or `participants` payload in plain text, on SQLite and PostgreSQL (PROG-110)
  - [x] The restore drill of TEST-010 passes with the key supplied from outside (PROG-110)

### TASK-074: The Order's founding key is set per Order, not compiled in
- status: done
- completed: 2026-12-13
- phase: r1
- owner: architect
- depends: TASK-024
- implements: REQ-063, RISK-02 of DOC-017, answers Q-018
- note: Built by ADR-032, accepted (FACT-072). Every criterion met; closed with
  TASK-024 (FACT-078). The owner still generates the real Order's key.
- evidence: PROG-109
- acceptance:
  - [x] Q-018 answered in an ADR or fact
  - [x] A production build holds no development key, and a test fails the build if it does
  - [x] A device learns its Order's key as that answer says, and refuses an Order whose key differs

### TASK-075: The web app's origin is hardened and updates are safe
- status: done
- completed: 2026-12-13
- phase: r1
- owner: architect
- depends: TASK-024
- implements: REQ-136, RISK-03 of DOC-017, part of Q-016
- note: ADR-033 is proposed (PROG-108): one origin from the stack's proxy, a strict
  policy, updates by consent, and an answer to Q-016. Accepted (FACT-072). Built,
  every criterion met; closed with TASK-024 (FACT-078). Firefox and Safari were not run
  under the policy (PROG-111).
- evidence: PROG-111
- acceptance:
  - [x] The served app carries a Content-Security-Policy with no inline or remote script, HSTS, and no framing; checked in the evidence run
  - [x] An update waits for the member's consent or an idle start, as REQ-136 says
  - [x] Q-016 names what still holds against page script and what does not

### TASK-076: Backups run nightly, leave the host, and are recorded
- status: in_progress
- phase: r1
- owner: prez
- depends: TASK-010
- implements: REQ-056, REQ-057, RISK-04 of DOC-017
- note: Needs the owner's choice of a second provider and its credentials; the answer
  of 2026-12-13 chose none, as none had been recommended (FACT-070). Then accepted: an
  S3-compatible bucket at another company, with a copy tool in the backup image
  (FACT-072); the provider and its credentials are still the owner's to give. Built
  against settings and shown with a stand-in bucket outside the stack (PROG-113,
  FACT-076): the copy, removal after `BACKUP_KEEP_DAYS` (30) and a restore from the
  bucket alone. Every criterion met; open behind TASK-010, and no real bucket is set.
- evidence: PROG-102, PROG-103, PROG-113
- acceptance:
  - [x] The backup job runs on a schedule and writes `last_backup`, shown in the Keep console
  - [x] Each backup is copied to a second provider; old backups are removed after a stated period
  - [x] Restore from the off-site copy alone passes TEST-010

### TASK-078: The Keep limits what one client can ask of it
- status: done
- completed: 2026-12-13
- phase: r1
- owner: unassigned
- depends: TASK-024
- implements: REQ-006, REQ-076, RISK-05 of DOC-017
- note: Every criterion met; closed with TASK-024 (FACT-078). A criterion that refused
  Reports count toward the intake limits was dropped (FACT-067): TASK-044 decided, with a test, that a refused Report counts against no
  one, and the limit per address now brakes such a flood. The single-machine load
  script will be throttled unless `KEEP_REQUESTS_PER_ADDRESS` and
  `KEEP_SIGN_INS_PER_ADDRESS` are raised.
- evidence: PROG-100, PROG-103
- acceptance:
  - [x] Sign-in challenges are capped; `hello`, `pull`, `push`, `media` and bundle writes are limited per address and per session; open subscriptions are capped
  - [x] A flood test shows a member's sync still completing while a stranger floods

### TASK-079: Logs carry no personal data and push endpoints are checked
- status: in_progress
- phase: r1
- owner: unassigned
- depends: TASK-024
- implements: REQ-017, RISK-06 of DOC-017, part of TASK-023
- note: The list of push services is built from the vendors' pages (FACT-068). The
  third criterion is open: Capacitor logs nothing in a release build, but the SQLite
  plugin logs without asking the build (FACT-069). It needs a release build that
  strips those calls and a device to read its log.
- evidence: PROG-099, PROG-107
- acceptance:
  - [x] A failed request is logged by method, path and status, never its query; a test holds a locator and a cell out of the log
  - [x] A push endpoint must belong to a listed push service or it is refused
  - [ ] Release mobile builds do not log plugin arguments

### TASK-081: The founding key grants and revokes roles in the Order from a command line
- status: done
- completed: 2026-12-13
- phase: r1
- owner: unassigned
- depends: TASK-074
- implements: REQ-119, decision 5 of ADR-032, RISK-02 of DOC-017
- note: Only the founding key may grant in the Order's scope, and only test scripts
  signed such grants, with the published test keys. The key stays on a machine with no
  network: it signs a file there, and another machine sends the file. Shown against
  a test Keep, not yet with the real key or a production Keep. The Keep tab
  shows a member the persona code to hand over (TASK-082).
- evidence: PROG-115
- acceptance:
  - [x] A new founding key is written to a file only its owner can read, and only its public half is printed
  - [x] A grant signed without a network is sent to a Keep by a machine that never holds the key, and the grantee can then use the Keep console
  - [x] A revocation made the same way ends that; a file signed by any other key is refused
  - [x] The steps are in a runbook (DOC-019)

### TASK-082: The Keep tab shows the persona code to someone who is not a Seneschal
- status: in_progress
- phase: r1
- owner: unassigned
- depends: TASK-068
- implements: REQ-119, decision 5 of ADR-032
- note: The founding key grants a Seneschal to a persona code (DOC-019), which a
  member could read only on a Circle's page. The named persona's code is shown, read
  from the device, so it shows offline. Built; the service is tested, the screen has
  not been seen in a browser (PROG-116).
- evidence: PROG-116
- acceptance:
  - [ ] Someone without `manage_order` sees their named persona's code on the Keep tab

### TASK-083: A Warden passes a Report on to another Chapter from the intake console
- status: in_progress
- phase: r1
- owner: unassigned
- depends: TASK-048
- implements: ADR-022 decision 7, REQ-114, part of TASK-017
- note: Named in TASK-048's note as built by no task; taken at the owner's word
  (FACT-078). The Warden names the receiving Chapter by its Circle code, which works
  offline. A code the Order does not recognize as a Chapter is refused on the device:
  a Report that stands `transferred` with a copy no Keep takes would be lost. Built
  (PROG-117): the service and the sync rule are tested; the console's step has not
  been used in a browser, so the first criterion is open. The copy carries the form
  as assessed, without the Wardens' marks and note.
- evidence: PROG-117
- acceptance:
  - [ ] A Warden passes a Report on from the console; the device writes `report.transferred` and the copy naming the reporter
  - [x] A code that is not a recognized Chapter, or the Report's own Chapter, is refused before anything is written
  - [x] A sync sends the copy to the receiving Chapter, which the Warden did not join

### TASK-084: A member adds to or withdraws their own Report from the Chapter's page
- status: in_progress
- phase: r1
- owner: unassigned
- depends: TASK-045
- implements: ADR-021 decision 8, REQ-075, REQ-081, part of TASK-016
- note: Named in TASK-045's note as built by no task; taken at the owner's word
  (FACT-078). Until now only a Visitor with a status link could answer a Warden's
  question or withdraw; a member saw one line per Report. Built (PROG-118): the
  service is tested; the page has not been opened in a browser, so the first
  criterion is open.
- evidence: PROG-118
- acceptance:
  - [ ] A member opens their own Report on the Chapter's page and reads its log, a Warden's question included
  - [x] Information they add moves a Report that needs it back to review; a withdrawal ends it; both are kept on the device first
  - [x] Another member's Report cannot be added to or withdrawn

### TASK-085: A Warden of the Order works the Order's queue of Reports
- status: in_progress
- phase: r1
- owner: unassigned
- depends: TASK-083
- implements: ADR-022 decision 9, REQ-114, part of TASK-017
- note: Named in TASK-048's note as built by no task; taken at the owner's word
  (FACT-078). A Report for an area no Chapter covers goes to the Order's scope, and no
  screen read it. A Warden of the Order is granted by the founding key (DOC-019).
  Built (PROG-119), committed at the owner's word before a full run was green
  (FACT-079): the service and the store view are tested; the
  queue has not been opened in a browser, so the first criterion is open. The Keep
  already took a Warden's steps in the Order (`qualification.test.ts`).
- evidence: PROG-119
- acceptance:
  - [ ] A holder of `warden` in the Order sees the Order's Reports on the Circles tab; nobody else does
  - [x] They review, ask, refer, reject and pass a Report on to a Chapter, each step citing their grant in the Order; no step qualifies

### TASK-086: A Marshal summons for every unfilled place of a Call in one step
- status: in_progress
- phase: r1
- owner: unassigned
- depends: TASK-054
- implements: REQ-088, REQ-090, part of TASK-018
- note: Named in TASK-054's note as built by no task; taken at the owner's word
  (FACT-078). Built, uncommitted (PROG-120): the rule is tested, the button has not
  been used in a browser. Of that note's other two, the filter by distance follows
  at the owner's word (FACT-079) and the mark on a Summons not yet sent is unbuilt.
  Committed at the owner's word before a full run was green (FACT-079).
- evidence: PROG-120
- acceptance:
  - [x] A Summons holds a place of its Call until it is declined, withdrawn or left unanswered past its reply time
  - [ ] On a Call with two or more such places free, one tap sends a Summons to each of the first candidates

### TASK-087: A Marshal filters the candidates of a Call by distance
- status: in_progress
- phase: r1
- owner: unassigned
- depends: TASK-054
- implements: REQ-086, part of TASK-018
- note: Named in TASK-054's note as "a filter by travel radius"; wanted by the owner
  (FACT-079). A member's own travel radius already leaves out whoever the Call is
  beyond. This is the Marshal's side: how far from the Call's area to look, in
  SPEC-009's three bands between coarse cells. It reads the device's roster, so it
  works offline. Built (PROG-121); the filter has not been used in a browser.
- evidence: PROG-121
- acceptance:
  - [x] The filter keeps the ranked order and only candidates no further than the band chosen
  - [ ] The dispatch console offers the three choices, says how many candidates it leaves out, and "Summon the first n" follows it

### TASK-088: A Summons that has not reached the Keep yet is marked
- status: in_progress
- phase: r1
- owner: unassigned
- depends: TASK-054
- implements: PRIN-002, part of TASK-018
- note: The last item named in TASK-054's note. A Marshal who summons offline sees the
  Summons at once; until the device has synced, the Gallant has not been asked. The
  list says so, from the device's own outbox. Built (PROG-122); the mark has not been
  seen in a browser.
- evidence: PROG-122
- acceptance:
  - [x] The store names the entities of a scope whose events still wait for the Keep
  - [x] A Summons is marked while any of its events waits, and no longer once the Keep has them
  - [ ] The dispatch console shows the mark on the Summons
