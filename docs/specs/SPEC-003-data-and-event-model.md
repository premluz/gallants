---
id: SPEC-003
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: The signed event envelope, scopes and visibility, entity catalog, deterministic reducers, conflict rules and redaction.
tags: [area/data-model, area/architecture, area/sync, phase/r0, phase/r1]
related: [ADR-002, ADR-009, ADR-011, ADR-020, SPEC-002, SPEC-004, SPEC-005]
---

# SPEC-003: Data and event model

## Envelope

An event has three parts. The header is signed. The payload is stored beside it and can be
removed later without breaking the signature (ADR-009).

```
header {
  v            envelope version (1)
  type         e.g. "profile.set", "call.qualified", "summons.accepted"
  scope        "persona:<key>" | "circle:<founding key>" | "order"
  entity       id of the entity this event is about
  author       public key of the acting persona
  auth         id of the role-grant event that authorizes this action, if one is needed
  lamport      logical clock: 1 + highest lamport the author's device has seen in the scope
  parents      ids of the latest events the author had seen for this entity
  created_at   wall-clock time, advisory only
  visibility   "public" | "order" | "circle" | "role:<role>" | "participants"
  payload_hash SHA-256 of the canonical payload bytes
  payload_enc  "none" | "scope-key-v1"
}
id   = SHA-256 of the canonical header bytes
sig  = Ed25519 signature of id by author
payload { type-specific fields }     canonical JSON, stored separately, may be redacted
```

Canonical bytes are produced with the JSON Canonicalization Scheme (RFC 8785). Entity IDs
are random 128-bit values chosen by the creating device, so they can be created offline.

### Encoding choices made in EXP-003 (proposed)

These were needed to implement the envelope and are open to review at TASK-012.

- Keys, IDs, hashes and signatures are lowercase hexadecimal text. `auth` is `null` when
  no grant is cited. `created_at` is whole milliseconds. Libraries and constructions:
  ADR-016.
- Numbers anywhere in an event are whole numbers within the safe integer range. This
  avoids the number formatting rules of RFC 8785, the part other languages get wrong.
- Every payload has a `salt` field of 128 random bits (ADR-009).
- A breaking change to a payload gets a new type name. There is no per-type version
  number in the envelope; an older client sees an unknown type (REQ-022).
- A role revocation stops events of the revoked holder whose lamport is higher than the
  revocation's. Earlier events stay valid, so past decisions do not vanish.
- In the experiment only the author of an event can redact it, and a redaction cannot be
  redacted. Erasure by Wardens and Stewards (REQ-041) is still to be designed.
- Test vectors for a second implementation: `packages/protocol/vectors/v1.json`.
- The `skill` entity is written with `skill.set` (TASK-038): a payload of `skill` (the
  key, lowercase words joined by hyphens) and `fields` (a text map). It counts only when
  its author cites a grant that allows `manage_order` in the same scope, which today
  means a Seneschal. Entries merge per field, last write wins, keyed by the skill key
  and not by entity, so two Seneschals adding one skill meet in one entry. The reducer
  does not look at the scope's name; the shared list is what the `order` scope reduces
  to. The vectors gained a Seneschal grant and two skill events.
- Circles follow ADR-020 (TASK-039). A Circle's scope is `circle:` and its 64-hex
  founding key, and its chain of grants ends there; `reduceCircle` applies a Circle's
  events only once the `order` scope holds a `circle.recognized` for that key. New
  types: `circle.recognized` (`circle`, `kind`), `charter.set` (`fields`),
  `membership.joined` (`visor`, optional `invite`), `membership.admitted` and
  `membership.removed` (`member`), `membership.left`, `vouch.given` (`member`). In a
  Circle a `gallant` grant stands only with two earlier authorized vouches, unless the
  founding key signed it; Warden, Marshal and Steward work only for a holder whose
  latest join before the action declared `named` and who then held Gallant status. The
  vectors gained a recognition, a Charter, a join and admission, and three vouches.

## Scopes and visibility

| Visibility | Who may read | Examples |
|---|---|---|
| `public` | Anyone, including Visitors | Keep descriptor, public landing content |
| `order` | Any signed-in member of the Order | Order-wide Chronicle posts, public Quests, skill list |
| `circle` | Members of the scope's Circle | Circle posts, Musters, member roster (coarse) |
| `role:<role>` | Holders of that role in the scope's Circle | Reports and Calls (`role:warden`, `role:marshal`), flags |
| `participants` | Personas named in the entity | A Summons, contact details released for a Call |
| `a+b` | Readers of any audience joined by `+` (ADR-021, decision 6) | A Report's steps: `role:warden+participants`; a Call: `role:warden+role:marshal` (ADR-022) |

