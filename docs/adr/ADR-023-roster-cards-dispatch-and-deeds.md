---
id: ADR-023
type: adr
status: accepted
owner: architect
date: 2026-12-10
summary: A member's card is copied into each Circle; a Summons carries a redacted summary, a Marshal's confirmation carries the address; a Deed is a Circle event; a role change restarts the scope's pull.
tags: [area/dispatch, area/profiles, area/search, area/privacy, area/sync, area/data-model, phase/r1]
related: [ADR-011, ADR-013, ADR-014, ADR-020, ADR-021, ADR-022, SPEC-003, SPEC-005, SPEC-007, SPEC-008, SPEC-009, SPEC-012, SPEC-013, REQ-025, REQ-035, REQ-037, REQ-039, REQ-043, REQ-050, REQ-067, REQ-070, REQ-071, REQ-072, REQ-080, REQ-083, REQ-085, REQ-086, REQ-087, REQ-088, REQ-089, REQ-090, REQ-091, REQ-092, REQ-093, REQ-115, REQ-116, REQ-117, REQ-147, TASK-014, TASK-018, TASK-049, TASK-050, TASK-051, TASK-052, TASK-053, TASK-054, TASK-055, Q-026, Q-028, FACT-051]
---

# ADR-023: Roster cards, dispatch and Deeds

## Status

Proposed on 2026-12-10 by the architect (Fable 5.2) for TASK-018, at the owner's
request, and accepted by the owner the same day (FACT-051). It adds to ADR-020 and
ADR-022 and supersedes nothing. It answers Q-026 and Q-028, and it narrows REQ-085, REQ-093, REQ-116 and REQ-147 for r1 (decisions 7, 12 and 14).

## Context

TASK-018 must let a Marshal match Gallants to a Call, summon them, and follow the Call
to a recorded Deed (SPEC-009; TEST-015, TEST-016, TEST-026). Four things stand in the
way.

- **No member can read another's profile** (Q-026). Profiles are written in the
  persona's own scope and the Keep serves a persona only the Order, its own scope and
  its Circles (ADR-020, decision 9). Matching and the roster (REQ-072, REQ-115) have
  nothing to read. Profiles also lack a language and a travel radius.
- **A Call stops at `open`** (ADR-022, decision 4). `summons.sent` exists with `call`
  and `gallant` only; nothing carries the summary a candidate may see (REQ-080), the
  address after acceptance (REQ-089), the contact a Gallant releases (REQ-037), a
  Deed (REQ-092) or feedback (REQ-083).
- **A device is not served what a new role lets it read** (Q-028). A newly granted
  Marshal would hold no earlier Call and no member's availability.
- **Nothing records that a regulated craft was confirmed** (REQ-067).

The constraints are the usual ones: reducers decide within one scope and never read a
clock (ADR-011), a Keep must be able to stop reading payloads in r2 (REQ-043), a
persona must not be linked to its sibling (REQ-070), and every step must work offline
(PRIN-002).

## Decision

### The roster

1. **A member's card is a copy of their profile in the Circle's scope.** The device
   writes `profile.set` events in the Circle's scope, signed by the persona that joined
   it, on one entity derived from the scope and that key as a membership's is. The
   reducer counts them only from a persona whose membership stands. Two events carry
   the card, as the profile's own do: visibility `circle` for the name or alias, crest,
   crafts with levels, area cell and `languages`; visibility `role:marshal` for
   availability and `radius`. The member chooses per Circle which of their crafts and
   languages go on the card; the default is all of them. When the profile changes, the
   device writes the changed fields to each Circle's card on its next write there, so a
   card can lag the profile while the device is offline. On leaving, the device writes
   the card's fields empty.
2. **Two profile fields are added.** `languages`, language tags separated by spaces,
   and `radius`, a distance in kilometres from a short list; without one a member is
   matched within their own cell and its neighbours.
3. **A Steward confirms a regulated craft in the Circle.** `craft.confirmed`, payload
   `member` and `craft`, by a holder of `manage_members`, visibility `circle`; the same
   holder withdraws it with a redaction. It says a credential was seen and stores none
   (REQ-067). It holds in that Circle only.
