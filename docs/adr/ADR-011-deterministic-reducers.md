---
id: ADR-011
type: adr
status: accepted
owner: architect
date: 2026-12-05
summary: Per-entity deterministic reducers (last-write-wins fields, sets, state machines) instead of a general CRDT library.
tags: [area/data-model, area/sync, phase/r0]
related: [SPEC-003, ADR-002]
---

# ADR-011: Deterministic reducers per entity type, not a general CRDT library

## Status

Accepted by the owner on 2026-12-06 (FACT-038), before the TASK-012 gate reviewed the
experiment evidence. The status before acceptance, kept for the record:

Proposed by the architect. Awaiting the owner (Q-007) and EXP-003.

## Context

Devices edit offline and sync later, so concurrent changes will happen. The data is
mostly records and workflows, not collaboratively edited documents.

## Decision

Each entity type has a reducer of one of four kinds, listed in the entity catalog of
SPEC-003: single writer; per-field last write wins; add and revoke sets; state machines
with a deterministic conflict rule (REQ-025). Order is lamport clock, then event ID.

## Options considered

A general CRDT library would merge anything automatically, but its merge of a workflow
(two Wardens deciding the same Report differently) is not something a human would accept;
the product needs to pick a winner and tell the loser. It would also bring its own storage
and encoding beside the signed log.

## Consequences

- Conflict behavior is explicit and testable per type, and must be shown in the interface.
- If collaborative long text appears later (shared notes), adopt a CRDT for that field
  only.

## Validation

EXP-003, TEST-003, TEST-026.
