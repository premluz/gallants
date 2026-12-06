---
id: ADR-004
type: adr
status: accepted
owner: architect
date: 2026-12-05
summary: One TypeScript monorepo with a shared protocol core, instead of a Rust core.
tags: [area/architecture, area/process, phase/r0]
related: [SPEC-002, ADR-001, ADR-005]
---

# ADR-004: A TypeScript monorepo with one shared protocol core

## Status

Accepted by the owner on 2026-12-06 (FACT-038), before the TASK-012 gate reviewed the
experiment evidence. The status before acceptance, kept for the record:

Proposed by the architect. Replaces the coordinator's earlier suggestion of a shared Rust
core, which was a suggestion and not an owner decision.

## Context

The protocol core must run identically in the browser, the mobile shell and the Keep
(REQ-011). The interface is React (ADR-001). The builders are coding agents.

## Options

1. Rust core compiled to WebAssembly for clients and native for the Keep. Strong
   guarantees and performance; two languages, a WebAssembly boundary to cross for every
   call, slower iteration, and harder end-to-end debugging for agents.
2. TypeScript everywhere: the core is a pure package imported by web, shell and a Node.js
   Keep. One language, one toolchain, one test runner.

## Decision

Option 2, with these guards: the core is pure (no I/O, no clock, no randomness except
through injected functions); cryptography comes from audited libraries, never written
here; the envelope and sync API are specified in language-neutral documents and test
vectors, so a second implementation in another language remains possible.

## Rationale

The beta's risk is in getting the model right, not in raw performance. One language lets
the same property tests run in every runtime and lets any agent change any layer.

## Consequences

- If profiling later shows the core is a bottleneck on phones, hot paths can move to
  WebAssembly behind the same interface without changing the protocol.
- Test vectors must be maintained as a first-class artifact.

## Validation

EXP-003 measures signing, verification and reducing 10,000 events on a mid-range phone.
Revisit this ADR if a cold rebuild of local state exceeds five seconds.
