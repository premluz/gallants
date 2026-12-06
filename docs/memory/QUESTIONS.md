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

### Q-013: Must the private key stay out of the web layer, and survive an uninstall?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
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

### Q-014: How should a PostgreSQL with PostGIS be provided for EXP-004 and EXP-006?
- status: answered
- answered: 2026-12-05
- resolution: FACT-027
- asked: 2026-12-05
- context: TASK-011 must compare local cell matching with PostGIS, and TASK-009 needs a
  containerized Keep. The build machine has no container runtime and no PostgreSQL.
  Options: install Docker Desktop or Colima (also needed for TASK-010), or install
  PostgreSQL and PostGIS with Homebrew for the comparison only.
- default: Until answered, local matching is compared with exact distances to the true
  points of the seeded data (PROG-017); the PostGIS criterion stays unchecked.

### Q-015: How does a device notice that a Keep was restored and lacks its events?
- status: open
- asked: 2026-12-06
- context: REQ-058 says devices refill a restored Keep by re-pushing what it lacks, but
  SPEC-005 does not say how a device learns that. A cursor check alone misses events a
  device pushed after its last pull. Needed for TASK-010 (EXP-005). A protocol question
  for the architect and the owner.
- default: Each Keep database has a random lineage, returned with every pull and
  replaced by every restore. A device that sees a Keep's lineage change re-queues every
  accepted event of the scopes it syncs (the Keep de-duplicates), drops its cursors for
  that Keep and pulls from the start. Implemented for EXP-005 only (TASK-010); cost
  grows with the events a device holds, which TASK-012 should weigh.