In phases r1 and D0 the Keep enforces visibility and data is encrypted in transit and at
rest. From phase r2, payloads with `role` and `participants` visibility are encrypted to
scope keys so that a Keep operator cannot read them (REQ-043).

## Entity catalog

| Entity | Scope | Written by | Merge rule |
|---|---|---|---|
| `persona` | persona | the persona | single writer, last write wins |
| `profile` | persona | the persona | single writer, per-field last write wins |
| `skill` (taxonomy) | order | Seneschal | last write wins by authority |
| `circle`, `charter` | circle | Steward | per-field last write wins among Stewards |
| `membership` | circle | member (join, leave), Steward (admit, remove) | state machine |
| `role_grant` | circle or order | Steward or Seneschal | add and revoke set; revoke wins |
| `vouch` | circle | Gallant | add-only set |
| `report` | circle | reporter, then Wardens | state machine |
| `call` | circle | Warden, Marshal | state machine |
| `summons` | circle | Marshal, summoned Gallant | state machine |
| `deed` | circle | Gallant, confirmed by Marshal | add-only, then confirm |
| `post`, `comment` | circle or order | author | immutable body with author edits; delete is a tombstone |
| `reaction`, `rsvp` | circle or order | each member for themselves | single writer per member |
| `quest`, `muster` | circle or order | organizer, Steward | per-field last write wins among organizers |
| `flag`, `sanction` | circle or order | any member, then Warden | state machine |
| `keep_descriptor` | order | Seneschal | last write wins by authority |

## Requirements

### REQ-020: Every event is signed and self-verifying
An event is valid only if its ID equals the hash of its canonical header and its signature
verifies against the author key. Any party can verify an event without contacting a server.
Phase r0. Must. Verified by TEST-001.

### REQ-021: Invalid events are never stored or relayed
A client or Keep that receives an event failing signature, schema or authorization checks
rejects it with a machine-readable reason and does not pass it on. Phase r0. Must. Verified
by TEST-001 and TEST-009.

### REQ-022: Schemas are explicit and versioned
Every event type has a schema in `packages/protocol`. Unknown types and unknown major
versions are preserved and relayed but not applied, so older clients do not destroy newer
data. Phase r0. Must. Verified by contract tests in TASK-008.

### REQ-023: Reducers are deterministic and order-independent
Applying the same set of valid events in any order yields the same state. Reducers use only
event content: the lamport clock, then the event ID as tie-break, never arrival time or the
local clock (ADR-011). Phase r0. Must. Verified by TEST-003.

### REQ-024: Payloads can be redacted without breaking the log
Deleting a payload leaves the header and signature verifiable. A redaction is itself a
signed event naming the redacted event and the reason. Reducers treat a redacted payload as
"removed", not as an error. Phase r0. Must. Verified by TEST-002.

### REQ-025: Workflow entities are state machines with a deterministic conflict rule
Reports, Calls, Summons, memberships and flags only accept transitions allowed from their
current state. When two valid transitions conflict because they were made concurrently, the
one that sorts first by lamport then ID wins; the loser is kept, marked as superseded, and
shown to its author and to the role that owns the entity. Phase r1. Must. Verified by
TEST-026.

### REQ-026: Authority is carried by events
A role exists because a `role_grant` event, signed by someone entitled to grant it, exists
and has not been revoked. The chain ends at the Circle's founding key or the Order's root
keys. An event that needs a role cites the grant in `auth`. Phase r1. Must. Verified by
TEST-019 and TEST-020.

### REQ-027: Media is content-addressed
Images and attachments are stored outside the log, named by their SHA-256, and referenced
from payloads. Media follows the visibility of the event that references it. Phase r1.
Must. Verified by TEST-017.

### REQ-028: Time is advisory
`created_at` is displayed but never decides ordering or permissions. Deadlines that matter
(expiry of a Summons, a role grant) are enforced by the Keep's clock in r1 and stated as
such. Phase r1. Must. Verified by TEST-026.

### REQ-029: Export in an open format
A member can export every event they authored, and a Steward can export a Circle's full
log, as newline-delimited JSON that another Keep can import. Phase r1. Must. Verified by
TEST-010.

## Offline

Events are created, signed and applied locally with no connection. IDs, clocks and
conflict rules need no server.
