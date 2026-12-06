---
id: ADR-017
type: adr
status: accepted
owner: architect
date: 2026-12-06
summary: The recovery phrase is the root secret written as 24 BIP-39 English words, encoded by the audited library @scure/bip39.
tags: [area/security, area/identity, phase/r1]
related: [ADR-003, ADR-016, SPEC-004, REQ-032, TASK-029, FACT-039, Q-017]
---

# ADR-017: The recovery phrase is BIP-39 over the root secret

## Status

Accepted by the owner on 2026-12-06: the owner approved the library in answer to Q-017
(FACT-039). Adds to ADR-016; supersedes nothing.

## Context

REQ-032 restores an account from a phrase shown once at registration. The root secret is
32 random bytes (ADR-003). People copy the phrase by hand, so it needs words and a
checksum that refuses most mistakes. The project writes no security components of its own.

## Decision

1. The phrase is the BIP-39 mnemonic of the root secret itself: 256 bits of entropy plus
   an 8-bit checksum, 24 words from the English list of 2,048.
2. Restoring reverses the encoding and yields the same root secret. BIP-39's seed
   derivation (PBKDF2 with an optional passphrase) is not used: nothing here is a wallet
   seed, and the persona keys keep their derivation from ADR-016.
3. The library is `@scure/bip39` 2.4.0, pinned exactly, in `packages/protocol`. Its only
   dependency is `@noble/hashes`, at the version ADR-016 already pins.
4. Input is trimmed, lowercased and split on any white space before decoding. A phrase
   that is not 24 words, has an unknown word or fails its checksum is refused.

## Options considered

1. A hand-written word encoding and list. A home-made security component; rejected.
2. Showing the secret as hexadecimal or Base32. No dependency, but 64 characters with no
   checksum are copied wrongly far more often.
3. BIP-39 through an audited library. Chosen: a standard people may know from elsewhere,
   with published test vectors.

## Consequences

- Only the English list is used. A phrase in the member's language (REQ-141 covers the
  interface) would need a second list and a rule for telling them apart; not decided.
- The phrase is the account. Anyone who reads it owns both personas, so the interface
  must show it once and never store or send it.
- An 8-bit checksum lets about one random wrong phrase in 256 through; it then restores
  an account with no history, which the restore flow must make visible.

## Validation

`packages/protocol/src/recovery.test.ts`: the published vector for 32 zero bytes, a
round-trip property over random secrets, and refusal of an unknown word, a failed
checksum and a short phrase, in Node.js, Chromium and WebKit (PROG-033).
