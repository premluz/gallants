---
id: ARC-TASKS-2026
type: archive
status: archived
owner: gmem
date: 2026-12-07
summary: Archived tasks for 2026. Not loaded by default; search with --include-archive.
tags: [area/memory]
related: []
---

# Archived tasks, 2026

Moved here by `tools/gmem.py archive`. IDs stay valid. Do not edit.

### TASK-027: Placeholder "Answer the Call" kept on the device
- status: done
- phase: r0
- owner: agent (Opus 5.5), by owner decision of 2026-12-06 (a clickable placeholder before the TASK-012 gate)
- depends: TASK-005 (it changes the existing Calls screen)
- implements: none; a throwaway that TASK-018 replaces with Summons (REQ-088, REQ-089)
- acceptance:
  - [x] Answering a Call records an offer on the device only, with no contact details and nothing sent (PROG-031)
  - [x] The offer can be withdrawn and survives a reload with the network off (PROG-031)
  - [x] The offered state passes the WCAG 2.2 AA scan and `astryx doctor` (PROG-031)
- evidence: PROG-031

### TASK-028: Root secret and the browser vault
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-005 (it builds on the protocol core as it stands)
- implements: REQ-030 (browser half), part of TASK-013
- acceptance:
  - [x] A root secret is generated on the device and gives both personas (PROG-032)
  - [x] In the browser it rests encrypted under a non-extractable key and opens again after a restart of the page (PROG-032)
  - [x] An existing account is never overwritten; a missing or malformed secret fails loudly (PROG-032)
- evidence: PROG-032
- note: TEST-004 is not met by this alone: see Q-016.

### TASK-029: Recovery phrase
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-028
- implements: REQ-032 (a), ADR-017, part of TASK-013
- acceptance:
  - [x] The root secret is shown once as a phrase and the phrase restores both personas on a clean device (PROG-035, PROG-036)
  - [x] A mistyped phrase is refused by its checksum (PROG-033, PROG-036)
- evidence: PROG-033, PROG-035, PROG-036
- note: That the restored keys equal the original ones is shown by a unit test; the
  browser run shows the flow ends with an account on the clean device. History returns
  with the first sync (TASK-034, PROG-037).

### TASK-030: Registration flow on the web
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-028, TASK-033
- implements: REQ-031, REQ-033, REQ-065, part of TASK-013
- acceptance:
  - [x] With the network off a new member gives an alias, a craft and an area and lands in their profile (PROG-035)
  - [x] Both personas exist and the first profile events are signed and kept in the local store (PROG-035)
  - [x] The flow passes the WCAG 2.2 AA scan and `astryx doctor`, and says what happens offline (PROG-035)
- evidence: PROG-035
- note: Crafts and places are short invented lists until TASK-014. The Order's founding
  key is a development constant (Q-018). One tab at a time: a second tab cannot open the store.

### TASK-033: Local store in the web app
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-005 (it wraps the local store as it stands)
- implements: REQ-045 and REQ-046 in the web client, part of TASK-013
- acceptance:
  - [x] The page records a signed event in a store worker on the origin private file system and reads the profile back (PROG-034)
  - [x] The profile is still there after the store is closed and reopened (PROG-034)
  - [x] A malformed request is refused with a message and the store keeps working (PROG-034)
- evidence: PROG-034
- note: No screen uses it yet. Open for TASK-030: the production build of the worker, the
  WebAssembly file in the offline precache, and where the Order's founding key comes from.

### TASK-034: The web app syncs with a Keep
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-033, TASK-030
- implements: REQ-046, REQ-053 (first sight of it), the phrase path of TEST-005, part of TASK-013
- acceptance:
  - [x] A profile made on one device reaches the Keep, and a clean device with the same keys pulls it (PROG-037)
  - [x] An unreachable Keep is reported on the screen, nothing is lost, and the event is sent once the Keep is in reach (PROG-037)
  - [x] A device restored from its recovery phrase shows its coat of arms after syncing (PROG-037)
  - [x] The Keep answers a browser on another origin and still demands a session (PROG-037)
- evidence: PROG-037
- note: Choices are in SPEC-005. Only the masked persona syncs. The sync line is on the
  Coat of arms screen only, not yet on every screen as REQ-053 asks.

