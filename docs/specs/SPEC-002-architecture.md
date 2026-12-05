---
id: SPEC-002
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: System architecture: signed event log, local-first clients, replaceable Keep nodes, monorepo layout and technology stack.
tags: [area/architecture, phase/r0, phase/r1]
related: [ADR-002, ADR-004, ADR-005, ADR-006, ADR-007, ADR-010, SPEC-003, SPEC-005, SPEC-006]
---

# SPEC-002: Architecture

This is a proposed architecture. Nothing here is built. Each load-bearing choice has an ADR
and an experiment in PLAN-001 that can confirm or overturn it.

## The idea in five sentences

1. Every change in the system is an event signed by the key of the persona who made it
   (ADR-002, ADR-003).
2. Events belong to scopes (a persona, a Circle, the Order); a scope is the unit that is
   replicated, authorized and, later, encrypted and moved between servers.
3. Every device keeps its own database of the scopes it may see and works against that
   database first; the network is used to exchange events (ADR-006).
4. A Keep is a server that stores, validates, indexes and relays events for the scopes it
   hosts; it is a convenience, and any Keep can be replaced by another holding the same
   events (ADR-007).
5. Because state is derived from signed events and identities are keys held by users, the
   same system can run on one Keep (beta), on many federated Keeps, or between devices,
   without changing what an identity or a record is (ADR-008).

## Components

```
 Browser (PWA)          iOS / Android app                 Keep (server node)
+------------------+   +----------------------+        +--------------------------+
| React 19 + Astryx|   | Capacitor native     |        | Sync API  (HTTPS + WS)   |
| UI (same bundle) |   | shell around the     |  sync  | Validation + authz       |
|------------------|   | same web bundle      | <----> | Event store (PostgreSQL) |
| App core (TS)    |   |----------------------|        | Read models + PostGIS    |
|  reducers, authz |   | native: secure key   |        | Object store (media)     |
|  outbox, sync    |   | store, SQLite, push, |        | Notifier (push, email)   |
|------------------|   | background sync      |        | Admin + intake endpoints |
| Local DB: SQLite |   +----------------------+        +--------------------------+
| (WASM on OPFS)   |                                          ^        ^
+------------------+                                 keep-to-keep sync (r2)
```

| Component | Responsibility | Proposed technology | ADR |
|---|---|---|---|
| Protocol core | Event envelope, canonical encoding, signing, schemas, reducers, permission rules. Pure functions, no I/O. Runs in browser, mobile shell and Keep. | TypeScript package | ADR-004 |
| Client app | Screens, navigation, forms, local queries | React 19, Astryx, StyleX | ADR-001 |
| Local store | Event log, read models, outbox, per-scope sync cursors | SQLite: WASM build on OPFS in browsers, native SQLite in the mobile shell | ADR-006 |
| Mobile shell | Store distribution, secure key storage, native SQLite, push, background sync | Capacitor around the web bundle | ADR-005 |
| Keep | Sync endpoint, validation, event store, read models, geo search, media, notifications | Node.js service, PostgreSQL with PostGIS, S3-compatible object store, Docker Compose | ADR-007 |
| Public intake | Report form for people without an account | Server-rendered page on the Keep | SPEC-008 |

## Repository layout (proposed)

```
apps/web/           React + Astryx client (PWA)
apps/mobile/        Capacitor project wrapping apps/web
apps/keep/          Keep server
packages/protocol/  envelope, crypto wrappers, schemas, reducers, permissions
packages/store/     local database, outbox, sync client
packages/ui/        Gallants theme and composite components on Astryx
packages/i18n/      translation files and the glossary term keys
infra/              Docker Compose, backup and restore scripts
docs/ tools/        project memory and its tooling
```

## Requirements

### REQ-010: Events are the source of truth
All durable domain state on clients and Keeps is derived from signed events by
deterministic reducers. Read models are caches that can be rebuilt from the log. Phase r0.
Must. Verified by TEST-003.

### REQ-011: One protocol core, shared by every runtime
Envelope handling, validation, reducers and permission checks exist once, in
`packages/protocol`, and are executed unchanged by the browser, the mobile shell and the
Keep. Phase r0. Must. Verified by TEST-003 and TEST-020.

### REQ-012: Clients are local-first
A client reads from and writes to its local store. No screen blocks on the network to show
data the device already holds or to accept input. Phase r1. Must. Verified by TEST-007.

### REQ-013: A Keep is replaceable
A Keep can be rebuilt on another host from its event store and object store backups, and a
client can use more than one Keep address. No identity, record or permission depends on a
particular Keep's hostname or database IDs. Phase r1. Must. Verified by TEST-010 and
TEST-011.

### REQ-014: Authorization is checked twice
The client checks permissions to shape the interface; the Keep checks the same rules, with
the same code, before accepting or serving an event. The Keep's check is the one that
counts in phases r1 and r2. Phase r1. Must. Verified by TEST-020.

### REQ-015: No component requires a proprietary cloud service
Everything a Keep needs runs from open-source containers on an ordinary Linux host. Push
notification gateways are the only external services, and the product works without them
(SPEC-016). Phase r1. Must. Verified by TEST-010.

### REQ-016: Stable public interfaces are versioned
The event envelope, event type schemas and the sync API carry version numbers. A Keep
serves clients one major version behind. Phase r1. Must. Verified by contract tests in
TASK-008.

### REQ-017: Observability without personal data
Keeps emit structured logs and metrics that contain event IDs and counts but never payload
content, names, contact details or precise locations. Phase r1. Must. Verified by a log
audit in TASK-023.

## Offline

The architecture is the offline design: see SPEC-005.
