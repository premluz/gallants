---
id: SPEC-013
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: The roles from Visitor to Seneschal, how they are granted and revoked, and the permission matrix enforced by client and Keep.
tags: [area/roles, area/security, phase/r1]
related: [SPEC-003, SPEC-004, SPEC-014, DOC-007]
---

# SPEC-013: Roles and permissions

Roles are held by a persona within a scope: a Circle, or the Order. Names are in DOC-007.

## Permission matrix (beta)

| Action | Visitor | Squire | Gallant | Herald | Warden | Marshal | Steward | Seneschal |
|---|---|---|---|---|---|---|---|---|
| Submit a Report | yes | yes | yes | yes | yes | yes | yes | yes |
| Read Order Chronicle, public Quests | no | yes | yes | yes | yes | yes | yes | yes |
| Read Circle content | no | member | member | yes | yes | yes | yes | no |
| Post in a Circle | no | if allowed | yes | yes | yes | yes | yes | no |
| Publish Circle news, pin, mark urgent | no | no | no | yes | no | no | yes | no |
| Join Quests and Musters | no | yes | yes | yes | yes | yes | yes | no |
| Propose a Quest | no | no | yes | yes | yes | yes | yes | no |
| Vouch (Accolade) | no | no | yes | yes | yes | yes | yes | no |
| Be summoned to a Call | no | non-sensitive only | yes | yes | yes | yes | yes | no |
| Read and qualify Reports | no | no | no | no | yes | no | no | no |
| Handle flags, apply sanctions | no | no | no | no | yes | no | yes | no |
| Read Calls, match, send Summons | no | no | no | no | no | yes | no | no |
| Manage members, roles, settings | no | no | no | no | no | no | yes | no |
| View the Circle's audit log | no | no | no | no | no | no | yes | no |
| Found Circles, edit the skill list, manage the Keep | no | no | no | no | no | no | no | yes |

"no" for Seneschal in Circle rows means the Order role gives no access to a Circle's
content by itself: a Keep administrator is not a member of every Circle.

## Requirements

### REQ-119: Roles are scoped grants
A role is a `role_grant` event naming persona, role, scope and optional expiry, signed by a
holder of the granting role: Stewards grant Circle roles, Seneschals grant Steward at
founding and Seneschal. Revocation is an event and wins over a concurrent grant. Phase r1.
Must. Verified by TEST-019.

### REQ-120: One permission table, enforced everywhere
The matrix above is data in `packages/protocol`. The client uses it to show or hide
actions; the Keep uses the same table to accept events and to filter what it serves. Phase
r1. Must. Verified by TEST-020.

### REQ-121: Separation of duties is possible
A persona may hold several roles, but a Circle can require that the Warden who qualified a
Report is not the Marshal who dispatches it. Phase r1. Should. Verified by TEST-020.

### REQ-122: Sensitive roles need the named persona
Warden, Marshal and Steward are granted only to named personas with Gallant status, since
they handle other people's personal data. Phase r1. Must. Verified by TEST-019.

### REQ-123: Role changes take effect on sync
A revoked role stops working on the Keep at once and on a device at its next sync. A
device offline with a revoked role may still create events; the Keep rejects them
(REQ-049). From r2, scope keys are rotated on revocation (REQ-043). Phase r1. Must.
Verified by TEST-020.

### REQ-124: Role holders are visible
Members of a Circle can see who holds which role in it. Phase r1. Must. Verified by
TEST-019.

## Offline

Permission checks run locally against synced grants. The Keep's check decides on sync.
