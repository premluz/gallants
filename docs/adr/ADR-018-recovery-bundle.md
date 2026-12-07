---
id: ADR-018
type: adr
status: accepted
owner: architect
date: 2026-12-07
summary: The recovery bundle is the root secret sealed with AES-256-GCM under a scrypt key from a passphrase and a recovery name; the Keep finds it by a derived locator, with no account entry.
tags: [area/security, area/identity, area/privacy, phase/r1]
related: [ADR-003, ADR-016, ADR-017, SPEC-004, REQ-032, REQ-034, TASK-032, FACT-040, FACT-041, FACT-043, Q-020]
---

# ADR-018: The recovery bundle

## Status

Proposed by the architect on 2026-12-07 for TASK-032 and accepted by the owner the
same day (FACT-043). Adds to ADR-016; supersedes nothing.

## Context

REQ-032 (b) restores the root secret from an encrypted bundle on the home Keep,
protected by a passphrase with a memory-hard key derivation. The account is not an entry
in a server's user table (ADR-003), so a new device has no account name to ask for. The
Keep operator holds every bundle and can guess passphrases against them at leisure, and
so can anyone else who is able to download one. The project writes no cryptographic
primitives and adds no dependency without the owner.

## Decision

1. **What the member remembers.** A passphrase and a recovery name. The name is any
   text the member will not forget (the alias will do); it is not secret and is never
   sent to the Keep.
2. **Key derivation.** scrypt from `@noble/hashes` 2.4.0, already pinned by ADR-016 and
   inside its audit: N = 2^17, r = 8, p = 1, 64 bytes out (FACT-040). The password is the
   passphrase, normalized to Unicode NFKC. The salt is the text `gallants/v1/bundle`, a
   zero byte and the recovery name, normalized to NFKC, trimmed and lowercased.
3. **Three values from one derivation.** HKDF-SHA-256 (ADR-016) splits the 64 bytes by
   info text into: the locator (32 bytes, hex), the sealing key (32 bytes) and the seed
   of an Ed25519 bundle key.
4. **Sealing.** AES-256-GCM from the platform's WebCrypto, which the web vault already
   uses: a fresh 96-bit random nonce, the root secret as plaintext, and the format
   version and locator as additional data.
5. **On the Keep.** A bundle is stored under its locator together with the bundle
   key's public half. Reading needs only the locator. Writing, replacing and deleting
   need a signature by the bundle key over the new content. No persona session is used
   for any of it, so storing a bundle ties it to no persona. The Keep limits how often
   one address may ask for locators.
6. **Changing the passphrase or name** writes a new bundle and deletes the old one.
7. **The passphrase** must be at least 12 characters. The interface suggests several
   unrelated words and states that a weak passphrase can be guessed by whoever runs the
   Keep.
8. **The bundle holds only the root secret.** History returns by sync, as it does after
   a phrase restore (TASK-034).

## Options considered

- **Argon2id.** The first choice of the OWASP guidance (FACT-040). The copy in
  `@noble/hashes` is outside its audit, and its own documentation says it cannot be
  fast in JavaScript and suggests scrypt (FACT-041). A native or WebAssembly build
  would be a new dependency and a second toolchain. Rejected for now.
- **A random salt stored with the bundle, found by an account name.** The usual design.
  It needs a name the Keep can look up, which is a user table, and it lets anyone who
  knows a name download that bundle and attack it offline. Rejected.
- **A passkey (WebAuthn) instead of a passphrase.** Allowed by REQ-032. It ties
  recovery to one vendor's passkey sync and to a browser feature that must be checked
  in each web view. Left for a later ADR; the bundle format carries a version for it.
- **An authenticated key exchange with the Keep (OPAQUE).** Stops the offline attack
  by outsiders completely, but no audited implementation is in the project and the
  Keep operator would still hold what it needs to guess. Rejected for the beta.

## Consequences

- Guessing costs one scrypt run of 128 MiB per attempt and per recovery name. Someone
  who knows a member's name can prepare guesses for that member in advance, because
  the salt is not random. The Keep operator can attack every bundle it holds. A strong
  passphrase is the only defence, and the interface must say so.
- A member who forgets the recovery name is in the same position as one who forgets the
  passphrase. The recovery phrase remains the other way back.
- One derivation took 275 ms in Node.js on a laptop (FACT-041). The library is about
  five times slower than native code by its own account, and a modest phone will be
  slower still: it must be measured on a phone before release, and may need N = 2^16
  with p = 2, the next OWASP setting. The derivation runs in a worker with progress
  shown.
- In stage D0 the Keep can still tie a bundle to personas by address and timing when a
  device stores the bundle and syncs in the same minute (SPEC-004).
- WebCrypto is asynchronous. Only the bundle code uses it; the protocol core stays
  synchronous (ADR-016).

## Validation

Test vectors for the derivation and the bundle format in `packages/protocol/vectors`.
TEST-005, bundle path: a clean device with only the passphrase and the name regains
both personas and their history; a wrong passphrase finds nothing. A phone measurement
of the derivation, recorded as a fact.
