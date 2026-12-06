---
id: ADR-006
type: adr
status: accepted
owner: architect
date: 2026-12-05
summary: Every client keeps its scopes in a local SQLite database and syncs through an outbox.
tags: [area/sync, area/offline, area/architecture, phase/r0, phase/r1]
related: [SPEC-005, ADR-002, ADR-005]
---

# ADR-006: Local-first clients on SQLite with an outbox

## Status

Accepted by the owner on 2026-12-06 (FACT-038), before the TASK-012 gate reviewed the
experiment evidence. The status before acceptance, kept for the record:

Proposed by the architect. Awaiting the owner (Q-007) and EXP-004.

## Context

Clients must read and write with no connection (PRIN-002) and run location and roster
queries offline (REQ-085, REQ-104).

## Options

1. Browser key-value storage (IndexedDB) with hand-written indexes. Available everywhere;
   weak querying, and different code from the mobile shell.
2. SQLite on every client: a WebAssembly build on the browser's private file system, and
   native SQLite in the shell, behind one storage interface.
3. A sync-engine product that owns storage and replication. Less code; its replication
   and permission model would replace the signed log of ADR-002.

## Decision

Option 2, with the sync protocol of SPEC-005 written by the project.

## Rationale

The same SQL runs on device and, in spirit, on the Keep, so matching and search behave
alike online and offline. The outbox pattern is simple to reason about and test.

## Consequences

- The WebAssembly module adds to first load; it is cached (REQ-142).
- Browser storage can be evicted; mitigated by persistence requests, the mobile shell and
  recovery (REQ-052).
- Schema migrations of the local read models must be rebuildable from the log.

## Validation

EXP-004: offline writes, restart, sync, interruption, and measured storage behavior in
current browsers. Overturn if the browser build cannot hold and query 50,000 events
reliably.
