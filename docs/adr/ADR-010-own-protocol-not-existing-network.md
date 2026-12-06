---
id: ADR-010
type: adr
status: accepted
owner: architect
date: 2026-12-05
summary: A small project-specific protocol in the beta instead of adopting Nostr, AT Protocol, Matrix or ActivityPub.
tags: [area/architecture, area/decentralization, phase/r0]
related: [SPEC-002, SPEC-003, ADR-002, ADR-008]
---

# ADR-010: A small own protocol now, with bridges left possible

## Status

Accepted by the owner on 2026-12-06 (FACT-038), before the TASK-012 gate reviewed the
experiment evidence. The status before acceptance, kept for the record:

Proposed by the architect. Awaiting the owner (Q-007). This is the decision most worth a
second opinion.

## Context

Open decentralized networks already exist. Adopting one could give resilience and
ecosystem at once.

## Assessment

These summaries are the architect's understanding and are not verified facts; confirm
against current documentation before relying on them.

| Candidate | Fit | Main obstacle for Gallants |
|---|---|---|
| Nostr | Signed events and relays match ADR-002 closely | Data is public by default; role-restricted intake data and workflow state machines are outside its mainstream use |
| AT Protocol | Portable identity and repositories | Built for public content; private and role-scoped data are not its core |
| Matrix | Federated, encrypted rooms | A messaging model; structured workflows, location search and offline-first clients would be built against the grain |
| ActivityPub | Mature federation | Server-held identity; no offline or client-side verification |

## Decision

Define a small envelope and sync protocol of our own (SPEC-003, SPEC-005), deliberately
close to the signed-event-and-relay shape so that public content (Order-wide Chronicle
posts, public Quests) could later be bridged to an open network. Do not put restricted
data on any public network.

## Rationale

The sensitive core of the product, Reports and Calls about vulnerable people, needs
confidentiality and workflow rules that none of the candidates gives directly. Owning a
small protocol is less risk than bending a large one.

## Consequences

- No ecosystem for free; the project carries the protocol.
- The protocol must stay small. Any addition needs a requirement.

## Validation

Review at the decision gate (TASK-012) with the evidence from EXP-003 and EXP-004.
