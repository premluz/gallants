---
id: ADR-008
type: adr
status: accepted
owner: architect
date: 2026-12-05
summary: Beta on one EU server; decentralize in measured stages D0 to D3 instead of starting peer-to-peer.
tags: [area/hosting, area/decentralization, phase/r1, phase/r2, phase/r3]
related: [SPEC-006, ADR-002, ADR-007, ADR-010]
---

# ADR-008: Start on one Keep, decentralize in stages D0 to D3

## Status

Accepted by the owner on 2026-12-06 (FACT-038), before the TASK-012 gate reviewed the
experiment evidence. The status before acceptance, kept for the record:

Proposed by the architect. Awaiting the owner (Q-007, Q-002, Q-008).

## Context

The owner asked where to host first and later, and for something that cannot be shut
down. Starting fully peer-to-peer would delay a usable beta and make moderation and
support very hard while the product is still being shaped.

## Decision

Host the beta as one Keep on one ordinary virtual server in the EU, with off-site
backups and two domains. Make the data model, identity and client decentralization-ready
from the first release (REQ-003). Then remove single points of failure in the stages
defined in SPEC-006: federation of Keeps (D1), local and hidden Keeps and store-free
installs (D2), optional Keeps and device-to-device exchange (D3).

## Rationale

Each stage is useful by itself and testable. The expensive properties to retrofit, user-held
identity and signed data, are in from the start; the rest is added topology.

## Consequences

- In D0 the operator and the provider can stop the service and can technically read the
  database. This is stated to beta users.
- Governance (who may run a Keep, how Keeps are removed, shared moderation) must be
  decided before D1.
- A provider and a legal operator must be chosen before launch.

## Validation

TEST-010 and TEST-011 for D0; TEST-028 and TEST-029 for D1 and D2.
