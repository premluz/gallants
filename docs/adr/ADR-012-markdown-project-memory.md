---
id: ADR-012
type: adr
status: accepted
owner: prez
date: 2026-12-05
summary: Project memory is structured Markdown with stable IDs, tags, validation and automatic archiving. Required by the owner.
tags: [area/memory, area/process, phase/r0]
related: [DOC-008, DOC-001, DOC-012]
---

# ADR-012: Structured Markdown memory with tooling and automatic archiving

## Status

Accepted. The owner specified this structure and the anti-bloat rule on 2026-12-05
(FACT-008).

## Context

The product is built by agents across many sessions and two model families. Each session
starts without the previous one's context.

## Decision

Keep project memory as Markdown in the repository, with: one authoritative home per kind
of information; one instruction file (`AGENTS.md`, imported by `CLAUDE.md`); progressive
loading from a short state file; separate state, progress and handoff; stable IDs; front
matter and controlled tags; facts with provenance kept apart from proposals; tasks with
dependencies and acceptance criteria; a validation, index and search utility with tests;
and budgets with automatic archiving so that a small core is carried forward. The rules
are DOC-008. A read-only MCP layer is proposed in DOC-012 and not installed.

## Consequences

- Every session ends with `gmem.py closeout`; validation failures block the handoff.
- The tool is part of the product repository and is maintained like code.

## Validation

`tools/tests/test_gmem.py` (eight behavioral tests) and a clean strict validation, first
recorded in PROG-001.