### TASK-035: Edit the coat of arms
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-030, TASK-034
- implements: REQ-066 (levels, from a stand-in list), REQ-068 (cell only), part of TASK-014
- acceptance:
  - [x] With the network off a member adds a craft with a level, gives one up and changes the area, and it is so after a reload (PROG-038)
  - [x] The edit is one signed event with only the changed fields, continuing the same profile (PROG-038)
  - [x] After a sync another device with the same keys shows the edited coat of arms (PROG-038)
  - [x] The editor passes the WCAG 2.2 AA scan and `astryx doctor` (PROG-038)
- evidence: PROG-038

### TASK-036: Availability on the coat of arms
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-035
- implements: REQ-069, part of TASK-014
- acceptance:
  - [x] With the network off a member turns "available now" on, sets "away until" and changes the weekly pattern, and it is so after a reload (PROG-039)
  - [x] Each switch is one action and one signed event with `role:marshal` visibility, continuing the same profile (PROG-039)
  - [x] After a sync another device with the same keys shows the same availability (PROG-039)
  - [x] The availability controls pass the WCAG 2.2 AA scan and `astryx doctor` (PROG-039)
- evidence: PROG-039
- note: Choices are in SPEC-007. Masked persona only. When "available now" lapses and
  what hours the parts of a day mean are open (Q-019).

### TASK-037: The named persona's coat of arms
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-036
- implements: REQ-070, REQ-033, part of REQ-034, part of TASK-014
- acceptance:
  - [x] With the network off a member gives a real name and gets a second coat of arms, kept after a reload; the first one is unchanged (PROG-040)
  - [x] Each persona's events are signed by its own key in its own scope, and no event or sync request of one carries the other's key (PROG-040)
  - [x] A sync sends each persona's events only in that persona's own session (PROG-040)
  - [x] After a sync a device restored from the phrase shows both coats of arms (PROG-040)
  - [x] The new screens pass the WCAG 2.2 AA scan and `astryx doctor` (PROG-040)
- evidence: PROG-040
- note: Choices are in SPEC-007 and SPEC-005. This is the part of REQ-070 that one
  device can show. TEST-006 itself (a second member watching data and traffic in a
  shared Circle) needs Circles (TASK-015) and is not run.

### TASK-038: The craft list as events
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-037
- implements: REQ-066 (the shared list), REQ-067 (the regulated mark), part of TASK-014
- acceptance:
  - [x] A craft set by a Seneschal in the Order's scope is reduced into the list; one set without that authority is not, in any arrival order (PROG-041)
  - [x] A device that has never met a Keep still offers the list bundled with the build, offline (PROG-041)
  - [x] After a sync a craft the Seneschal added can be picked, and a regulated craft shows as unconfirmed on the coat of arms (PROG-041)
  - [x] The screens pass the WCAG 2.2 AA scan and `astryx doctor` (PROG-041)
- evidence: PROG-041
- note: Choices are in SPEC-003 and SPEC-007. Not built: suggesting a craft, a
  Steward's confirmation of a regulated craft (needs TASK-015), any screen for a
  Seneschal to edit the list.

### TASK-039: Circles in the protocol
- status: done
- phase: r1
- owner: agent (Opus 5.5)
- depends: TASK-038
- implements: ADR-020 decisions 1 to 8, REQ-026, REQ-038, REQ-111, REQ-112, REQ-119, REQ-122, part of TASK-015
- acceptance:
  - [x] A Circle's events count only under its founding key and after a Seneschal's recognition, in any arrival order (PROG-048)
  - [x] Joining (open, by request, by invite), admitting, leaving and removing follow the membership machine; an invite admits once, before it expires, while its Steward holds the grant (PROG-048)
  - [x] A `gallant` grant counts only after two vouches; Warden, Marshal and Steward only for a named visor with Gallant status (PROG-048)
  - [x] Property tests show order independence with all of these mixed; vectors regenerated (PROG-048)
