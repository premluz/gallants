---
id: SPEC-011
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: The projects grid: Quests (projects) and Musters (events) with search by location, date, craft and Circle, like a meetup directory.
tags: [area/quests, area/search, phase/r1]
related: [ADR-013, SPEC-003, SPEC-012, SPEC-016, DOC-007]
---

# SPEC-011: Quests and Musters (projects grid)

The owner's requirement: a projects grid like a meetup, with search by location.

- A Quest is a project with a goal, a place or area, needed crafts and a team.
- A Muster is a gathering with a start time and a place, standing alone or under a Quest.

## Requirements

### REQ-103: Grid and map of Quests and Musters
One screen shows cards in a grid and, as an alternative view, pins on a map. A card shows
title, Circle, place, date or duration, crafts needed and places left. Phase r1. Must.
Verified by TEST-018.

### REQ-104: Search by location
A member searches around their area, a named place or the current position. Results are
ordered by distance band between coarse cells, then date, with no radius filter (FACT-058).
The Keep and the local store rank with one shared function (ADR-026, decision 9). Phase r1. Must. Verified by
TEST-018.

### REQ-105: Filters
Filter by date range, craft needed, Circle, kind (Quest or Muster), and "has places". Free
text search over title and description. Filters combine and are kept in the address so a
search can be shared. Phase r1. Must. Verified by TEST-018.

### REQ-106: Creating and managing
Gallants can propose a Quest in a Circle; a Steward approves publication unless the Circle
allows direct publishing. Organizers edit details, set capacity, add Musters, post updates
and close the Quest with a short outcome. Phase r1. Must. Verified by TEST-018.

### REQ-107: Joining
A member joins a Quest or answers a Muster (going, maybe, not going) in one action, online
or offline. Capacity is enforced with a waiting list; offline over-subscription resolves
by REQ-025. Phase r1. Must. Verified by TEST-018 and TEST-026.

### REQ-108: Visibility
A Quest or Muster is visible to its Circle, or to the whole Order if the organizer and a
Steward choose. The exact place of a Muster may be limited to those who are going. Phase
r1. Must. Verified by TEST-020.

### REQ-109: Calendar export and reminders
A Muster can be added to the device calendar as a standard calendar file, and attendees
get reminders (SPEC-016). Phase r1. Should. Verified by TEST-024.

### REQ-110: Discovery across Keeps
A member can search Order-visible Quests and Musters hosted on other Keeps. Phase r2.
Should. Verified by TEST-029.

## Offline

Items already synced can be browsed, searched by location and joined offline. Map tiles
are cached for the member's area where the tile source's terms allow; otherwise the map
falls back to a list with distances.

## Choices made in TASK-060

How ADR-026 is encoded where its wording leaves room. Q-034 asks the owner to confirm.

- Only the proposer names or removes organizers with `quest.organizer`, and cannot
  remove themselves. A Muster under a Quest is organized by the Quest's organizers too,
  so they edit, place and cancel it and read an `attendees` place.
- Joining and answering need the item published; an unpublished proposal takes no
  answers. A redacted proposal leaves nothing, so later events on it find no Quest.
- A Muster published with its Quest (decision 2) is listed Order-wide when the Quest is
  and the Muster's proposal asked for it.
- Edits, `muster.placed`, `quest.closed` and `muster.cancelled` may come from an
  organizer or a Steward; `quest.update` only from an organizer. A closed or cancelled
  item takes no edits, places, answers or new organizers; updates may still follow.
- Every event of an entity carries its proposal's audience, except `muster.placed`,
  which carries `circle` or `attendees`; anything else is skipped as
  `wrong_visibility`. An edit cannot change `order`, which is fixed with the audience.
- A place's point is a geohash of at most nine characters, about 5 m. A zone is
  checked by its shape, not against a list, since runtimes ship different lists. A
  Quest or Muster asks for at most five crafts.
- `capacity` 0 counts no places: everyone joined or going holds one. A capacity
  edited down leaves the later members waiting.
