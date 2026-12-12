---
id: ADR-028
type: adr
status: accepted
owner: architect
date: 2026-12-12
summary: Flags, removal, sanctions and appeals as Circle events; a Steward's audit log of headers without payloads and Keep delivery records; a Seneschal status route; multi-use invites.
tags: [area/admin, area/moderation, area/roles, area/privacy, area/data-model, phase/r1]
related: [ADR-009, ADR-011, ADR-020, ADR-021, ADR-022, ADR-023, ADR-025, ADR-026, SPEC-003, SPEC-009, SPEC-010, SPEC-012, SPEC-013, SPEC-014, REQ-029, REQ-034, REQ-093, REQ-101, REQ-116, REQ-125, REQ-128, REQ-129, REQ-130, REQ-131, REQ-132, REQ-133, REQ-134, TASK-021, TEST-020, TEST-021, FACT-059, FACT-060]
---

# ADR-028: Moderation, the audit log and the consoles

## Status

Proposed on 2026-12-12 by Opus 5.5 at the owner's instruction (FACT-059), in place of
the architect of FACT-008, and accepted by the owner the same day, with the five points
below as proposed (FACT-060).

## Context

SPEC-014 asks for four consoles shown by role in the one app: Circle administration
(Steward), Moderation (Warden, Steward), Keep administration (Seneschal) and an Overview
without personal data. Member management, role grants, Accolades, regulated crafts,
Quest publication and the Charter already exist as events (ADR-020, ADR-023, ADR-025,
ADR-026). Nothing exists yet for flags, sanctions, appeals, the audit log, the Keep's
operational view or bulk invites.

Three constraints shape the answer. A Steward cannot read Reports, Calls or Summons
(SPEC-013), yet REQ-093 and REQ-129 ask that Stewards see every intake and dispatch
action. Redaction is the author's alone (ADR-009, ADR-025), yet a Warden must be able to
remove content. Reducers have no clock (ADR-011), yet a suspension lasts "for a period".

## Decision

### Flags

1. **A flag is one Circle event.** `flag.raised`, by any persona that may read the item,
   payload `target` (an event id, or a persona key for a flag on a member), `reason`
   (`harm`, `spam`, `privacy` or `other`) and an optional `note`. Visibility
   `role:warden+role:steward`, so the flagged member never learns who flagged them; the
   author reads their own flag as for every event. Flags on `order` content go to
   Wardens and Stewards granted in the `order` scope (ADR-025, Q-033). The queue groups
   flags by target, oldest first.
2. **A flag ends in one outcome**, written by a holder of `handle_flags`:
   `flag.dismissed` (payload `flags`, the ids it closes, and `reason`), `content.removed`
   (decision 3) or `sanction.imposed` (decision 4), the last two also naming `flags`.
   A flag no outcome names stays open in the queue.

### Removal and sanctions

3. **A Warden's removal erases like a redaction.** `content.removed`, payload `target`
   and `reason`, visibility `circle`. It is accepted only for Chronicle posts and
   comments, Quests, Musters and Quest updates in the same scope, never for Reports,
   Calls, Summons, grants, memberships or the Charter, whose payloads the authority and
   dispatch reducers need. The Keep and devices then delete the target's payload bytes
   as TASK-059 does for `event.redacted`, and the item shows as removed by a Warden
   with the reason. The author sees the removal and its reason (REQ-128).
4. **A sanction names one persona.** `sanction.imposed`, payload `member` (a persona
   key), `kind` (`warning`, `suspension` or `expulsion`), `until` (UTC milliseconds,
   suspensions only), `reason` and `flags`. Visibility
   `role:warden+role:steward+participants`, so the member reads it. In the `order`
   scope it needs `manage_order` and holds in every Circle and in `order`.
5. **What a sanction does.** A warning changes nothing but the record. A suspension
   holds for the member's events in that scope with a lamport above the sanction's:
   the Keep refuses them while its own clock is before `until`, except
   `sanction.appealed`, `membership.left` and redactions of their own events; reducers
   ignore those with `created_at` before `until`; the member's grants do not count
   meanwhile, and matching skips them, which is ADR-023's sanction filter. The member
   still reads the Circle. An expulsion moves the membership to `gone` in the reducer,
   and a later `membership.joined` by that persona lands in `requested` whatever the
   join mode, until the sanction is lifted. The Keep decides on sync (REQ-123): a
   device that forward-dates `created_at` is refused there.
6. **One appeal, to another Steward.** `sanction.appealed`, by the member, payload
   `sanction` and `text`, visibility `role:steward+participants`; the first in protocol
   order counts. `sanction.reviewed`, by a holder of `manage_members` who did not
   impose the sanction, payload `sanction`, `upheld` (a boolean) and `reason`. A lifted
   sanction stops counting from the review's position. An Order-wide sanction is
   appealed to a Seneschal who did not impose it. With no such reviewer the appeal
   waits, and the console says so.

### The audit log

7. **The log is the scope's headers, served without payloads.** A header carries type,
   author, entity, clocks and hashes, and no personal data (ADR-009), and it verifies
   alone. A new route, `GET /audit?scope=&cursor=`, serves a holder of
   `view_audit_log` every header in the Circle's scope, payloads withheld. The device
   keeps them apart from its event store, so a withheld payload never reads as a
   redaction, and shows a log filterable by who, what, when and entity, with the
   knightly name of each event type. A Steward therefore sees that a Report was
   assessed, a Call opened or a Summons answered, and by whom, never what any of them
   says. Offline it shows what last synced.