- evidence: PROG-048
- note: Details beyond ADR-020 are in SPEC-012 (a repeat join changes the visor; an
  invite carries the Steward's lamport). The Keep loads joins, vouches and the Charter
  for its checks but does not yet refuse unrecognized Circles (TASK-040).

### TASK-040: The Keep holds Circles
- status: done
- phase: r1
- owner: Opus 5.5
- depends: TASK-039
- implements: ADR-020 decisions 2, 9, 10, REQ-120, REQ-123, part of TASK-015
- acceptance:
  - [x] The Keep refuses events in an unrecognized Circle and events by a revoked role holder
  - [x] A reader gets only what its membership and roles admit, headers included; `hello` lists only its Circles
- evidence: PROG-049

### TASK-041: Circles on the web
- status: done
- phase: r1
- owner: Opus 5.5
- depends: TASK-040
- implements: REQ-111, REQ-112, REQ-115, REQ-124, the web path of TEST-019, part of TASK-015
- acceptance:
  - [x] Found a Chapter, invite by code offline, vouch twice, confirm an Accolade, grant and revoke a Marshal, see role holders, end to end against a local Keep
  - [x] The screens pass the WCAG 2.2 AA scan and `astryx doctor`
- evidence: PROG-050

### TASK-042: The permission matrix holds everywhere
- status: done
- phase: r1
- owner: Opus 5.5
- depends: TASK-041
- implements: TEST-020, REQ-120, REQ-121, part of TASK-015
- acceptance:
  - [x] A generated test per matrix cell of the actions built so far: the client hides the action, the Keep refuses the event and the read, a Keep administrator included
- evidence: PROG-051
- note: 7 of 15 actions, read from SPEC-013's own table (120 cells, Seneschal
  included). The other 8 are `test.todo` cells in `apps/keep/src/matrix.test.ts`, moved
  to the tasks that build them (FACT-047).

### TASK-043: Reports in the protocol
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-039
- implements: ADR-021 decisions 3, 6 and 8, part of TASK-016
- acceptance:
  - [x] `report.submitted` carries the form as `fields`; a payload without the required fields is refused
  - [x] A visibility joining audiences with `+` verifies, and `canRead` admits a reader of any of them; an unknown audience admits no one
  - [x] `report.withdrawn` and unasked `report.info_added` follow ADR-021 decision 8, by the creator only
  - [x] Property tests show a Report's state is independent of event order with creator and Warden steps mixed; vectors regenerated
- evidence: PROG-054

### TASK-046: Qualification and Calls in the protocol
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-043
- implements: ADR-022 decisions 1 to 7 and 9, part of TASK-017
- acceptance:
  - [x] `report.assessed` is accepted from a Warden in review, leaves the state, and the assessed Report is the form with assessments laid over it in protocol order
  - [x] `call.opened` stands only when the Report's accepted qualification names it and the same Warden signed both; never in the `order` scope
  - [x] `report.merged` is accepted only into another Report that still stands
  - [x] `report.transferred` ends the original; a key named as `reporter` may add information and withdraw, and is a participant
  - [x] The duplicate function flags by contact, by cell and craft, and by shared words, inside 72 hours only
  - [x] Property tests show Report and Call state independent of event order; a reporter is never shown an assessment or a Call; vectors regenerated
- evidence: PROG-060

### TASK-049: Roster cards, Summons and Deeds in the protocol
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-046
- implements: ADR-023 decisions 1 to 4 and 8 to 14, part of TASK-018
- acceptance:
  - [x] A card is `profile.set` in a Circle's scope on the entity derived from the scope and the member's key, counted only from a standing member; `craft.confirmed` holds until redacted; a roster reducer joins cards, status, visor and confirmations
  - [x] `summons.sent` carries `summary` and `reply_by` and stands only for an open Call and a persona who may be summoned to it (Squire for non-sensitive; Gallant with the named visor for sensitive)
  - [x] At most the Call's `gallants` count of `summons.confirmed` stand, in protocol order; the rest are superseded; a decline after accepting frees the place
  - [x] `summons.note`, `summons.done`, `report.feedback`, `deed.recorded` (only for a done Summons) and `call.closed` (Summons to a closed Call refused) reduce as decided
  - [x] A Gallant is never shown a Call or another's Summons; a non-Marshal is never shown availability; property tests show the state independent of event order; vectors regenerated
- evidence: PROG-064

