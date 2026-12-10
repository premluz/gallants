---
id: SPEC-005
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: Local store, outbox, the scope-based sync protocol, offline capability by phase, local Keeps and device-to-device exchange.
tags: [area/sync, area/offline, area/architecture, phase/r1, phase/r2, phase/r3]
related: [ADR-006, ADR-011, ADR-023, SPEC-002, SPEC-003, SPEC-006]
---

# SPEC-005: Sync and offline

The owner's goal: the project must be able to operate offline, with online infrastructure
as well.

## Offline capability by phase

| Situation | r1 | r2 | r3 |
|---|---|---|---|
| A device has no connection | Reads everything already synced; all writes queue and sync later | Same | Same |
| A whole community has no internet | Devices work alone until a connection returns | A local Keep on the community's own network syncs devices; it catches up with the Order when any uplink returns | Devices also exchange events directly with each other |
| The home Keep is gone | Client switches to another address of the same Keep | Client switches to a mirror Keep that hosts the Circle | Any peer or Keep holding the scope will do |

## Sync protocol (proposed)

Transport is HTTPS for batches and a WebSocket for live updates. A Keep-to-Keep link uses
the same protocol with the Keep acting as a client holding a replication grant.

1. `hello`: the client proves control of its persona keys by signing a challenge and
   receives the list of scopes it may read.
2. `pull(scope, cursor)`: the Keep returns events in the scope after the cursor, in the
   Keep's arrival order, with a new cursor. Payloads above a size limit and all media are
   fetched separately by hash.
3. `push(events)`: the client sends its outbox. The Keep answers per event: `accepted`,
   `duplicate`, or `rejected(reason)`.
4. `subscribe(scopes)`: the WebSocket announces new cursors; the client pulls.

Cursors are per Keep and per scope. They are positions in that Keep's arrival order, not a
global order; the lamport clock and IDs give the order that reducers use.

## Requirements

### REQ-045: The local store holds the log and the read models
Each device stores the events of its scopes, the read models built from them, an outbox
and one cursor per scope per Keep, in SQLite. The store survives app restarts and updates.
Phase r1. Must. Verified by TEST-007.

### REQ-046: Writes are applied locally first
An action signs an event, applies it to the local read model, shows the result
immediately with a "not yet synced" mark, and places the event in the outbox. Phase r1.
Must. Verified by TEST-007.

### REQ-047: The outbox drains automatically
Queued events are sent when a connection is available, in creation order per entity, with
backoff. In the mobile shell this also happens in the background. Phase r1. Must. Verified
by TEST-007.

### REQ-048: Sync is idempotent and resumable
Sending or receiving the same event twice has no effect. An interrupted sync resumes from
the last confirmed cursor without loss or duplication. A device whose own role or
membership in a scope changed pulls that scope again from the start (ADR-023, decision
16). Phase r1. Must. Verified by TEST-008.

### REQ-049: Rejections are visible and recoverable
If a Keep rejects an event, the local change is rolled back in the read model, the item is
shown as "not accepted" with the reason, and the user can edit and retry or discard.
Nothing fails silently. Phase r1. Must. Verified by TEST-009.

### REQ-050: Replication is selective
A device syncs only scopes it is entitled to and, within them, a bounded window: full
history for its own persona and workflow entities it takes part in, and a recent window
(default 90 days) of feeds. Older items load on demand. Marshals and Wardens additionally
hold their Circle's open Reports, Calls and coarse roster so their consoles work offline.
Phase r1. Must. Verified by TEST-007 and TEST-015.

### REQ-051: A local Keep serves a community with no internet
A Keep can run on a small computer on a local network with no uplink. Devices find it by a
scanned code or local discovery, sync with it, and it reconciles with other Keeps when an
uplink appears. Phase r2. Must. Verified by TEST-028.

### REQ-052: Storage pressure is handled
The client reports how much it stores, requests persistent storage from the browser, and
warns before data that has not been synced could be evicted. Unsynced events are never
evicted by the app itself. Phase r1. Must. Verified by TEST-007.

### REQ-053: Sync state is always visible
Every screen shows whether the device is online, when each scope last synced, and how many
changes are waiting. Phase r1. Must. Verified by TEST-007.

### REQ-054: Device-to-device exchange
Two devices can exchange the events of scopes both are entitled to over a local link
(local network first; Bluetooth or similar if the experiment succeeds) with no Keep. The
receiving device validates everything it gets. Phase r3. Should. Verified by a test to be
defined in r3 planning.

## Choices made in TASK-034

Needed to sync the web app with a Keep; open to review at TASK-012 and TASK-024.

- The Keep answers requests from any origin (CORS, `access-control-allow-origin: *`).
  Devices call it from the web app's origin or from the mobile shell's local one. A
  session is a bearer token the client attaches itself, never a cookie, so another
  origin gains nothing it could not do with its own keys.
- A build finds its Keep under `/keep` on its own origin, where the deployment's proxy
  puts it, unless `VITE_KEEP_URL` names another address.
- A device syncs when an account appears on it, after a local profile save, when the
  browser reports the network back, and when the member asks. These make postponed
  events due at once. While something is unsent it also looks again every five
  seconds, quietly, leaving the outbox's backoff in charge of resending.
- Each persona says its own `hello` and syncs only its own scope (TASK-037). The named
  persona syncs even before it has a profile, because a restored device cannot know yet
  whether it has one. The two exchanges follow each other from the same address, so the
  Keep can tie them: the stated limit of stage D0 (SPEC-004).
- A sync sends only the waiting events of the scopes it was asked for. A session
  belongs to one persona, and carrying another persona's events in it would link the
  two at the Keep (REQ-034). Events of other scopes keep waiting for their own sync.

## Choices made in TASK-052

- A transport names the persona of its session. When a page of a scope stores an event
  the device did not hold that names this persona (`role.granted` by `grantee`,
  `membership.admitted` and `membership.removed` by `member`, `role.revoked` by the
  grant on its entity), the store drops that scope's cursor on that Keep and pulls the
  scope from the start in the same sync (ADR-023, decision 16). Events held already
  count as duplicates, so the second pull restarts nothing.
- After a `role.revoked` or `membership.removed` the store first deletes the scope's
  accepted events this persona may no longer read, by the protocol's own `canRead`.
  The event's validity is not checked first: a forged one costs one more pull and
  deletes nothing, because it changes no reader.
- A pull of a scope restarts at most once. A Keep that serves what the device has just
  deleted would otherwise make it delete and pull without end; the device then keeps
  what that Keep served.
- A member removed from a Circle is served only the events they wrote there, so the
  device does not learn of the removal by a pull. What it should do is Q-030.

## Known risks to test

- Browsers may evict storage of sites that are not installed, and limits differ by
  platform. This is why the mobile shell and the recovery bundle exist; EXP-004 measures
  the real behavior.
- A Marshal's device holds role-restricted data offline. Device loss is covered by device
  key revocation (SPEC-004) and, from r2, by scope key rotation.

## Offline

This spec defines it.
