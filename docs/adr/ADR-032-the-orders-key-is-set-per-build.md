---
id: ADR-032
type: adr
status: accepted
owner: architect
date: 2026-12-13
summary: An Order's founding key is a build setting with no default in production; a build holding a test key fails; the Keep states its key and a device refuses another Order's Keep.
tags: [area/security, area/identity, area/hosting, area/web, area/mobile, phase/r1]
related: [ADR-003, ADR-020, Q-018, REQ-063, REQ-065, TASK-074, TASK-023, DOC-017, FACT-070]
---

# ADR-032: The Order's founding key is set per build

## Status

Accepted on 2026-12-13 by the owner, "adrs accepted, go with recommendation"
(FACT-072), which also settles the open points below as proposed. Drafted the same
day by Fable 5.2 (FACT-070).

## Context

Every device judges role grants against the Order's founding key (ADR-020). The web app
compiles in one key, `ORDER_ROOT_KEY` in `apps/web/src/order.ts`. It is the development
Order's key, and its secret is a published test fixture: anyone can grant themselves
Warden under it and read intake (RISK-02 of DOC-017, Q-018). The Keep gets its key from
`KEEP_ROOT`. No endpoint states it, so a device cannot tell which Order a Keep serves.

Registration is offline (REQ-065): the device opens its store, which needs the key,
before it has met any Keep.

## Decision

1. **One Order per build.** The founding key is the build setting
   `VITE_ORDER_ROOT_KEY`, read in `order.ts`. The web app and both mobile shells are
   built from the same setting. This is Q-018's default.
2. **No default in production.** A production build with the setting missing or
   malformed fails. Development and test builds name the development key explicitly,
   in their scripts.
3. **A test key cannot ship.** After a production build, a check searches the built
   files for every public key of the protocol's published test fixtures and fails the
   build if one is there. It runs in the same command that builds a release.
4. **The Keep states its Order.** A public `GET /order` answers the Keep's founding
   key. A device asks before its first sign-in to a Keep and refuses, with a plain
   message, a Keep whose key differs from its build's. A proxy that hides the route
   is treated as a Keep that does not answer.
5. **The real key.** The owner generates it on a machine that is offline, uses it to
   grant the first Seneschals, and keeps it offline in two places. It signs nothing
   day to day. REQ-063's council replaces it in r2.

## Options considered

- **Learn the key from the first Keep met.** A mistaken or hostile address would then
  define who holds authority, and offline registration has no Keep to ask.
- **Carry the key in invite and Circle codes.** A forged invite would found a false
  Order on the device.
- **The member types or scans the key.** Sound, and needed once one build serves
  several Orders. Not needed for one Order in r1; it can be added without changing
  what is decided here.

## Consequences

- A second Order needs its own build and its own app identity. Accepted for r1.
- The key cannot be changed without a new build and a new founding. Losing it, or
  leaking it, ends the Order as founded. The threshold in r2 is the answer.
- Evidence and test scripts keep using the development key, by name.
- Members of the development Order hold nothing that carries over: no real member
  has been invited under it.

## Open points, settled as proposed (FACT-072)

- Who keeps the two offline copies, and where.
- The app identity for the real Order's mobile builds (today `org.gallants.exp002`).

## Validation

A production build without the setting fails. A production build made with the
development key fails the check. A device built for one Order refuses a Keep started
with another key, in a test over HTTP.