### TASK-050: Matching in the protocol
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-049
- implements: ADR-023 decisions 5 to 7, REQ-085, REQ-086, part of TASK-018
- acceptance:
  - [x] One pure function returns every member as a candidate with a score and its parts, or as excluded with the reason
  - [x] The hard filters and the ranking signals of decisions 6 and 7 each have a test; unconfirmed regulated crafts and masked personas are excluded from a sensitive Call
  - [x] 2,000 invented members are matched in under one second, measured in Node.js and recorded
- evidence: PROG-065

### TASK-051: The Keep enforces dispatch
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-049
- implements: ADR-023 decisions 1, 3, 8 to 14, ADR-024, part of TASK-018
- acceptance:
  - [x] ADR-024: a Marshal's device holds the one Call the Wardens hold, after one qualification and after two rival ones; the Keep refuses a `call.opened` whose qualification does not stand
  - [x] The Keep refuses a card from a non-member, a Summons naming a persona who may not be summoned, a confirmation or Deed from a non-Marshal, and a Summons to a closed Call
  - [x] TEST-020 cells for `be_summoned` and `dispatch_calls` pass in `apps/keep/src/matrix.test.ts` (FACT-047)
  - [x] A Gallant is served their own Summons and no Call; a member who is no Marshal is served no availability
  - [x] The scenarios pass on SQLite and PostgreSQL
- evidence: PROG-067
- note: the matrix test now covers 8 of 15 actions; 7 wait as `test.todo` cells.

### TASK-052: A change of standing restarts the scope's pull
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-046
- implements: ADR-023 decision 16
- acceptance:
  - [x] A device that reduces a grant, revocation, admission or removal naming its own persona drops that scope's cursor and pulls from the start; nothing is applied twice
  - [x] On a revocation the device deletes what it may no longer read
  - [x] In the evidence run a member made a Warden is shown the Reports written before the grant
- evidence: PROG-068
- note: a pull restarts at most once. A removed member's device is never served the
  removal, so it deletes nothing (Q-030).

### TASK-053: Cards and the roster on the web
- status: done
- phase: r1
- owner: agent (Fable 5.2)
- depends: TASK-049, TASK-051
- implements: ADR-023 decisions 1 to 4, REQ-072, REQ-115, part of TASK-018 and TASK-014
- acceptance:
  - [x] Joining a Circle and editing the profile write the card; leaving empties it; the profile has languages and a travel radius
  - [x] The Circle page lists members by name or alias with crafts and trust marks, filtered by craft, language and area, offline
  - [x] A Steward confirms a regulated craft and withdraws the confirmation
  - [x] No WCAG 2.2 AA violations on the roster in the four appearances
- evidence: PROG-069
- note: the card is the whole profile in every Circle; choosing per Circle what a card
  shows is not built and no task holds it. The radius and availability go to Marshals
  only, so the evidence run's Warden does not read them; unit tests cover that split.

### TASK-056: The Chronicle in the protocol
- status: done
- phase: r1
- owner: agent (Opus 5.5)
- depends: TASK-039
- implements: ADR-025 decisions 1 to 8, part of TASK-019
- acceptance:
  - [x] `post.published`, `post.edited`, `post.pinned`, `comment.added`, `comment.edited`, `reaction.set` and `notice.posted` have schemas; a Chronicle reducer applies the authority of decisions 2 to 8, Charter fields `squires_post` and `deed_notices` included
  - [x] Redacting a post or comment leaves a tombstone; only the author edits; the last reaction per member and the last pin win in protocol order; property tests show the state independent of event order
  - [x] The `members` audience is read only by members of the Order; `order` is unchanged; vectors regenerated
- evidence: PROG-073
- note: Encoding choices in SPEC-010, "Choices made in TASK-056"; Q-032 asks the owner
  to confirm them.

### TASK-057: The Keep holds the Chronicle
- status: done
- phase: r1
- owner: agent (Opus 5.5)
- depends: TASK-056
- implements: ADR-025 decisions 1, 2, 5, 8 and 9, part of TASK-019
- acceptance:
  - [x] The Keep serves `members` only to members of the Order and refuses Chronicle events the reducer would skip
  - [x] Images are uploaded by SHA-256, refused as `missing_media` when cited before upload, served only to a reader of an unredacted citing event, and dropped when nothing cites them
  - [x] TEST-020 cells for read_order_content, post_in_circle and publish_circle_news pass in `apps/keep/src/matrix.test.ts`
