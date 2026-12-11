---
id: SPEC-009
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: The Marshal's dispatch console: matching Gallants to a Call by skills and distance, sending Summons, tracking to a recorded Deed.
tags: [area/dispatch, area/search, area/admin, phase/r1, phase/r3]
related: [ADR-013, ADR-014, ADR-023, SPEC-007, SPEC-008, SPEC-013, SPEC-016]
---

# SPEC-009: Dispatch and matching

The owner's requirement: a dispatch admin area where users with the dispatcher role see
and match profiles for a particular role, close to the location and with the skills
needed; the dispatcher notifies them, or later an algorithm does.

## Console layout

1. Queue: open Calls for the Marshal's Circles, sorted by urgency and age, with filters.
2. Call detail: need, crafts, number of Gallants required, time window, map, history.
3. Candidates: a ranked list and a map of matching Gallants, each with the reasons for the
   match.
4. Summons tracker: who was asked, who accepted or declined, time remaining.

## Matching

Hard filters, applied first:

- member of the Call's Chapter, or of a Fellowship the Marshal chose to include;
- has every required craft (confirmed, if regulated and the Call is sensitive);
- status Gallant, and named persona, if the Call is sensitive (REQ-039);
- available in the Call's time window and not "away";
- the Call's location is within the Gallant's travel radius, measured between cells;
- not sanctioned, and not already summoned to this Call.

Ranking of the remaining candidates, as a weighted score whose parts are shown:

| Signal | Effect |
|---|---|
| Distance band (same cell, neighbor cell, further) | closer ranks higher |
| Craft level and optional crafts matched | higher ranks higher |
| Shared language with the person in need | ranks higher |
| Means required (for example a car) | ranks higher if present |
| Recent load (Summons accepted in the last 14 days) | heavier load ranks lower, to spread work |
| Response history (accept and completion rates) | reliable ranks higher |

Weights are configuration of the Circle, with defaults shipped in the protocol package.

How this is built is decided in ADR-023: the roster a Marshal matches against, what a
Summons carries, how the address is released, and how a Deed is recorded. In r1
(ADR-023, decisions 7, 12 and 14) the weights are the shipped defaults and a Circle
cannot change them, the "means" signal and the sanction filter are not built, the
thread of REQ-147 runs between the Marshal and one Gallant, and the log of REQ-093
does not record who was shown as a candidate or who looked at a Call.

## Requirements

### REQ-085: Matching by skills and location
For any open Call the console produces the filtered, ranked candidate list above within
one second for a Chapter of 2,000 members, online or offline. Phase r1. Must. Verified by
TEST-015.

### REQ-086: Every match is explained
Each candidate shows why they matched and how the score is composed. A Marshal can adjust
filters (radius, include a Fellowship, relax an optional craft) and see the list change.
Phase r1. Must. Verified by TEST-015.

### REQ-087: Candidates are shown with their visor respected
Masked candidates appear with alias, crest, crafts, distance band and trust marks only. No
view in the console shows a precise home location for any Gallant. Phase r1. Must.
Verified by TEST-027.

### REQ-088: The Marshal sends Summons
The Marshal selects one or more candidates and sends each a Summons containing the redacted
Call summary and a reply-by time. Summons can be sent to several candidates at once with
"first to accept" or "need N" rules. Phase r1. Must. Verified by TEST-016.

### REQ-089: Accepting a Summons is an explicit exchange
A Gallant accepts or declines in one action, online or offline. On acceptance they choose
what contact details to release; only then do they receive the address and contact of the
person in need. Declining needs no reason and has no penalty shown to others. Phase r1.
Must. Verified by TEST-016.

### REQ-090: Over-acceptance is resolved predictably
If more Gallants accept than are needed, for example after offline replies, the earliest
acceptances by the conflict rule (REQ-025) are confirmed and the others are thanked and
released without receiving the address. Phase r1. Must. Verified by TEST-026.

