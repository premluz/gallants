---
id: ADR-003
type: adr
status: accepted
owner: architect
date: 2026-12-05
summary: Identity is a user-held root secret with two derived personas, named and masked.
tags: [area/identity, area/privacy, area/security, phase/r1]
related: [SPEC-004, ADR-002]
---

# ADR-003: User-held keys with a named and a masked persona

## Status

Accepted by the owner on 2026-12-06 (FACT-038), before the TASK-012 gate reviewed the
experiment evidence. The status before acceptance, kept for the record:

Proposed by the architect. Awaiting the owner (Q-007) and EXP-003, EXP-004.

## Context

Profiles must be able to be anonymous and also not anonymous. Identities must survive the
loss of any server (PRIN-003, PRIN-004).

## Options

1. Server accounts (email and password) with a "hide my name" flag. Simple; the server
   owns identity, and anonymity is a display setting that one bug or one operator undoes.
2. One user-held key per account, with a display flag. Portable; named and anonymous
   activity are still the same public key, so they are trivially linkable.
3. A user-held root secret from which two persona key pairs are derived. Portable, and
   the two personas are separate actors to everyone else.

## Decision

Option 3. Keys are generated on the device, stored in platform secure storage, and
recovered by phrase or by an encrypted bundle on the Keep (REQ-030 to REQ-035).

## Rationale

Unlinkability has to be structural to be believable. Deriving both personas from one
secret keeps recovery simple for the user: one phrase restores both.

## Consequences

- Losing all devices and recovery methods loses the account. The interface must be honest
  about this and make recovery setup hard to skip.
- In D0 the home Keep can still link personas through the bundle and connection metadata.
  Stated openly in SPEC-004 and reduced in r2.
- Trust (Accolades, Deeds) is per persona, so a masked persona starts with none.
- Sensitive roles and sensitive Calls require the named persona (REQ-039, REQ-122).

## Validation

EXP-003 (derivation and signing), EXP-002 (secure storage in the mobile shell), TEST-004
to TEST-006.