4. **The roster is a read model on the device** built from cards, memberships, grants,
   vouches and confirmations of the one scope. REQ-072's filters run over it offline.
   It shows `circle` fields to members and adds availability for Marshals.

### Matching

5. **Matching is one pure function in the protocol package** (ADR-014). It takes the
   Call's fields, the roster, the scope's Summons and a time, and returns every member
   as a candidate with a score and its parts, or as excluded with the reason, so the
   console can show why and what a relaxed filter would add (REQ-086). It never reads a
   precise point of a member: there is none (REQ-087).
6. **Hard filters**: a standing member; every craft the Call names, confirmed when the
   craft is regulated and the Call is sensitive; for a sensitive Call, Gallant status
   and the named visor (REQ-039), otherwise Squire or above; available in the Call's
   window and not away; the Call's cell within the member's radius, measured between
   cell centres; no Summons to this Call that still stands.
7. **Ranking** adds fixed weights for: distance band (same cell, neighbouring cell,
   further), craft level, a shared language when the Call names one (`language`, a new
   optional Call field a Warden sets), Summons accepted in the last 14 days (more
   ranks lower), and the share of past Summons in this Circle answered and completed.
   The weights are constants in the protocol package. Not in r1: weights set by the
   Circle (REQ-116), the "means" signal, and the sanction filter, which waits for
   sanctions to exist. SPEC-009 must say so if this is accepted.

### Summons

8. **A Summons carries only the redacted summary.** `summons.sent`, by a holder of
   `dispatch_calls`, visibility `role:marshal+participants`, gains `summary` (the
   Call's `crafts`, `cell`, `when`, `when_detail`, `urgency` and `sensitive`, and
   nothing else) and `reply_by`, a time. The reducer accepts it only when the Call it
   names is open and the named persona may be summoned to it at that point: a standing
   member with `be_summoned`, and for a sensitive Call a Gallant with the named visor.
   The Keep refuses the rest, so SPEC-013's cells for `be_summoned` are enforced there
   and on the device.
9. **The Gallant answers in one event.** `summons.accepted` may carry `contact`, the
   details the Gallant chooses to release (REQ-037); `summons.declined` carries
   nothing. Both are written offline and sent on sync. A Gallant may decline after
   accepting, which frees the place.
10. **The address travels in a Marshal's confirmation.** `summons.confirmed`, by a
    holder of `dispatch_calls`, visibility `role:marshal+participants`, carries the
    Call's `description`, `place`, `contact` and, when present, `point`,
    `contact_time` and `notes`. It is the only event that hands a Gallant the address
    (REQ-080, REQ-089). The reducer lets at most as many confirmations stand per Call
    as its `gallants` count, in protocol order (REQ-025); a later one is reported as
    superseded, as is its Summons. The device of the Marshal who sent the Summons
    writes the confirmation without a further tap when it holds the acceptance and a
    place is free, taking acceptances in protocol order; any Marshal of the Chapter
    may confirm by hand. "First to accept" is a Call that needs one.
11. **Expiry is shown, not reduced.** A reducer has no clock, so a Summons past
    `reply_by` stays `sent`; the console shows it as expired and proposes the next
    candidates (REQ-091). A Marshal ends it with `summons.withdrawn`, which is
    accepted in any state before the Deed. An acceptance that arrives late still counts
    if a place is free. The reply time and the time after which an unassigned Call is
    highlighted to all Marshals are constants in r1.
12. **Notes pass between the Marshal and one Gallant.** `summons.note`, payload
    `text`, by a Marshal or the summoned Gallant, same visibility, from `sent` onward.
    This is REQ-147's thread for a Call that needs one Gallant. A thread shared by
    every Gallant of a Call that needs several is not built in r1.

### The Deed

