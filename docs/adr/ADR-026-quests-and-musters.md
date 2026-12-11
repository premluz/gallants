---
id: ADR-026
type: adr
status: accepted
owner: architect
date: 2026-12-11
summary: Quests and Musters as Circle events; Steward publication; Order-wide listing by organizer and Steward; capacity in protocol order; exact place for those going; search by cell.
tags: [area/quests, area/search, area/data-model, area/privacy, phase/r1]
related: [ADR-009, ADR-011, ADR-013, ADR-020, ADR-023, ADR-025, SPEC-003, SPEC-011, SPEC-013, SPEC-016, REQ-025, REQ-103, REQ-104, REQ-105, REQ-106, REQ-107, REQ-108, REQ-109, TASK-020, TEST-018, TEST-020, TEST-026, TEST-027, FACT-055, FACT-056]
---

# ADR-026: Quests and Musters

## Status

Proposed on 2026-12-11 by Opus 5.5 at the owner's instruction (FACT-055), in place of
the architect of FACT-008, and accepted by the owner the same day, with the three points
below as proposed (FACT-056).

## Context

SPEC-011 asks for a grid of Quests (projects) and Musters (gatherings), searched by
place, date, craft and Circle, joined in one action online or offline, with capacity and
a waiting list. SPEC-003 lists `quest`, `muster` and `rsvp` entities and a merge rule but
no event types. Nothing says who publishes a Quest, how one becomes visible to the whole
Order, how two members taking the last place offline are resolved, or where a Muster's
exact place may go. ADR-013 allows a Muster a precise point, and TEST-027 says no precise
location may leak to an ordinary member. TEST-018 asks that the Keep and the offline
store return the same ordered results.

## Decision