### REQ-091: Unanswered Summons escalate
When a Summons expires or is declined, the console proposes the next candidates. A Call
with no assignee after a time set by the Circle is highlighted to all Marshals of the
Chapter. Phase r1. Must. Verified by TEST-016.

### REQ-092: A Call ends in a Deed
The Gallant marks the help as done with an optional note; the Marshal, or the feedback of
the person helped, confirms it. A confirmed Deed is recorded on the persona that acted.
Phase r1. Must. Verified by TEST-016.

### REQ-093: Dispatch is fully audited
Who saw a Call, who was shown as a candidate, who was summoned, and every state change are
recorded and visible to Stewards (SPEC-014). Phase r1. Must. Verified by TEST-021.

### REQ-094: Algorithmic suggestions, then algorithmic dispatch
In r1 the ranking only orders the list. In r3 the system may pre-select candidates and,
for Call categories that the owner and the Circle have approved as low-risk, send Summons
itself, with a Marshal able to override and every automatic action marked as such
(PRIN-006, ADR-014). Phase r3. Should. Verified by a test to be defined in r3 planning.

## Encoding choices made in TASK-049

- A card is `profile.set` in a Circle's scope on `cardEntity(scope, key)`; a field
  written empty is unset. It counts while the author's membership stands as the log
  ends, so a member who left or was removed has no card.
- `summons.sent` carries `call`, `gallant`, `summary` (exactly `crafts`, `cell`, `when`,
  `urgency`, `sensitive` and optionally `when_detail`) and `reply_by`, a time in
  milliseconds. Whether the persona is a member is read as the log ends; Gallant status
  and the named visor for a sensitive Call are read just below the Summons' clock.
- `summons.confirmed` carries `fields`: `description`, `place`, `contact` and optionally
  `point`, `contact_time`, `notes`. A confirmation past the Call's count is skipped as
  `superseded` and its Summons stays `accepted`; a later confirmation may still take a
  place that was freed.
- Skip reasons of dispatch: `unauthorized`, `not_a_circle`, `no_call`, `closed`,
  `not_summonable`, `no_summons`, `superseded`.
- A reader who was served less takes what it holds: a Summons whose Call the reader
  holds no opening event for is not checked against it (the sensitive mark is then
  read from the summary), and a Deed whose Summons the reader holds no sending event
  for is counted. The Keep holds both and refuses on arrival (TASK-051).
- `report.feedback` carries `helped` (`yes` or `no`) and optionally `note`, is accepted
  while the Report is qualified and leaves its state; the latest answer is kept.
- A Call's state has `status` (`open`, `closed`), `outcome` and `taken`, the places
  held by Summonses that are confirmed or done.

## Encoding choices made in TASK-051

- To decide on an event the Keep reads its entity and, to three steps, the entities
  named by the payload fields `call`, `report` and `summons`, with the scope's role and
  membership events. It reads no other Summons of the Call, so a confirmation past the
  Call's places is taken in and left to the reducers, which keep the first.
- Refused on `/push`: `not_a_member` and `not_card_entity` for a card; `not_summonable`,
  `closed` and `unauthorized` for a Summons and its steps; `no_call` for a Summons whose
  Call the Keep does not hold or that does not stand; `no_summons` for a Deed whose
  Summons the Keep does not hold or that its Gallant has not marked done.
- "Closed" is by protocol order: a Summons that sorts before the closure stands.
- SPEC-013's row "Be summoned to a Call" is tested by who a Summons names, once for a
  plain and once for a sensitive Call. For a sensitive Call the persona needs Gallant
  status and the named visor whatever other role they hold (ADR-023, decision 8), so
  the test's Herald is a Gallant too.

## Encoding choices made in TASK-050

- A card's `languages` is a list of language tags separated by spaces; `radius` is 5,
  10 or 25, in kilometres. A Call's `crafts` are all required.
- Reach: with a radius, the distance between the centres of the Call's cell and the
  member's cell is at most the radius; without one, the member's own cell or one that
  touches it. The member's own cell is always in reach.