13. **A Deed is the end of a Summons, and one public event.** The Gallant writes
    `summons.done`, with an optional `note`, from the confirmed state. The reporter or
    creator of the Report may write `report.feedback` on a qualified Report, payload
    `helped` (`yes` or `no`) and an optional `note`, visibility
    `role:warden+role:marshal+participants`, through the private link (REQ-083). A
    holder of `dispatch_calls` then writes `deed.recorded`, payload `summons` and
    `gallant`, visibility `circle`, and nothing about the need. The reducer accepts it
    only for a Summons that is done. The summoning Marshal's device writes it without
    a tap when the feedback says help arrived; otherwise a Marshal confirms by hand.
    The count of a persona's recorded Deeds in a Circle is the trust mark of REQ-071,
    readable by every member and by nobody outside.
14. **A Call is closed by a Marshal.** `call.closed`, payload `outcome` (`done`,
    `cancelled` or `unmet`), by a holder of `dispatch_calls`, visibility as the Call's.
    Summons to a closed Call are refused. Every step above is a signed event that
    Marshals read, which is the log of REQ-093 as far as r1 goes: who was shown as a
    candidate and who looked at a Call are not recorded.

### Fellowships and sync

15. **A Fellowship assists a Chapter by a Steward's event** (REQ-117). `assist.agreed`,
    payload `chapter`, in the Fellowship's scope by a holder of `manage_members`,
    ended with a redaction. While it stands, the Keep lists the Fellowship's scope to
    the Chapter's Marshals and serves them its cards, memberships, grants, vouches and
    confirmations, and nothing else; the Marshal's device builds a second roster from
    them and matching may include it. A Summons to such a member is written in the
    Chapter's scope, and the Keep lists that scope to a key a standing Summons names,
    serving only what the `participants` audience allows, as it does for a reporter
    (ADR-022, decision 7). This is the last slice and may ship after the others.
16. **A change of the device's own standing restarts that scope's pull** (Q-028). When
    a device reduces a grant, a revocation, an admission or a removal that names its
    own persona, it drops its cursor for that scope on that Keep and pulls the scope
    from the start. Arrival is idempotent (REQ-048), so nothing is applied twice. On a
    revocation the device also deletes what it may no longer read.
17. **Offline** (PRIN-002): a Marshal matches against the roster the device holds and
    writes Summons, confirmations and closures with no connection; a Gallant reads a
    Summons the device has synced and answers it; all of it waits for the next sync.
    The address reaches a Gallant only after their acceptance has reached a Marshal's
    device and that device's confirmation has come back, so two syncs lie between
    accepting and knowing where to go. Delivery is by sync and the live connection;
    push notification is TASK-007's.

### The events at a glance

| Event | By | Read by |
|---|---|---|
| `profile.set` in a Circle (card) | the member | `circle`; availability and radius `role:marshal` |
| `craft.confirmed` | Steward | `circle` |
| `summons.sent`, `.confirmed`, `.withdrawn` | Marshal | Marshals and the Gallant |
| `summons.accepted`, `.declined`, `.done` | the Gallant | Marshals and the Gallant |
| `summons.note` | either | Marshals and the Gallant |
| `report.feedback` | reporter | Wardens, Marshals and the reporter |
| `deed.recorded` | Marshal | `circle` |
| `call.closed` | Marshal | Wardens and Marshals |
| `assist.agreed` | Fellowship Steward | `circle` |

## Options considered

- **The Keep serves a persona's scope to its co-members.** No copy, and a profile
  edit is written once. But a device would pull one scope per member, 2,000 for
  TEST-015; the Keep would resolve "co-member" across scopes on every pull; a Circle
  could not move to another Keep with its roster (REQ-118); and r2's scope keys would
  have to be shared with every co-member of every Circle. Rejected for decision 1.
- **One card event per profile, visible to the Order.** Simplest, and it makes every
  member's crafts and area readable by every signed-in persona. Rejected (PRIN-004).
- **The address inside the Summons, encrypted to the Gallant.** One sync fewer, but
  the Gallant holds the address before accepting, and nothing stops them reading it.
  Rejected for REQ-080.
- **The Keep releases the address on acceptance.** It needs a Keep that reads Call
  payloads, which REQ-043 ends in r2. Rejected.