8. **"Who saw it" is the Keep's first-delivery record.** The Keep records, per persona
   and event, the first time it served an event with `role:` or `participants`
   visibility in a Circle's scope. It is operational data, not an event, and
   `GET /audit` serves it with the headers as "delivered to". What a device does after
   delivery is not seen. Who was shown as a candidate stays unrecorded in r1, because
   ranking runs on the Marshal's device (ADR-023, decision 14).

### The consoles

9. **Circle administration adds no member events.** Search runs on the device over
   memberships and cards. Admitting is `membership.admitted`, declining or removing is
   `membership.removed`, an Accolade is the `gallant` grant, a regulated craft is
   `craft.confirmed`, roles are grants and revocations, Quest publication is ADR-026's.
   Each member shows role history from grants and sanction history from decision 4.
10. **Settings edit the Charter fields that exist**: name, description, rules, area,
    `join`, `intake`, `emergency`, `squires_post`, `deed_notices` and `quests_direct`.
11. **Bulk invites carry a use count.** The invite statement of ADR-020, decision 6
    gains an optional `uses` (1 to 500, absent reads as 1). Each nonce admits up to
    `uses` joins in event order; later ones land in `requested`. The console shows one
    code for a list of people, revocable by revoking the grant it cites.
12. **Export.** A Steward's device writes, as newline-delimited JSON, every event of
    the Circle it may read in full, plus the audit headers. Moving a Circle with its
    restricted events stays the operator's restore (TASK-010).
13. **Keep administration.** `GET /keep/status`, for a persona holding `manage_order`,
    returns per hosted Circle its recognition, event count and bytes stored, plus sync
    health (sessions, push refusals), the last backup time the host's backup job
    records (absent reads as unknown) and the software version. It returns no persona
    key and no payload, and `manage_order` still opens no Circle scope (REQ-131).
    Founding approvals and the skill list use `circle.recognized` and `skill.set`.
14. **Overview figures are counts with small cells hidden.** A Steward's device counts
    from audit headers: Reports by event state, time to first assessment, time from
    Call to confirmed Summons, Calls with a Deed against Calls closed, distinct Gallants
    with a Deed in 30 days. `/keep/status` returns the same figures Order-wide. One pure
    function in `packages/protocol` shows any count below five as "fewer than 5" on
    both sides (REQ-132).
15. **Offline.** Every decision above is an event and queues; it shows as pending until
    the Keep accepts it (REQ-134). Queues, the log and member records read offline.

### Not in r1

16. Retention of closed Calls (REQ-116) needs payload deletion by a clock that devices
    can follow, and belongs with TEST-025. Matching weights and Summons timings stay
    constants (ADR-023, decisions 7 and 11). Editing the Keep descriptor and Keep list
    waits for r2 (SPEC-006). Importing a list of Musters and recurring Musters (REQ-127,
    REQ-133) go with TEST-018's next revision. SPEC-012 and SPEC-014 say so if this is
    accepted.

## Options considered

- **Give Stewards the Warden and Marshal reads.** It would put every Report in front of
  every Steward, against SPEC-013. Rejected for headers.
- **The device writes an `opened` event when a Report or Call is read.** It records
  intent rather than delivery, depends on an honest device, and adds an event per look.
  Rejected for the Keep's delivery record, which it can attest.
- **A `post.hidden` event that keeps the bytes.** Harmful content would stay in every
  log. Rejected, as ADR-025 rejected `post.deleted`.
- **Suspension as a role revocation.** It only touches role holders and loses `until`.
  Rejected.
- **One invite per person for bulk invites.** It works with no format change but means
  printing hundreds of codes. Rejected for `uses`.

## Consequences

- Protocol: `flag.raised`, `flag.dismissed`, `content.removed`, `sanction.imposed`,
  `sanction.appealed`, `sanction.reviewed`; a sanction reducer read by the membership,
  authority and matching reducers; the invite's `uses`; the count-suppression function.
  Vectors regenerate.
- Keep: `GET /audit` and the delivery table; `GET /keep/status`; refusals by sanction;
  payload deletion on `content.removed`.
- A sanction binds one persona. A member's other persona is untouched, by design
  (REQ-034).
- The Keep learns who reads which restricted event, which it could already infer from
  pulls; now it keeps it, and Stewards see it.

## Points for the owner

1. The audit log as headers without payloads (decision 7): Stewards see who did what
   and when, never content.
2. "Who saw it" is first delivery by the Keep; candidates shown stay unrecorded
   (decision 8).
3. A Warden's removal erases the bytes, widening author-only redaction (decision 3).
4. An appeal goes to a Steward other than the one who imposed the sanction (decision 6).
5. The list in decision 16 stays out of r1.

## Validation

TEST-021: member management, settings, a flag through removal, suspension and appeal,
the Keep console, a bulk invite with `uses`, export, each action in the audit log with
its delivery records, and counts below five hidden. TEST-020 cells for `handle_flags`
and `view_audit_log` in the Keep and the client, including a Seneschal refused
`GET /audit` for a Circle it is not a Steward of.
