---
id: SPEC-004
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: User-held keys, named and masked personas, recovery, verification of Gallants, coarse location, erasure, and the threat model.
tags: [area/identity, area/privacy, area/security, phase/r1, phase/r2]
related: [ADR-003, ADR-009, ADR-013, SPEC-003, SPEC-007, SPEC-013]
---

# SPEC-004: Identity, anonymity and privacy

The owner's requirement: profiles can be anonymized, and can also be not anonymized.

## Model

```
Account (a root secret held by the user, never an entry in a server's user table)
  |-- named persona   (visor up):   real name, may be verified, key K1
  |-- masked persona  (visor down): alias and generated crest, key K2
  `-- device keys: each device holds the root secret in the platform's secure storage
```

- A persona is a key pair derived from the root secret. Personas are the actors in events.
- Other members cannot link a person's named and masked personas.
- A member chooses, per Circle, which persona they act as. Some actions require the named
  persona (REQ-039).
- In the beta the home Keep can link a member's personas, because it stores the recovery
  bundle and sees connections. This is a stated limitation of stage D0, removed in r2
  (REQ-043).

## What others see

| Viewer | Masked persona | Named persona |
|---|---|---|
| Members of a shared Circle | Alias, crest, crafts, coarse area, trust marks | Name, photo, crafts, coarse area, trust marks |
| Marshal matching a Call | The same, plus availability and distance band | The same, plus availability and distance band |
| Marshal after the Gallant accepts a Summons | The contact details the Gallant chose to release for that Call | The same |
| Person in need or reporter | First name or alias and what the Marshal shares | The same |
| Steward | Membership record, role history, flags | The same |
| Keep operator in D0 | Everything stored on that Keep | Everything stored on that Keep |

## Requirements

### REQ-030: Keys are generated and held on the user's device
The root secret is created on the device at registration and stored in the platform's
secure storage (non-extractable WebCrypto wrapping in browsers, Keychain or Keystore in the
mobile shell). Private keys never leave the device unencrypted. Phase r1. Must. Verified by
TEST-004.

### REQ-031: Registration needs no personal data
A member can register with nothing but an alias. Email or phone is optional and used only
for recovery notices and notifications. Phase r1. Must. Verified by TEST-012.

### REQ-032: Recovery and additional devices
The root secret can be restored through (a) a recovery phrase shown once at registration
and (b) an encrypted recovery bundle on the home Keep, protected by a passphrase with a
memory-hard key derivation or by a passkey. A second device is added by scanning a code
from the first. Losing every device and every recovery method loses the account; the
interface says so plainly. Phase r1. Must. Verified by TEST-005.

Added in TASK-032 (the bundle of ADR-018):

- A device remembers the locator and bundle key of its current bundle, sealed in its
  vault beside the root secret. They let it replace or delete that bundle, never open
  it. A device restored from a bundle takes that bundle as its current one.
- Storing under a new passphrase or name deletes the replaced bundle. A delete the Keep
  could not be reached for stays on the device and is sent again after every sync with
  the Keep and with the next store; the interface says the old bundle still exists.
- A device restored from the phrase knows no bundle, so a bundle stored from another
  device stays until it is replaced from a device that knows it.

### REQ-033: Two personas per account
An account has one named and one masked persona, each with its own key pair, profile and
trust history. Phase r1. Must. Verified by TEST-006.

### REQ-034: Personas are unlinkable to other members
No event, API response, timing display or interface element lets another member conclude
that two personas belong to one person. Device and network identifiers are not exposed to
other members. Phase r1. Must. Verified by TEST-006.

### REQ-035: The visor is chosen per Circle and shown clearly
On joining a Circle a member chooses which persona to use there, can see at all times which
persona is active, and cannot post as both in the same Circle. Phase r1. Must. Verified by
TEST-006.

### REQ-036: Location is coarse by default
A profile stores an area as a geohash cell of about 5 km (ADR-013), never a home address.
Precise coordinates exist only on Reports, Calls and Musters, and are visible according to
their visibility rules. Phase r1. Must. Verified by TEST-027.

### REQ-037: Contact details are released by consent, per Call
Phone numbers and other contact details are stored with `participants` visibility. A
Gallant's details reach a Marshal only when the Gallant accepts a Summons and confirms what
to release. Phase r1. Must. Verified by TEST-016.

### REQ-038: The Accolade: verification by vouching
A Squire becomes a Gallant in a Circle when two Gallants of that Circle vouch for them and
a Steward confirms. Vouches are signed events and count against the voucher's standing if
the member is later sanctioned. This is the default pending Q-004. Phase r1. Must. Verified
by TEST-019.

### REQ-039: Sensitive Calls require a named, verified Gallant
A Warden can mark a Call as sensitive (for example involving a child, a home visit or
money). Only named personas with Gallant status can be summoned to it, and their name is
shown to the Marshal. Phase r1. Must. Verified by TEST-015.

### REQ-040: Data minimization for people in need
A Report holds only what is needed to help: what is needed, where, when, how to reach the
person, and whether they know about the Report. Free-text fields warn against including
health or other sensitive details that are not needed. Phase r1. Must. Verified by TEST-013.

### REQ-041: Erasure
A member can delete their account; a person in need, or a Warden on their behalf, can have
a Report erased. Erasure redacts the payloads of the relevant events on every Keep that
holds them and on devices at their next sync, and leaves signed tombstones (REQ-024).
Closed Calls have personal payloads redacted automatically after a retention period set by
the Steward, default 90 days. Phase r1. Must. Verified by TEST-025.

### REQ-042: Encryption in transit and at rest in the beta
All connections use TLS. Keep databases, object stores and backups are encrypted at rest.
Payloads with `role` or `participants` visibility are additionally encrypted with a key held
outside the database. Phase r1. Must. Verified by TEST-010.

### REQ-043: End-to-end encryption of restricted scopes
Payloads with `role` and `participants` visibility are encrypted on the device to scope
keys shared among the entitled personas, with key rotation when someone loses the role, so
that Keep operators cannot read them. The scheme will be chosen in its own ADR from
existing, reviewed group-encryption designs. Phase r2. Must. Verified by a test to be
defined with that ADR.

### REQ-044: A written threat model precedes the beta
Before any real user is invited, a threat model and a data protection impact assessment
are written and reviewed, covering at least the adversaries below. Phase r1. Must. Verified
by TASK-024.

## Threat model outline

| Adversary | Wants | Main defenses |
|---|---|---|
| Hostile member | Find vulnerable people; unmask Gallants | Role-gated intake data, coarse locations, vouching, audit, sanctions |
| False reporter | Waste or misdirect help; harass a target | Qualification by Wardens, rate limits, reporter accountability |
| Outside attacker | Steal intake data | Encryption at rest, least data, r2 end-to-end encryption |
| Keep operator (curious or coerced) | Read restricted data, link personas | r2 end-to-end encryption, federation, export and move |
| Authority or provider ordering a shutdown | Stop the network | SPEC-006 stages D1 to D3, multiple domains and stores, user-held keys |
| Thief of a device | Use the account | Secure storage, device lock, remote revocation of a device key |

## Offline

Registration, persona choice and signing work offline. Recovery through the Keep bundle
and vouch confirmation need a connection to a Keep.