- **A Marshal confirms every acceptance by hand.** One more human check, and a Gallant
  who accepted at night waits for a Marshal to wake. The Marshal already chose whom
  to summon (ADR-014). Not taken; the owner may prefer it, and it changes one
  sentence of decision 10.
- **Acceptances alone decide who is confirmed**, the earliest by protocol order
  winning with no confirmation event. Protocol order is not arrival order: an offline
  acceptance can sort before one already acted on, and the winner would change after
  the address was out. Rejected for decision 10.
- **Expiry as a reducer state from `created_at` and `reply_by`.** Deterministic, but
  it trusts the Gallant's own clock and turns a late "yes" into a refusal when a
  place is still free. Rejected for decision 11.
- **Deeds counted from Summons events.** No extra event, but Summons are read by
  Marshals and the Gallant only, so no member could verify a trust mark. Rejected for
  decision 13.
- **The Keep re-serves what a new role may read.** The Keep would track, per reader
  and scope, when their standing changed. A restart on the device costs one full pull
  on a rare event and needs nothing from the Keep. Rejected for decision 16.

## Consequences

- Protocol: cards in Circle scopes, `craft.confirmed`, the Summons machine with its
  cross-entity rules, `report.feedback`, `deed.recorded`, `call.closed`,
  `assist.agreed`, the optional Call field `language`, the matching function with its
  constants, a roster reducer, new vectors and property tests. `summons.sent` changes
  shape before any Keep holds one. SPEC-003, SPEC-007, SPEC-008, SPEC-009, SPEC-012
  and SPEC-013 are edited on acceptance.
- Keep: the new refusals, the matrix cells for `be_summoned`, and for decision 15 a
  second kind of cross-scope reader beside the reporter.
- Store: the restart of decision 16, and deleting on revocation.
- Web: the card written on joining and on profile edits, the roster with its filters
  (which also unblocks TASK-014's roster search), the dispatch console, a Gallant's
  Summons, the Deed, and feedback on the status page.
- A profile is now stored once per Circle as well as in the persona's scope, and each
  edit is written to each. A member in many Circles writes many small events.
- The Keep learns nothing it did not hold: it already serves the Circle's events and
  knows its members. Until r2 an operator can read cards as it can read everything.
- A card is signed by the persona that joined, so it says nothing about the sibling
  persona. A member who puts the same rare craft and area on both personas' cards in
  one Circle makes them guessable; the profile screen should say so.
- Every Marshal of a Chapter reads the contact a Gallant releases and each Summons
  thread, not only the Marshal who summoned.
- Two Marshals who confirm different Gallants offline for the last place both hand
  out the address; one confirmation is then superseded. The extra reader is a member
  the Chapter chose to summon. It cannot be prevented without a connection.
- The automatic confirmation and Deed need the summoning Marshal's device to sync
  again. If it never does, another Marshal must confirm by hand; the console must
  show acceptances waiting for a confirmation.
- A reporter learns from the feedback question only that the Report was qualified,
  which they already read.
- A restart re-downloads a whole scope: on a large Chapter, the cost of a first sync
  paid again on each role change. It was not measured.
- Feedback is advice to the Marshal: anyone holding the private link can say help
  arrived. It never records a Deed by itself.

## Validation

TEST-015 in a browser against a seeded Chapter of 2,000 invented members: a Call
needing two crafts returns the expected ranked candidates with their reasons in under
one second, online and offline; unconfirmed regulated crafts and masked personas are
excluded from a sensitive Call; an assisting Fellowship can be included. TEST-016 in
the evidence run: three Summons, one accepted with a released contact and the address
seen only after the confirmation, one declined, one expired with the next candidate
proposed, notes both ways, and the Deed recorded after feedback through the private
link. TEST-026 for Summons: three Gallants accept a Call needing one offline; after
sync every device shows the same one confirmed and the others superseded. Property
tests that Summons, Deed and roster state do not depend on event order. Tests that a
Gallant is never served a Call or another Gallant's Summons, that a non-Marshal is
never served availability, and that a newly granted Marshal holds the earlier Calls
after one sync. Matrix cells for `be_summoned` and `dispatch_calls` in the Keep and
the client (FACT-047).