- evidence: PROG-074, PROG-075

### TASK-058: The Chronicle on the web
- status: done
- phase: r1
- owner: Opus 5.5
- depends: TASK-057
- implements: ADR-025 decisions 9 to 11, SPEC-010, part of TASK-019
- acceptance:
  - [x] The feed merges the Order and the member's Circles, pinned first, with filters by Circle and kind; posting, editing, deleting, commenting and reacting work and queue offline
  - [x] Images are re-encoded on the device with no location metadata; the composer warns on a phone number or address
  - [x] The client hides the actions of the three TEST-020 cells by the same table; TEST-017 passes in the evidence run
- evidence: PROG-076, PROG-077, PROG-078

### TASK-059: Redaction erases payload bytes on the Keep and the device
- status: done
- phase: r1
- owner: Opus 5.5, by owner decision of 2026-12-11
- depends: TASK-057
- implements: ADR-009, REQ-024, part of TEST-002 and TEST-025
- acceptance:
  - [x] A redaction by an event's author in its scope deletes that event's payload bytes from the Keep's storage, SQLite and PostgreSQL, whichever of the two arrives first; the header and signature stay and still verify
  - [x] The device store does the same for the events it records and pulls, and serves the tombstone to its reducers
  - [x] A redaction by anyone else, or of a redaction, erases nothing
