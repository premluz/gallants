---
id: ARC-QUESTIONS-2026
type: archive
status: archived
owner: gmem
date: 2026-12-05
summary: Archived questions for 2026. Not loaded by default; search with --include-archive.
tags: [area/memory]
related: []
---

# Archived questions, 2026

Moved here by `tools/gmem.py archive`. IDs stay valid. Do not edit.

### Q-001: What should "internal communication" cover?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- context: The brief mentions internal communication and then withdraws it.
- default: Beta has notifications, Summons and comment threads on Calls and Quests only. No
  direct messaging. Device-to-device exchange without internet is planned for phase r3.
  See SPEC-016.

### Q-002: In which country does the beta launch, and who is the legal operator?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- context: Decides the data protection regime, hosting region and safeguarding duties.
- default: Design to GDPR standards and host in the EU. See SPEC-004 and SPEC-006.

### Q-003: Who may submit a report of someone needing help?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- default: Anyone, through a public form with abuse limits, as well as signed-in members.
  See REQ-075.

### Q-004: How are Gallants verified before they are sent to vulnerable people?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- default: Vouching inside a Circle (the Accolade) plus Steward approval; no identity
  documents in beta; Calls marked sensitive require a named, verified Gallant. See REQ-038.

### Q-005: Which languages must the beta support?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- default: English and Polish, with all text externalized so more can be added. See REQ-141.

### Q-006: Is the knightly vocabulary in the glossary accepted?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- default: Yes, as written in DOC-007, with plain names in code.

### Q-007: Does the owner accept the proposed architecture decisions?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- context: ADR-002 to ADR-011, ADR-013 and ADR-014 are the architect's proposals.
- default: Experiments in PLAN-001 proceed under the proposals. Feature work waits for the
  decision gate in TASK-012.

### Q-008: Which hosting provider, budget and domain names?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- default: Any EU provider of ordinary virtual servers; nothing provider-specific is used,
  so the choice can be made at TASK-010. See SPEC-006.

### Q-009: Is the beta invite-only, and where is the pilot area?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- default: Invite-only, one pilot Chapter, opened wider after the first review.

### Q-010: Where should the Git repository live?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- context: On 2026-12-05 the owner had a local repository created in the project folder
  (FACT-011). Still open: where the remote lives.
- default: A private GitHub repository created by the owner. Until then work is committed
  locally and checked by the pre-commit hook; a server-side check is added with the remote.

### Q-011: Is emergency escalation in scope?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- context: Reports may describe emergencies the network cannot handle.
- default: No. Gallants is not an emergency service (PRIN-011); intake shows the local
  emergency number and Wardens can mark a report as referred. See REQ-079.

### Q-012: How should signature verification meet the time budget of EXP-003?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- context: Pure JavaScript verification of 10,000 events took about 9.3 s on a desktop
  processor against a budget of 5 s on a mid-range phone; reducing them took about 20 ms
  (PROG-005). The platform's own Ed25519 checked the same signatures in about 1 s but is
  asynchronous. In desktop Chromium and WebKit the same pure JavaScript took 2.6 to 3.9 s
  (PROG-006). Decide at TASK-012.
- default: Keep the synchronous core. Verify each event once, when it arrives, in a
  background worker, and store the result, so a cold rebuild of state reduces events
  without verifying them again. Measure on a phone before choosing anything heavier.
  The owner said on 2026-12-05 to proceed on best judgment, so work continues on this
  default; it is not yet a recorded decision.

