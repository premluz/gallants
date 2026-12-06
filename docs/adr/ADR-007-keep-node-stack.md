---
id: ADR-007
type: adr
status: accepted
owner: architect
date: 2026-12-05
summary: A Keep is a Node.js service with PostgreSQL and PostGIS and an S3-compatible store, shipped as Docker Compose.
tags: [area/hosting, area/architecture, phase/r1]
related: [SPEC-002, SPEC-006, ADR-004, ADR-008]
---

# ADR-007: The Keep is a portable container stack

## Status

Accepted by the owner on 2026-12-06 (FACT-038), before the TASK-012 gate reviewed the
experiment evidence. The status before acceptance, kept for the record:

Proposed by the architect. Awaiting the owner (Q-007) and EXP-005.

## Context

A Keep must be easy to run, move and replace, by the project today and by Chapters later
(REQ-013, REQ-055, REQ-061).

## Decision

One Docker Compose stack: a Node.js service using the shared protocol core, PostgreSQL
with PostGIS for the event store, read models and location queries, an S3-compatible
object store for media, and a TLS proxy. No managed or proprietary cloud services
(REQ-015).

## Options considered

- Serverless functions and managed databases: cheap to start, but bind the project to one
  provider and cannot be handed to a Chapter to run.
- A single binary with embedded SQLite: attractive for local Keeps in r2; kept as a
  possible second packaging of the same service once the protocol is stable.

## Consequences

- Operations are the project's job: backups, upgrades, monitoring (SPEC-006).
- A lighter packaging for small local hardware is likely needed for REQ-051.

## Validation

EXP-005: bring up on a clean host with one command, restore on a second host from backup.