- evidence: PROG-079
- note: Backups (TEST-025's "next backup cycle") and erasing on account deletion are not covered; they belong to TASK-023.

### TASK-060: Quests and Musters in the protocol
- status: done
- phase: r1
- owner: Opus 5.5
- depends: TASK-039
- implements: ADR-026 decisions 1 to 9, part of TASK-020
- acceptance:
  - [x] The thirteen Quest and Muster event types have schemas; a reducer applies proposing, publishing (with the Charter's `quests_direct`), organizers, per-field edits, updates, closing and cancelling by the authority of decisions 2, 5 and 8
  - [x] Places and the waiting list follow decision 6 in protocol order; property tests show the state independent of event order, two members taking the last place included
  - [x] The `attendees` audience reads as decision 7 says; the ranking function of decision 9 is pure and shared; vectors regenerated
- evidence: PROG-081

### TASK-061: The Keep holds Quests and Musters
- status: done
- phase: r1
- owner: Opus 5.5
- depends: TASK-060
- implements: ADR-026 decisions 4, 7 and 9, part of TASK-020
- acceptance:
  - [x] The Keep refuses Quest and Muster events the reducer would skip, serves `members` Quest events beyond the Circle only once published to the Order, and serves `attendees` events only to attendees
  - [x] `GET /quests` returns what the persona may read, ranked by the shared function, on SQLite and PostgreSQL
  - [x] TEST-020 cells for join_quests and propose_quest pass in `apps/keep/src/matrix.test.ts`
- evidence: PROG-082

### TASK-062: Quests and Musters on the web
- status: done
- phase: r1
- owner: Opus 5.5
- depends: TASK-061
- implements: ADR-026 decisions 2 to 10, part of TASK-020
- acceptance:
  - [x] The grid and the list with distances, with filters kept in the address; propose, publish, join and answer work and queue offline, and the local search orders as the Keep does
  - [x] A Muster's calendar file; its exact place shown only to attendees
  - [x] The client offers join_quests and propose_quest by the same table; TEST-018 and the Muster case of TEST-026 pass in the evidence run
- evidence: PROG-083 to PROG-086

### TASK-063: Moderation and the audit log in the protocol
- status: done
- phase: r1
- owner: Opus 5.5
- depends: TASK-039
- implements: ADR-028 decisions 1 to 6, 11 and 14, part of TASK-021
- note: Choices are in SPEC-014 ("Choices made in TASK-063"), confirmed by the owner (FACT-061).
- evidence: PROG-088
- acceptance:
  - [x] The six flag, removal and sanction event types have schemas; a reducer applies flags and their outcomes, sanctions, one appeal and its review by the authority of decisions 2, 4 and 6
  - [x] Suspensions and expulsions act on membership, authority and matching as decision 5 says; removal is accepted only for the targets of decision 3; property tests show the state independent of event order
  - [x] The invite's `uses` admits as decision 11 says; the count-suppression function of decision 14 is pure and shared; vectors regenerated

### TASK-064: The Keep moderates and keeps the audit log
- status: done
- phase: r1
- owner: Opus 5.5
- depends: TASK-063
- implements: ADR-028 decisions 3, 5, 7, 8 and 13, part of TASK-021
- note: The backup job does not yet write `last_backup` to `keep_meta`, so the status reads it as unknown; that needs the exp005 stack run to verify. Overview figures (decision 14) go with TASK-065.
- evidence: PROG-089
- acceptance:
  - [x] The Keep refuses events of a suspended member by its own clock and deletes payload bytes on `content.removed`, on SQLite and PostgreSQL
  - [x] `GET /audit` serves headers without payloads and first-delivery records to holders of `view_audit_log` only; `GET /keep/status` serves operational data to `manage_order` with no persona key or payload
  - [x] TEST-020 cells for handle_flags and view_audit_log pass in `apps/keep/src/matrix.test.ts`, a Seneschal refused `GET /audit` for a Circle it does not steward included

### TASK-065: Moderation on the web
- status: done
- phase: r1
- owner: Opus 5.5
- depends: TASK-064
- implements: ADR-028 decisions 1 to 6 and 15, part of TASK-021
- note: Split to session size on 2026-12-12; the audit log and overview went to TASK-066,
  Circle administration and the Keep console to TASK-067. The queue covers the Circles a
  persona joined; the Order's queue and Order-wide sanctions moved to TASK-067. A removal's
  reason shows on the Moderation tab, not inline on the Chronicle's tombstone.
- evidence: PROG-090
- acceptance:
  - [x] Moderation: flagging, the queue grouped by target, dismissal, removal, sanctions and an appeal work and queue offline, pending until accepted
  - [x] The client offers handle_flags by the same table as the Keep

### TASK-066: The audit log and overview on the web
- status: done
- phase: r1
- owner: Opus 5.5
- depends: TASK-065
- implements: ADR-028 decisions 7, 8, 12, 14 and 15, part of TASK-021
- note: Two overview figures need Summons payloads a Steward cannot read, so the device
  counts the others and says so; who counts those two is Q-038.
- evidence: PROG-091
- acceptance:
  - [x] The audit log with delivery records, export, and overview counts with small cells hidden
  - [x] The client offers view_audit_log by the same table as the Keep

### TASK-067: Circle administration on the web
- status: done
- phase: r1
- owner: Opus 5.5
- depends: TASK-066
- implements: ADR-028 decisions 9, 10, 11 and 15, part of TASK-021
- note: Split to session size on 2026-12-12; the Keep console and the TEST-021 evidence
  run went to TASK-068. A join by Circle code can still sort before a Charter change the
  joiner cannot read (Q-027), so "request" mode is exercised through a used invite.
- evidence: PROG-092
- acceptance:
  - [x] Circle administration (search, admit, decline and remove, roles with their history), settings and bulk invites with `uses`
  - [x] The Order's moderation queue and Order-wide sanctions for those granted in the `order` scope

### TASK-068: The Keep console and TEST-021 on the web
- status: done
- phase: r1
- owner: Opus 5.5
- depends: TASK-067
- implements: ADR-028 decisions 13 and 15, part of TASK-021
- note: The evidence run found the Keep refusing every Report merge since TASK-064, fixed
  here. The roster's offline filter step fails in some full runs and not alone; see
  PROG-093. The Order-wide overview figures on `/keep/status` (decision 14) wait on Q-038.
- evidence: PROG-093
- acceptance:
  - [x] The Keep console: `GET /keep/status`, founding approvals and the skill list, for holders of `manage_order`
  - [x] TEST-021 passes in the evidence run

### TASK-069: Notifications in the protocol
- status: done
- phase: r1
- owner: Opus 5.5
- depends: TASK-060
- implements: ADR-029 decisions 1 to 3, part of TASK-022
- evidence: PROG-095
- acceptance:
  - [x] One table in `packages/protocol` maps the events and clocked conditions of decision 2 to their types, urgencies and audiences, with the leads and the wait as constants
  - [x] A pure function derives a persona's notifications from state, a clock and a first-pull baseline, once per type and entity, never for the persona's own events, with the first-pull exceptions of decision 3

### TASK-070: The Keep wakes registered devices
- status: done
- phase: r1
- owner: Opus 5.5
- depends: TASK-069
- implements: ADR-029 decisions 5, 6, 8 and 10, part of TASK-022
- evidence: PROG-096
- note: Uses `web-push` 4.0.0, approved by the owner (FACT-065) and checked (FACT-064).
  The table is `keep_push_devices`. TASK-071 still needs a route that gives the device
  the VAPID public key.
- acceptance:
  - [x] `PUT` and `DELETE /push` per persona session; `push_devices` in SQLite and PostgreSQL
  - [x] Wakes on accepted events to registered readers who did not author them and listed the type, and from a minute clock for the clocked types; coalesced per device; senders behind one interface, a test sender capturing bodies of a type and a nonce only; configured senders in `/keep/status`

### TASK-071: Notifications on the web and TEST-024 in the evidence run
- status: done
- phase: r1
- owner: unassigned
- depends: TASK-069, TASK-070
- implements: ADR-029 decisions 4, 7, 9 and 11, part of TASK-022
- note: The evidence run raises and lists all 14 types in a browser, with push bodies,
  preferences, quiet hours and both clocks (PROG-105, PROG-108). An awaited admission
  is listed by ADR-030, the answer to Q-040. A lost preference found in PROG-100's evidence runs is fixed
  (PROG-103). Headless Chromium sometimes drops a notification it accepted; the run
  delivers the wake again and reports the count (PROG-104).
- evidence: PROG-097, PROG-104, PROG-105, PROG-108
- acceptance:
  - [x] The notifications screen and badge, read marks and baseline in the store, preferences and quiet hours, web push registration and the service worker's fixed text per type
  - [x] TEST-024 on the web in the evidence run: each type raised once, everything on open with push off, push bodies checked, preferences and quiet hours, reminders from both clocks

### TASK-077: Account deletion and the retention timer
- status: done
- phase: r1
- owner: architect
- depends: TASK-059
- implements: REQ-041, TEST-025, RISK-04 of DOC-017
- note: ADR-034 is proposed (PROG-108): the member's device redacts what it authored;
  closed Calls are erased by a clock rule every node applies, signed by no one.
  Accepted (FACT-072), and ADR-036 with it (FACT-075). Built and shown (PROG-112).
  Deletion redacts the list of ADR-034's decision 2, not every event the member
  signed; settled so in Q-042 (FACT-077).
- evidence: PROG-112
- acceptance:
  - [x] A member deletes their account; its payloads leave the Keep and other devices at next sync, tombstones remain
  - [x] Closed Calls are redacted after the Steward's retention period, default 90 days
  - [x] TEST-025 passes, the backup cycle included

### TASK-080: The Keep checks what it stores as an image
- status: done
- phase: r1
- owner: unassigned
- depends: TASK-057
- implements: REQ-034, RISK-07 of DOC-017
- evidence: PROG-101
- acceptance:
  - [x] Bytes that are not one of the accepted image types are refused
  - [x] An image that still carries metadata segments is refused

### TASK-001: Create the project memory structure and tooling
- status: done
- phase: r0
- owner: architect
- depends: none
- implements: ADR-012, DOC-008
- acceptance:
  - [x] Instruction, state, handoff, tasks, progress, constitution, rules, tags, facts and questions files exist with valid front matter
  - [x] `tools/gmem.py` validates, indexes, searches, gives task context and archives
  - [x] Eight behavioral tests pass
  - [x] Strict validation of the repository reports zero errors
- evidence: PROG-001
- completed: 2026-12-05

### TASK-002: Write the full specification, decisions and first plan
- status: done
- phase: r0
- owner: architect
- depends: TASK-001
- implements: SPEC-001, PLAN-001
- acceptance:
  - [x] Every module in the owner's brief has a spec with numbered requirements and an offline section
  - [x] Every requirement names how it is verified
  - [x] Every architectural choice is an ADR with options, rationale and a validation path
  - [x] Astryx license and mobile support checked and recorded as facts with sources
  - [x] Strict validation reports zero errors
- evidence: PROG-002
- completed: 2026-12-05