- Availability, by Q-019's default: a member away until a later date is excluded. For a
  Call whose `when` is `now`, a member who gave a weekly pattern but has neither
  "available now" on nor any part of today is excluded as unavailable; a member who
  gave no availability is kept. Today is the Marshal's calendar day.
- Exclusion reasons: `missing_craft`, `unconfirmed_craft`, `not_a_gallant`, `masked`,
  `away`, `unavailable`, `no_area`, `out_of_reach`, `already_summoned`. A Marshal may
  relax `out_of_reach` and `unavailable`.
- Points: distance 30, 20 or 10 by band; the mean craft level at 4, 8 or 12; a shared
  language 10; available now 10 or today 5; minus 5 for each Summons accepted in the
  last 14 days, to minus 20; up to 10 for the share of past Summons answered and
  completed. Ties are listed by persona key.

## Choices made in TASK-054

- A Summons carries `turn`, its place among the scope's acceptances in protocol order.
  The device of the Marshal who sent it confirms accepted Summons in that order while
  the Call has a free place, on every sync (ADR-023, decision 10).
- An acceptance the Call has no place for is released by that same device with
  `summons.withdrawn` (REQ-090). A Gallant's device, which is served no Call, shows a
  Summons withdrawn after it was accepted and before any confirmation as released;
  the console shows an accepted Summons of a full Call the same way.
- A Call carries `helped`, the reporter's latest feedback. A Marshal is served the
  feedback and not the Report, so for a Report the reader holds no submission of, the
  latest feedback it was served is taken, as the Keep admitted it (decision 13).
- The reply time is 30 minutes and an open Call nobody was confirmed for is marked
  after 60 minutes; both are constants of the web app in r1 (decision 11).
- The console ranks the whole roster and draws the first 20 candidates and the first
  20 members left out.
- Not built: sending several Summons in one step, a mark on Summons that have not left
  the device yet, the radius filter and "include a Fellowship" (TASK-055).

## Choices made in TASK-055

How ADR-023, decision 15, is encoded. Q-031 asks the owner to confirm the first three.

- `summons.sent` may carry `fellowship`, the assisting Fellowship's scope. It is text,
  not a key, so it names no participant. Without it a Summons to a persona who is no
  member of the Chapter is refused as before.
- Only the Keep holds both logs, so only the Keep checks that the agreement stands and
  the Gallant is the Fellowship's member, when the Summons arrives. Devices take the
  Summons as served. A summoned member of a Fellowship is served none of the Chapter's
  grants, so for a Summons naming a Fellowship their device also takes a Marshal's
  steps as served when it does not hold the grant cited.
- The Chapter's Marshal is served the Fellowship's Charter with the roster events: its
  join mode decides who a join made a member. Cards are served as the Fellowship's own
  Marshal reads them, availability and travel radius included.
- A sensitive Call is never sent to a Fellowship's member (REQ-067).
- Any holder of `manage_members` may agree; only the author of an agreement can end
  it, because only an author may redact their event. Kinds are not checked: the
  reducer does not know them. The web app accepts only a Chapter's Circle code.
- After the end the Keep still lists the Fellowship's scope to the Chapter's Marshals
  and serves only the agreements and their redactions, so a device learns of the end.
  It keeps the roster events it already held and no longer uses them. A new agreement
  restarts that scope's pull (as decision 16 does for a change of standing).
- A device pulls every Circle its Keep lists for the persona, not only those it
  joined, and pushes to them.
- Not built: a Fellowship's name on the Marshal's console or on the Summons.

## Offline

A Marshal's device holds the Circle's open Calls and coarse roster (REQ-050), so matching
and writing Summons work offline. Summons are delivered when the device syncs; the console
shows which Summons have not left the device yet. A Gallant answers offline; the address
reaches them once their acceptance has synced and a Marshal's confirmation has come
back (ADR-023, decision 17).
