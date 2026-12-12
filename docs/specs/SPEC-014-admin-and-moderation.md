---
id: SPEC-014
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: Admin tools: Steward console for members, roles, Musters and settings; Seneschal console for the Keep; flags, sanctions and the audit log.
tags: [area/admin, area/moderation, area/roles, phase/r1]
related: [SPEC-008, SPEC-009, SPEC-012, SPEC-013, SPEC-006, ADR-028]
---

# SPEC-014: Admin and moderation tools

The owner's requirements: admin tools to set everything up, create new events, manage the
backend and the users, and log and qualify reports.

All admin tools are part of the same app, shown according to role, not a separate product.
The intake console is in SPEC-008 and the dispatch console in SPEC-009.

## Consoles

| Console | Role | Contents |
|---|---|---|
| Circle administration | Steward | Members, admissions, Accolade confirmations, role grants, Circle settings, Musters and Quests approval, audit log, export |
| Moderation | Warden, Steward | Flag queue, content removal, sanctions, appeals |
| Keep administration | Seneschal | Circles hosted, founding approvals, skill list, Keep list and descriptor, public form settings, backups status, storage, sync health, software version |
| Overview | Steward, Seneschal | Counts and trends: Reports by state, time to qualify, time to assign, completion rate, active Gallants. No personal data. |

## Requirements

### REQ-125: Member management
A Steward can search the Circle's members, admit or decline requests, confirm Accolades,
confirm regulated crafts, remove a member, and see each member's role and sanction
history. Phase r1. Must. Verified by TEST-021.

### REQ-126: Role management
A Steward grants and revokes Herald, Warden, Marshal and Steward within the Circle, with
optional expiry, subject to REQ-122. The last Steward cannot remove themselves. Phase r1.
Must. Verified by TEST-019.

### REQ-127: Creating Musters and Quests
A Steward can create, approve, edit, cancel and feature Musters and Quests for the Circle,
including recurring Musters. Phase r1. Must. Verified by TEST-018.
Recurring Musters wait for TEST-018's next revision (ADR-028, decision 16).

### REQ-128: Flags and sanctions
A flag on content or on a member goes to the Circle's Wardens. Outcomes: dismiss, remove
content, warn, suspend from a Circle for a period, or expel; Order-wide suspension needs a
Seneschal. Each outcome is a signed event with a reason, is shown to the member, and can
be appealed once to a Steward. Phase r1. Must. Verified by TEST-021.

### REQ-129: Audit log
Every administrative, intake and dispatch action is derived from signed events and shown
in a filterable log to the Circle's Stewards: who, what, when, on which entity. Reading
restricted data (opening a Report or Call) is also logged, by the Keep. Phase r1. Must.
Verified by TEST-021.

### REQ-130: Keep administration
A Seneschal can see hosted Circles, storage use, sync and backup status and software
version, edit the Keep descriptor and Keep list, manage the skill list, configure the
public Report form, and approve the founding of Circles. Phase r1. Must. Verified by
TEST-021.
Editing the Keep descriptor and Keep list waits for r2 (ADR-028, decision 16).

### REQ-131: Keep administrators do not read Circle content through the app
The Keep console shows operational data only. In D0 the operator can technically reach the
database; that access is restricted to named people, logged at the host, and removed for
restricted data by REQ-043 in r2. Phase r1. Must. Verified by TEST-020.

### REQ-132: Overview figures without personal data
Dashboards show aggregates only and suppress any count below five. Phase r1. Should.
Verified by TEST-021.

### REQ-133: Bulk and setup tools
Stewards can invite members in bulk with signed invite codes, import a list of Musters,
and export the Circle (REQ-029). Phase r1. Should. Verified by TEST-021.
Importing a list of Musters waits for TEST-018's next revision (ADR-028, decision 16).

### REQ-134: Admin actions work offline where safe
Reviewing queues and preparing decisions works offline. Role grants, sanctions and
removals made offline are marked pending until the Keep accepts them. Phase r1. Must.
Verified by TEST-009.

## Offline

See REQ-134.

## Choices made in TASK-063

How ADR-028 is encoded where its wording leaves room, confirmed by the owner (FACT-061).

- An expulsion also stops the member's grants, as a suspension does, and a Steward's
  `membership.admitted` for an expelled persona is skipped as `expelled` until the
  expulsion is lifted on appeal.
- Reducers have no clock, so a role read (`holds`) ignores a suspension unless the
  caller passes its own time; the Keep passes its clock (TASK-064). Expulsions always
  count.
- A suspended member's events are skipped as `suspended`, except an appeal, leaving and
  redacting their own events.
- Removing a post, Quest or Muster also erases its edits, its Quest updates and the
  Muster's place; removing a comment erases its edits. Only those types are removable.
- A dismissal carries the flags' audience; a review carries the sanction's. An appeal
  and a review sit on the sanction's entity, so the member reads them as a participant.
  A review counts only after the counted appeal in protocol order, and the first that
  counts decides, upheld or not. A flag's `target` is not a participant key. An outcome
  names at most 100 flags.
- An Order-wide sanction holds in a Circle's reduction when the caller passes the
  Order's sanction events and the grants behind them, as the Keep will.
- Overview counts hide zero with the other counts below five.