1. **Quests and Musters live in their Circle's scope.** A Quest and a Muster are each
   one entity, opened by `quest.proposed` or `muster.proposed`. A Muster belongs to a
   Quest (payload `quest`, the Quest's entity id) or stands alone. Nothing about them
   is written in the `order` scope in phase r1.
2. **Proposing and publishing.** `quest.proposed` needs `propose_quest` (Gallant and
   above). Its payload holds `title` and `description` (text), `crafts` (skill keys, at
   most a fixed number), `cell` (a coarse cell, ADR-013), optional `starts` and `ends`
   (UTC milliseconds), `capacity` (a count, 0 for none) and `order` (a boolean: the
   organizer asks for Order-wide listing). `muster.proposed` holds the same fields, with
   `starts` required, a `zone` (an IANA time zone, for the calendar file) and `quest`.
   A Steward publishes with `quest.published` or `muster.published` (payload `order`,
   a boolean), which needs `manage_members`, the Steward's action, as REQ-106 names a
   Steward. When the Charter's `quests_direct` field reads `yes`, a proposal is
   published on arrival and is never listed Order-wide. A Muster proposed under a
   published Quest by one of its organizers is published with it.
3. **Proposals are visible to the Circle, not secret.** Every Quest and Muster event is
   signed `circle`, or `circle+members` when the organizer asked for Order-wide
   listing. A header's audience cannot change later, so a proposal cannot be hidden and
   then revealed. The device shows unpublished items only to their organizers and to
   Stewards, which governs who acts, not who could read.
4. **Order-wide listing needs the organizer and a Steward.** This decision extends
   ADR-025's `members` audience to Quest and Muster events in a Circle's scope. The Keep
   serves such an event to a member of the Order outside the Circle only once a
   `quest.published` or `muster.published` with `order: true` stands for the entity.
   It lists the Circle's scope to that persona and serves nothing else from it, as it
   serves a lent roster (ADR-023, decision 15). Joining needs `join_quests` in the
   Circle, so a member of the Order joins the Circle first.
5. **Organizers.** The proposer is an organizer and may name others with
   `quest.organizer` (payload `persona`, `added` as a boolean). Organizers and Stewards
   edit with `quest.edited` or `muster.edited`, whose payload holds only the fields it
   changes. The last write of each field in protocol order wins (SPEC-003, ADR-011).
6. **Joining is one value per member.** `quest.joined` (payload `joined`, a boolean)
   and `muster.answered` (payload `answer`: `going`, `maybe` or `not_going`) need
   `join_quests`. Each member's last one in protocol order stands. When `capacity` is
   above 0, the first members whose answer stands at `joined` or `going`, ordered by the
   event that made it so in protocol order, hold the places; the rest wait in that
   order, and a freed place goes to the first in line. Two members taking the last place
   offline therefore resolve the same way everywhere, and the later one sees that they
   are on the waiting list (REQ-025, TEST-026). A closed Quest or a cancelled Muster
   takes no answers.
7. **A Muster's exact place may be kept for those going.** A Quest carries only a
   coarse cell. A Muster carries a coarse cell in its proposal and may carry an exact
   place (an address as text and a point) in `muster.placed`. That event is signed
   `circle`, or `attendees` when the organizer keeps the place for those going. The
   new audience `attendees` holds the Muster's organizers, the Circle's Stewards, and
   the members who hold a place by decision 6. Keep and device work it out from the
   entity's events, as they work out `participants`. A member who loses a place stops
   being served the place from then on, and a device cannot unlearn it (ADR-009 limits).
8. **Updates and endings.** Organizers post `quest.update` (payload `body`), which is
   add-only. `quest.closed` (payload `outcome`, short text) and `muster.cancelled` are
   written by an organizer or a Steward. Deletion is the author's redaction (ADR-009),
   as in ADR-025.
9. **Search is a view, and the same function on both sides.** Results are filtered by
   date range, craft, Circle, kind, has-places and free text, then ordered by distance
   band between cells (ADR-013), then by start, then by entity id. One pure function in
   `packages/protocol` ranks for the device's local search and for the Keep's
   `GET /quests` route, which serves only what the persona may read. No precise point
   enters search, so PostGIS is not used for Quests in phase r1. This amends REQ-104's
   wording. Filters are kept in the address (REQ-105).
10. **Offline, calendar and map.** Every write above is an event and queues as any
    other. Synced items are searched and joined offline. The device writes a calendar
    file (RFC 5545) for a Muster it may read, and reminders wait for SPEC-016
    (TASK-022). Phase r1 ships the grid and a list with distances. The map view of
    REQ-103 waits for a decision on a tile source, because tile requests tell their
    server which area a member looks at.

## Options considered

- **Order-wide Quests in the `order` scope.** That needs Order grants for Circle
  Stewards and a copy of the Quest kept in step. Rejected for the lent-scope pattern
  the Keep already has.
- **Proposals restricted to Stewards and the organizer.** A header's audience is fixed,
  so a published Quest would need a second copy of every event. Rejected. Proposals
  hold no personal data of people in need.
- **A new `publish_quests` action in SPEC-013's table.** It is clearer, but REQ-106
  already names the Steward, and `manage_members` is the Steward's action. Left for
  the owner (point 2 below).
- **Capacity as a counter.** Concurrent offline joins cannot agree on a counter.
  Ordering the answers needs no extra events.
- **The exact place readable by everyone who answered.** Under `participants`, a
  member answering "not going" would read the place too. Rejected for `attendees`.
- **Ranking by precise points in PostGIS.** It would need the point outside
  `attendees`, which TEST-027 forbids.

## Consequences

- Protocol: event types `quest.proposed`, `quest.published`, `quest.organizer`,
  `quest.edited`, `quest.joined`, `quest.update`, `quest.closed`, `muster.proposed`,
  `muster.published`, `muster.edited`, `muster.answered`, `muster.placed` and
  `muster.cancelled`; a Quest reducer; the `attendees` audience; the ranking function.
  Vectors regenerate.
- Keep: serving `members` Quest events beyond the Circle once published to the Order,
  listing those scopes, the `attendees` audience, and the `GET /quests` route.
- Charter: one field, `quests_direct`, read as `yes` or absent.
- A member of the Order sees an Order-wide Quest's places left only through events it
  is served. The count it shows is as current as its last sync.
- The Keep learns who joins what, as it learns every other event, until payload
  encryption in phase r2.

## Points for the owner

1. Order-wide listing through the Circle's scope (decision 4), not the `order` scope.
2. `manage_members` for publishing (decision 2), or a new `publish_quests` row.
3. The map waits for a tile-source decision; r1 ships grid and list (decision 10).

## Validation

TEST-018 with this model: search with radius and filters giving the same order from the
Keep and the offline store; propose, publish, join, capacity and waiting list. TEST-026
with two members taking a Muster's last place offline. TEST-027 with a Muster's place
under `attendees`. TEST-020 cells for `join_quests` and `propose_quest` in the Keep and
the client.
