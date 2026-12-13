---
id: ADR-035
type: adr
status: accepted
owner: architect
date: 2026-12-13
summary: A sealed Report keeps its reporter's key and a sealed Summons its Gallant's key in plain text beside the sealed payload, because the Keep finds its readers by them in SQL.
tags: [area/security, area/privacy, area/sync, phase/r1]
related: [ADR-031, ADR-009, ADR-021, ADR-022, REQ-042, REQ-043, TASK-073, DOC-017]
---

# ADR-035: Routing keys stay beside a sealed payload

## Status

Accepted on 2026-12-13 by the owner (FACT-075). Proposed the same day by Fable 5.2
while building TASK-073. It amends decision 3 of ADR-031 and corrects a sentence of
its context.

## Context

ADR-031 says the SQL that looks inside a payload reads only role grants and
memberships, which stay in plain text. That is wrong. Two lookups read a key inside a
restricted payload:

- `circlesNaming` and `names` find the Circles where a Report passed on names a
  persona as its `reporter` (ADR-022, decision 7), so that a reporter who is not a
  member can follow their own Report.
- The same two find where a Summons names a persona as its `gallant`, so that a
  Gallant of another Chapter can pull the scope they were summoned to (ADR-023).

Both run on every `hello` and on every pull, as indexed SQL. With the whole payload
sealed, as decision 3 of ADR-031 words it, they find nothing: a summoned Gallant and a
reporter lose their own events.

## Decision

1. **The stored form.** A sealed body keeps `payload` as an object holding only the
   routing key of its type, and adds `sealed: { key, nonce, text }`, which holds the
   whole payload, the routing key included. Types with no routing key store an empty
   object.
2. **The routing keys.** `reporter` in `report.submitted` and `gallant` in
   `summons.sent`, and nothing else. Each must be a 32-byte public key in hex; any
   other value is not kept in plain text.
3. **What a reader gets is unchanged.** The storage layer opens the sealed text and
   returns the event byte for byte as it was signed. The plain copy of a routing key is
   an index and is never served.
4. **Adding a routing key** needs a new ADR. The table lives in one place in the
   Keep's sealing code.

## What a copy of the database shows

Beside what ADR-031 already leaves in the header (type, scope, author, times): which
public key a passed-on Report names as reporter, and which public key a Summons names.
It does not show the need, the place, the contact or any text. A key is a pseudonym,
but a member's profile in the same database ties it to an alias, so a thief can learn
that a known member was summoned, and when. This is the same kind of fact the header's
`author` already gives.

## Options considered

- **A keyed hash of the routing key in its own column.** A copy of the database then
  shows no named key. It costs a schema change on both databases, a second secret or a
  second use of the payload key, and a re-index on every key rotation. Worth doing with
  REQ-043 in r2, when the operator is also kept from reading.
- **Opening every restricted row to look.** Turns two indexed lookups per request into
  a scan of each scope with one decryption per row.
- **Leaving these two types unsealed.** They hold the need and the place: the data
  REQ-042 is about.

## Consequences

- TASK-073 is built this way already, since the other reading of ADR-031 breaks
  reading for reporters and summoned Gallants. If this ADR is rejected, the keyed hash
  replaces the plain copy before TASK-073 closes.
- DOC-017's RISK-01 is reduced, not removed: the residue is the paragraph above.

## Validation

The Keep's intake, transfer and dispatch scenarios pass over sealed storage, and every
restricted row then holds no payload key in plain text except the routing key of its
type (`sealedScenarios.test.ts`).
