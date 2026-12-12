---
id: SPEC-012
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: Circles: Chapters (local groups) and Fellowships (tribes), their Charter, membership, areas and autonomy.
tags: [area/circles, area/roles, phase/r1, phase/r2]
related: [SPEC-003, SPEC-006, SPEC-013, SPEC-014, DOC-007, ADR-020, ADR-022, ADR-023, ADR-028]
---

# SPEC-012: Circles

The owner's requirement: circles, a kind of tribes, in the knightly convention; there will
be local groups.

| Kind | Bound by | Has an area | Receives Reports | Example |
|---|---|---|---|---|
| Chapter | a place | yes, a set of cells | yes | "Chapter of the Old Town" |
| Fellowship | a craft or cause | optional | no; lends members to Chapters | "Fellowship of Drivers" |

A Circle is a scope (SPEC-003): its own event log, its own roles, its own settings.

## Requirements

### REQ-111: Founding a Circle
A Seneschal, or a Gallant with a Seneschal's approval, founds a Circle by signing a Charter
event with name, kind, area, description, rules and founding Stewards. The founding key
anchors the Circle's authority chain (REQ-026). Phase r1. Must. Verified by TEST-019.

### REQ-112: Joining and leaving
A Circle is open (anyone in the Order may join as a Squire), by request (a Steward admits),
or by invitation (a signed invite code or link, usable offline in person). A member can
leave at any time. Phase r1. Must. Verified by TEST-019.

### REQ-113: A member can belong to several Circles
Typically one Chapter and any number of Fellowships, each with its own persona choice
(REQ-035). Phase r1. Must. Verified by TEST-006.

### REQ-114: Chapter areas
A Chapter's area is a set of cells drawn on a map by its Steward. Areas may overlap; an
overlapping Report is offered to each Chapter and the first to take it owns it. Phase r1.
Must. Verified by TEST-014. In r1 the Report goes to the first covering Chapter and a
Warden passes it on; offering it to each is not built (ADR-022, decision 8).

### REQ-115: The Circle page
Each Circle has a page with its Charter, Chronicle, Quests and Musters, roster (to
members) and the list of role holders. Phase r1. Must. Verified by TEST-019.

### REQ-116: Circle settings
Stewards set: join mode, who may post, whether Deed notices appear, retention period for
closed Calls, matching weights and Summons timings. Phase r1. Must. Verified by TEST-021.
In r1 the retention period waits for TEST-025, and matching weights and Summons timings
stay constants (ADR-028, decision 16).

### REQ-117: Fellowships can assist Chapters
A Marshal can include members of a Fellowship in matching when the Fellowship's Steward
has agreed to assist that Chapter, by an `assist.agreed` event (ADR-023, decision 15). Phase r1. Should. Verified by TEST-015.

### REQ-118: A Circle is autonomous and movable
A Circle keeps working if every other Circle disappears, and its Stewards can move it to
another Keep with its full history (REQ-060, PRIN-007). Phase r2. Must. Verified by
TEST-029.

## Design (ADR-020)

- Founding, recognition, membership, invites, the Accolade and named-only roles are
  decided in ADR-020. Details settled while building (TASK-039):
- A join while already requested or a member changes only the declared visor. The
  authority checks read the latest join, so the membership shows the same visor.
- An invite also carries `lamport`, the Steward's clock in the Circle when inviting. A
  device with no copy of the Circle's log writes its join above it, so the Steward's
  grant comes before the join and can be checked.
- The membership entity is the first 128 bits of SHA-256 over the canonical form of
  context `gallants/v1/membership`, the scope and the persona key. A Charter with no
  `join` field admits by request.
- Reads (TASK-040): an author always reads their own events. `circle` outside a Circle
  means the scope's own readers. `participants` names the authors of the entity's
  events and the persona keys in their payloads. An unknown visibility is closed to all
  but the author. The rule is `canRead` in `packages/protocol`, used by the Keep.
- A role holder who is not a member gets no `hello` entry for the Circle, so a grant
  alone gives no reads, as decision 9 says. A Circle whose events the Keep refused as
  unrecognized stays pending on the device that wrote them.
- On the device (TASK-041): the founder's named persona founds; the founding key also
  grants Steward and Gallant to co-founders named by persona code, since a new Circle
  needs two Gallants to vouch anyone in. The Charter carries `kind` too, so a pending
  Circle can show it. A founder hands a Seneschal a recognition code,
  `<kind>:<founding key>`. A device pushes to a Circle once it holds the recognition, and
  pulls it once the Keep's `hello` lists it. Invites travel as base64url text codes.

## Offline

Circle pages, rosters and settings are readable offline. Invitations can be accepted
offline by scanning a signed code; admission syncs later.
