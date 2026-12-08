---
id: ADR-019
type: adr
status: proposed
owner: architect
date: 2026-12-07
summary: A second device is added offline by two scanned codes: the new device shows a one-time public key, the first device answers with the root secret sealed to it.
tags: [area/security, area/identity, area/offline, phase/r1]
related: [ADR-003, ADR-016, ADR-018, SPEC-004, REQ-032, TASK-032, FACT-042, Q-020, Q-021, FACT-044]
---

# ADR-019: Adding a second device by two codes

## Status

Proposed by the architect on 2026-12-07 for TASK-032. Not a decision until the owner
accepts it. Q-020 is answered: the `qr` library is approved (FACT-044). Step 4 has a
flaw (Q-021) that the architect must resolve before the owner accepts.

## Context

REQ-032 adds a second device "by scanning a code from the first". The plainest form, a
code that is the root secret, gives the account to anyone who photographs the screen.
The transfer should work with no network, like registration and phrase restore.

## Decision

1. The new device makes a one-time X25519 key pair (`@noble/curves`, pinned and audited
   under ADR-016) and shows the public key as a code.
2. The first device, after the member confirms, scans it and shows a second code: its
   own one-time public key and the root secret sealed with AES-256-GCM (WebCrypto)
   under a key from HKDF-SHA-256 over the X25519 shared secret.
3. The new device scans the second code, opens it, stores the root secret in its vault
   and discards the one-time keys. History returns by sync.
4. Both devices show the same six-digit check number, derived from the two public keys,
   and the member confirms they match before the first device shows its code. This
   catches a code swapped in by someone standing between the two screens.
5. Nothing passes through a Keep.

## Options considered

- **One code holding the root secret.** One scan, but a photograph of it is the
  account. Rejected.
- **A relay through the Keep, opened by one code.** Needs the network and shows the
  Keep that two devices belong together. Rejected.
- **Typing the recovery phrase on the new device.** Already works (TASK-029) and stays
  the fallback where a camera is missing or refused.

## Consequences

- Both devices need a camera and a screen. A desktop browser without a camera uses the
  recovery phrase or the bundle (ADR-018).
- A photograph of either code alone is useless. Someone who can show the first device
  their own code and read its answer gets the account, which is what the check number
  and the confirmation are for.
- Drawing and reading codes needs a library: no browser feature covers both on every
  target (FACT-042). That is a new dependency for the owner to approve (Q-020).

## Validation

TEST-005, second device path, on two real devices with the network off. A unit test
that a sealed answer opens only with the matching one-time key.
