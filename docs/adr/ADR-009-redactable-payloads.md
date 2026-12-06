---
id: ADR-009
type: adr
status: accepted
owner: architect
date: 2026-12-05
summary: Events sign a header containing the payload hash, so payloads can be erased without breaking the log.
tags: [area/privacy, area/data-model, phase/r0]
related: [SPEC-003, SPEC-004, ADR-002]
---

# ADR-009: Detachable payloads make an append-only log erasable

## Status

Accepted by the owner on 2026-12-06 (FACT-038), before the TASK-012 gate reviewed the
experiment evidence. The status before acceptance, kept for the record:

Proposed by the architect. Awaiting the owner (Q-007) and EXP-003.

## Context

An append-only signed log (ADR-002) conflicts with the duty to erase personal data
(PRIN-001, REQ-041), and intake data is exactly the kind that must be erasable.

## Options

1. Never put personal data in events; keep it in a mutable side database. Simple erasure;
   the data then has no signature, no sync path and no offline story.
2. Encrypt each payload with its own key and destroy the key. Works, but key management
   for every event is heavy, and ciphertext of personal data stays replicated forever.
3. Sign a header that contains only the hash of the payload. The payload travels and is
   stored beside the header and can be deleted; the header still verifies.

## Decision

Option 3. A redaction is a signed event; nodes that honor it delete the payload bytes and
keep the header as a tombstone.

## Consequences

- Headers must contain no personal data: types, IDs, keys, clocks and hashes only.
- A low-entropy payload could be guessed from its hash, so each payload includes a random
  salt.
- A malicious node can keep a copy it already has. Erasure is enforceable on Keeps the
  Order runs and on honest clients; r2 encryption limits what other nodes ever see.

## Validation

EXP-003 and TEST-002, TEST-025.
