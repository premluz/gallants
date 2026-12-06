---
id: ADR-016
type: adr
status: accepted
owner: architect
date: 2026-12-05
summary: Ed25519, SHA-256 and HKDF come from the audited noble libraries; lists the constructions the protocol core builds from them.
tags: [area/security, area/identity, area/data-model, phase/r0]
related: [ADR-002, ADR-003, ADR-004, ADR-009, SPEC-003, TASK-008, FACT-013, Q-012]
---

# ADR-016: Cryptographic libraries and constructions

## Status

Accepted by the owner on 2026-12-06 (FACT-038), before the TASK-012 gate reviewed the
experiment evidence. The status before acceptance, kept for the record:

Proposed by the architect from EXP-003 (TASK-008). The owner approved installing the
libraries for the experiment on 2026-12-05; accepting this record is a separate step
(Q-007). The verification speed measured in PROG-005 leaves one part open: Q-012.

## Context

The protocol core hashes, signs and verifies every event and derives two persona keys
from one root secret (ADR-002, ADR-003). The project writes no cryptographic primitives.
The core must run unchanged in a browser, a web view and Node.js (REQ-011).

## Decision

Libraries, both pure TypeScript with no dependencies outside the pair:

| Library | Version | Used for | Audits listed in its README |
|---|---|---|---|
| `@noble/curves` | 2.4.0 | Ed25519 sign and verify | Trail of Bits, Aug 2026, at 2.3.0, scope everything; Cure53, Sep 2024, at 1.6.0, scope includes ed25519; Kudelski Security, Sep 2023; Trail of Bits, Feb 2023 |
| `@noble/hashes` | 2.4.0 | SHA-256, HKDF | Cure53, Jan 2022, at 1.0.0, scope everything except blake3, sha3-addons, sha1 and argon2 |

Constructions built from them, all in `packages/protocol/src/crypto.ts`:

1. Event ID: SHA-256 of the UTF-8 canonical header text.
2. Signature: Ed25519 over the 32 bytes of the event ID, verified strictly by RFC 8032
   (the library's `zip215: false`), so one event has one accepted signature everywhere.
3. Payload hash: SHA-256 of the UTF-8 canonical payload text. Every payload carries a
   128-bit random salt (ADR-009).
4. Persona keys: the Ed25519 seed is HKDF-SHA-256 of the 32-byte root secret, no salt,
   info `gallants/v1/persona/named` or `gallants/v1/persona/masked`, 32 bytes out.
5. Keys, IDs, hashes and signatures travel as lowercase hexadecimal text.

## Options considered

- Platform WebCrypto: native and, by the measurement in PROG-005, about nine times faster
  at checking signatures. Every call is asynchronous, which would make the whole core
  asynchronous, and Ed25519 support has to be confirmed in each target web view.
- libsodium compiled to WebAssembly: fast and audited; adds a binary to load before
  anything can be verified, and a second toolchain.
- Canonical JSON (RFC 8785) is not a cryptographic primitive and is implemented in the
  core, restricted to integer numbers, and checked by test vectors.

## Consequences

- The audits cover earlier versions than the ones pinned: 2.3.0 for curves, 1.0.0 for
  hashes. Upgrades are deliberate and re-checked (DOC-001, dependency rule).
- Verification in pure JavaScript is slower than the budget in EXP-003 (PROG-005). The
  recovery path in EXP-003 applies; see Q-012.
- A second implementation can check itself against `packages/protocol/vectors/v1.json`.

## Validation

TEST-001 to TEST-003 as property tests (PROG-005). Revisit at TASK-012 with the phone
measurement and the answer to Q-012.
