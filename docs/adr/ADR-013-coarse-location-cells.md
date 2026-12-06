---
id: ADR-013
type: adr
status: accepted
owner: architect
date: 2026-12-05
summary: Members' locations are stored only as coarse geohash cells; matching and search work on cells.
tags: [area/privacy, area/search, area/dispatch, phase/r1]
related: [SPEC-004, SPEC-009, SPEC-011]
---

# ADR-013: Coarse location as geohash cells

## Status

Accepted by the owner on 2026-12-06 (FACT-038), before the TASK-012 gate reviewed the
experiment evidence. The status before acceptance, kept for the record:

Proposed by the architect. Awaiting the owner (Q-007) and EXP-006.

## Context

Matching and the projects grid need location. A helper network must not become a map of
where its members, many of them anonymous, live (PRIN-004).

## Decision

A profile stores a geohash cell of about 5 km and a travel radius, computed on the
device; the precise point is never sent. Reports, Calls and Musters carry precise points
under their own visibility rules. Distance for matching is measured between cells and
shown as bands. The same cell strings index the local SQLite store (prefix queries) and
the Keep (PostGIS for exact queries on items that have points).

## Options considered

Hexagonal grid systems give more uniform cells but need a library on every runtime;
geohash is a short string that needs none and is good enough at this precision. Revisit if
EXP-006 shows unacceptable distortion at the pilot's latitude.

## Consequences

- Matching is approximate at the edges of cells; ranking uses bands, not metres.
- In sparse areas a 5 km cell may still single someone out; Circles can choose a coarser
  size.

## Validation

EXP-006 and TEST-027.
