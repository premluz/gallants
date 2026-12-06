---
id: ADR-002
type: adr
status: accepted
owner: architect
date: 2026-12-05
summary: All state is derived from an append-only log of events signed by user-held keys.
tags: [area/architecture, area/data-model, area/decentralization, phase/r0]
related: [SPEC-002, SPEC-003, ADR-003, ADR-011]
---

# ADR-002: A signed, append-only event log is the source of truth

## Status

Accepted by the owner on 2026-12-06 (FACT-038), before the TASK-012 gate reviewed the
experiment evidence. The status before acceptance, kept for the record:

Proposed by the architect. Awaiting the owner (Q-007) and EXP-003.

## Context

The system must work offline, sync later, and be able to move from one server to many and
then to none (PRIN-002, PRIN-003). A conventional design, where a central database is the
truth and clients call an API, makes the server the single point of shutdown and makes
offline writes an afterthought.

## Options

1. Central database and REST API, with an offline cache added on. Fastest to build;
   cannot become decentralized without a rewrite and a migration of identities.
2. Signed event log, replicated per scope, with state derived by reducers. More design
   work up front; one model for one server, many servers and device-to-device.
3. A general peer-to-peer database product. Least code; ties the project to one young
   dependency and its sync and permission model.

## Decision

Option 2. Every change is an event signed by the acting persona. Events are grouped in
scopes. Clients and Keeps hold logs and derive read models (SPEC-003).

## Rationale

Signatures make data verifiable wherever it is stored, so any node can serve it and no
node has to be trusted for integrity. That one property is what later lets servers be
replaced, mirrored or removed. It also gives an audit trail, which dispatch and moderation
need anyway.

## Consequences

- Deletion needs a design: ADR-009.
- Concurrent edits need rules: ADR-011.
- Access control cannot rely on integrity alone; confidentiality is enforced by Keeps in
  r1 and by encryption in r2 (REQ-043).
- Reducers and schemas become the most important code and get property tests.

## Validation

EXP-003. Overturn this ADR if the envelope and reducers cannot pass TEST-001 to TEST-003
in all three runtimes within the experiment's time box.
