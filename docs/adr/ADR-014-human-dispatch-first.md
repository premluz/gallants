---
id: ADR-014
type: adr
status: accepted
owner: architect
date: 2026-12-05
summary: In the beta a Marshal decides every dispatch; the algorithm only ranks and explains. Automation comes in r3.
tags: [area/dispatch, area/product, phase/r1, phase/r3]
related: [SPEC-009, SPEC-013]
---

# ADR-014: Human dispatch first, algorithmic assistance later

## Status

Accepted by the owner on 2026-12-06 (FACT-038), before the TASK-012 gate reviewed the
experiment evidence. The status before acceptance, kept for the record:

Proposed by the architect, following the owner's brief that the dispatcher notifies
members and that this could later be algorithmic.

## Decision

In r1 the matching function filters, ranks and explains; a Marshal chooses whom to summon.
From r3, automatic Summons may be enabled per Call category by the owner and the Circle,
always marked as automatic and always overridable (REQ-094, PRIN-006).

## Rationale

Sending a stranger to a vulnerable person's home is a judgment with safety consequences.
Human decisions in the beta also produce the data needed to evaluate any later algorithm.

## Consequences

- Dispatch capacity is limited by Marshals; the console must make them fast.
- The matching function is pure and lives in the protocol core, so the same code serves
  the console now and automation later.

## Validation

TEST-015 and TEST-016.
