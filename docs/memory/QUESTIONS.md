---
id: DOC-011
type: questions
status: active
owner: prez
date: 2026-12-05
summary: Open questions for the owner, each with the default agents take until it is answered.
tags: [area/memory, area/product]
related: [DOC-008, DOC-002]
---

# Questions

An open question keeps its uncertainty visible. Each one states the default that work
proceeds on. To answer: record the answer in an ADR, fact or spec, then set
`status: answered`, `answered: <date>` and `resolution: <ID>`.

### Q-001: What should "internal communication" cover?
- status: open
- asked: 2026-12-05
- context: The brief mentions internal communication and then withdraws it.
- default: Beta has notifications, Summons and comment threads on Calls and Quests only. No
  direct messaging. Device-to-device exchange without internet is planned for phase r3.
  See SPEC-016.

### Q-002: In which country does the beta launch, and who is the legal operator?
- status: open
- asked: 2026-12-05
- context: Decides the data protection regime, hosting region and safeguarding duties.
- default: Design to GDPR standards and host in the EU. See SPEC-004 and SPEC-006.

### Q-003: Who may submit a report of someone needing help?
- status: open
- asked: 2026-12-05
- default: Anyone, through a public form with abuse limits, as well as signed-in members.
  See REQ-075.

### Q-004: How are Gallants verified before they are sent to vulnerable people?
- status: open
- asked: 2026-12-05
- default: Vouching inside a Circle (the Accolade) plus Steward approval; no identity
  documents in beta; Calls marked sensitive require a named, verified Gallant. See REQ-038.

### Q-005: Which languages must the beta support?
- status: open
- asked: 2026-12-05
- default: English and Polish, with all text externalized so more can be added. See REQ-141.

### Q-006: Is the knightly vocabulary in the glossary accepted?
- status: open
- asked: 2026-12-05
- default: Yes, as written in DOC-007, with plain names in code.

### Q-007: Does the owner accept the proposed architecture decisions?
- status: open
- asked: 2026-12-05
- context: ADR-002 to ADR-011, ADR-013 and ADR-014 are the architect's proposals.
- default: Experiments in PLAN-001 proceed under the proposals. Feature work waits for the
  decision gate in TASK-012.

### Q-008: Which hosting provider, budget and domain names?
- status: open
- asked: 2026-12-05
- default: Any EU provider of ordinary virtual servers; nothing provider-specific is used,
  so the choice can be made at TASK-010. See SPEC-006.

### Q-009: Is the beta invite-only, and where is the pilot area?
- status: open
- asked: 2026-12-05
- default: Invite-only, one pilot Chapter, opened wider after the first review.

### Q-010: Where should the Git repository live?
- status: open
- asked: 2026-12-05
- context: On 2026-12-05 the owner had a local repository created in the project folder
  (FACT-011). Still open: where the remote lives.
- default: A private GitHub repository created by the owner. Until then work is committed
  locally and checked by the pre-commit hook; a server-side check is added with the remote.

### Q-011: Is emergency escalation in scope?
- status: open
- asked: 2026-12-05
- context: Reports may describe emergencies the network cannot handle.
- default: No. Gallants is not an emergency service (PRIN-011); intake shows the local
  emergency number and Wardens can mark a report as referred. See REQ-079.

### Q-012: How should signature verification meet the time budget of EXP-003?
- status: open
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

### Q-013: Must the private key stay out of the web layer, and survive an uninstall?
- status: open
- asked: 2026-12-05
- context: EXP-002 expects a key that "is not readable from the web layer", but the
  protocol core signs in JavaScript (ADR-016), so the web layer must read the key to
  sign. Ed25519 is not offered by the iOS Secure Enclave. Measured in PROG-008: the iOS
  Keychain kept the stored value after an uninstall, Android removed it with the app.
  Decide at TASK-012 with SPEC-004 (privacy) and the recovery bundle.
- default: For r0 the key is held by the secure storage plugin and read into the web
  layer only to sign. Treat survival across an uninstall as unwanted: the app clears its
  Keychain items on the first launch after an install. Revisit native signing if a
  reviewed plugin offers Ed25519.
