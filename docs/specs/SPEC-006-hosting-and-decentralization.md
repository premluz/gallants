---
id: SPEC-006
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: Where Gallants runs in the beta and how it moves through stages D0 to D3 toward a network that cannot be shut down.
tags: [area/hosting, area/decentralization, area/security, phase/r1, phase/r2, phase/r3]
related: [ADR-007, ADR-008, ADR-010, SPEC-002, SPEC-005]
---

# SPEC-006: Hosting and decentralization

The owner asked where this could be hosted initially and later when it goes decentralized,
and for something that cannot be shut down.

"Cannot be shut down" is treated as a direction with measurable stages. Each stage removes
named single points of failure. No stage is claimed until its test passes.

## Stages

| Stage | Phase | Topology | What can still shut it down |
|---|---|---|---|
| D0 | r1 | One Keep on one rented server. Web app served from the Keep. Mobile apps in the stores. | The hosting provider, the domain, the operator, the app stores |
| D1 | r2 | Several Keeps run by different Chapters and operators, in different providers and countries. Each Circle has a home Keep and at least one mirror. Clients carry a signed list of Keeps. | Coordinated action against all operators; the app stores |
| D2 | r2 | D1 plus local Keeps on community hardware and networks, plus Keeps reachable as onion services. Web app installable from any Keep. Android app installable without a store. | Loss of every Keep holding a given Circle |
| D3 | r3 | Keeps are optional helpers. Devices exchange events directly. Order-wide settings are signed by a threshold of council keys, not one administrator. | Only loss of all devices of a Circle |

## Beta hosting (D0)

- One Linux virtual server from an ordinary provider, in the EU by default (Q-002, Q-008).
  Nothing provider-specific: no managed database, no proprietary queue, no serverless.
- One Docker Compose stack: `keep` (API, sync, web app, public Report form), `postgres`
  with PostGIS, `objects` (S3-compatible store), `proxy` (TLS termination).
- Encrypted nightly backups of the database and object store to a second provider.
- Two domain names at different registrars from the first day, both served.
- Sizing for REQ-006 is expected to fit one mid-size virtual server. EXP-005 measures it
  before any cost is quoted.

## Requirements

### REQ-055: A Keep starts from one command on a clean host
Given a Linux host with a container runtime, a documented command brings up a working Keep
with TLS. Phase r1. Must. Verified by TEST-010.

### REQ-056: Backups are automatic, encrypted and off-site
Database and object store are backed up at least nightly to a different provider, encrypted
with a key not stored on the Keep. Phase r1. Must. Verified by TEST-010.

### REQ-057: Restore is rehearsed
A Keep can be restored on a fresh host at a different provider from backups in under two
hours, losing at most 24 hours of events that clients then resend from their own stores.
The drill is run before the beta opens and after every major release. Phase r1. Must.
Verified by TEST-010.

### REQ-058: Clients keep what they need to rebuild
Because devices hold the events of their scopes, a restored or new Keep can be refilled by
its members' devices re-pushing events it lacks. Phase r1. Must. Verified by TEST-010.

### REQ-059: Clients know more than one address
Clients hold a signed, updatable list of Keep addresses (domains and, from D2, onion
addresses and local addresses) and fail over between them. The list is delivered as an
event, so it updates without an app release. Phase r1. Must. Verified by TEST-011.

### REQ-060: Circles can live on more than one Keep
A Circle's Steward can add a mirror Keep and move the home Keep. Members' clients follow
through the Keep list. Keeps replicate a Circle's scope with the sync protocol. Phase r2.
Must. Verified by TEST-029.

### REQ-061: Anyone entitled can run a Keep
The Keep is published as open-source software with an install guide. A Chapter can host
its own Keep and join the Order by having its descriptor signed. Phase r2. Must. Verified
by TEST-029.

### REQ-062: Distribution does not depend on app stores alone
The web app is an installable PWA from any Keep. The Android build is also published as a
directly installable package with reproducible build instructions. Phase r1 for the PWA,
r2 for the direct package. Must. Verified by TEST-023.

### REQ-063: No single administrator key
From D1, Order-wide actions (signing Keep descriptors, changing the skill list, granting
Seneschal) need signatures from a threshold of council keys held by different people.
Phase r2. Must. Verified by a test to be defined in r2 planning.

### REQ-064: Notifications degrade without push gateways
The apps work when the platform push services are unavailable or the app has been removed
from a store: delivery falls back to the live connection and to sync on open (SPEC-016).
Phase r1. Must. Verified by TEST-024.

## What the stages do not solve

Legal exposure of operators, safety of members under a hostile authority, and moderation
across independent Keeps are governance problems. They need their own decisions before D1
and are listed as risks in DOC-002.

## Offline

A Keep with no uplink is the local Keep of REQ-051.
