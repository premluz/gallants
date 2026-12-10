---
id: SPEC-007
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: Registration, the profile (coat of arms), the skill list (crafts), availability, trust marks and member search.
tags: [area/profiles, area/identity, area/search, phase/r1]
related: [SPEC-004, SPEC-009, SPEC-013, DOC-007, ADR-023]
---

# SPEC-007: Profiles and skills

The owner's requirement: users register with their skills and have profiles.

## Profile fields

| Field | Named persona | Masked persona | Visibility |
|---|---|---|---|
| Display name | Real name | Alias | circle |
| Picture | Photo | Generated crest | circle |
| Crafts (skills) with level | yes | yes | circle |
| Languages spoken | yes | yes | circle |
| Area (coarse cell) | yes | yes | circle |
| Travel radius (ADR-023, decision 1) | yes | yes | role:marshal |
| Availability (weekly pattern, "available now" switch) | yes | yes | role:marshal |
| Means (car, van, tools, licence types) | yes | yes | role:marshal |
| About | yes | yes | circle |
| Contact details | yes | yes | participants |
| Trust marks: status, Accolades, Deeds count, since | computed | computed | circle |

A profile is written in the persona's own scope. Fellow members read it as a card: a
copy the member's device keeps in each Circle's scope, with the crafts and languages
the member chose for that Circle (ADR-023, decisions 1 and 2).

## Skill list

A two-level list maintained for the whole Order, for example: Care (company, shopping,
childcare), Transport (driving, moving), Repair (plumbing, electrical, carpentry), Health
(first aid, nursing), Knowledge (legal information, translation, tutoring, paperwork),
Tech (phone and computer help), Shelter and food, Animals. Some crafts are marked
"regulated" and need a Steward-confirmed credential before they count in matching.

## Requirements

### REQ-065: Registration creates both personas and a first profile
In one flow a new member generates keys (REQ-030), records the recovery phrase, chooses an
alias, picks at least one craft and an area, and lands in their profile. It completes
offline except joining a Circle. Phase r1. Must. Verified by TEST-012.

### REQ-066: Crafts come from the shared list
Members select crafts from the Order's list and set a level (learning, capable, expert).
They may suggest a new craft; a Seneschal adds it to the list. Phase r1. Must. Verified by
TEST-012.

### REQ-067: Regulated crafts need confirmation
A craft marked regulated is shown as "unconfirmed" and excluded from matching for sensitive
Calls until a Steward records that a credential was seen. The credential itself is not
stored. The record is a `craft.confirmed` event and holds in that Circle only (ADR-023,
decision 3). Phase r1. Must. Verified by TEST-015.

### REQ-068: The area is a cell, chosen on a map or by name
The member picks a place; the client converts it to a coarse cell on the device and only
the cell is stored (REQ-036). Phase r1. Must. Verified by TEST-027.

### REQ-069: Availability is quick to change
A weekly pattern plus one switch for "available now" and one for "away until". Changing
either is a single action and works offline. Phase r1. Must. Verified by TEST-012.

### REQ-070: Each persona has its own profile and history
Edits, Deeds and trust marks on one persona never appear on the other. Phase r1. Must.
Verified by TEST-006.

### REQ-071: Trust marks are computed from events
Status, number of Accolades, number of confirmed Deeds and membership age are derived by
reducers from signed events, not typed in. Phase r1. Must. Verified by TEST-019.

### REQ-072: Members can find each other within a Circle
A Circle's roster can be filtered by craft, language and area, online and offline, showing
only fields with `circle` visibility. Phase r1. Must. Verified by TEST-018.

### REQ-073: A member sees what others see
The profile screen has a "view as a Circle member" and "view as a Marshal" preview. Phase
r1. Should. Verified by TEST-006.

### REQ-074: Profiles are portable
A profile is a set of events signed by the persona, so it moves with the member to any
Keep that hosts one of their Circles. Phase r2. Must. Verified by TEST-029.

## Encoding choices made in TASK-030

Needed to build registration; open to review with TASK-014.

- A profile is the merge of a persona's `profile.set` events, one text field per value.
  `alias` is the display name, `area` is the coarse cell (REQ-068), and each craft is its
  own field `craft:<id>` holding its level, so changing one craft never overwrites another.
- Registration with an alias (REQ-031) writes the first profile of the masked persona,
  as the table above gives the alias to that persona. The named persona has keys but no
  profile until the member gives a real name.
- The first profile event has `circle` visibility. (TASK-034 changed what follows: the
  event goes to the Keep in the persona's own scope at the next sync.)

Added in TASK-035:

- An edit writes one `profile.set` event holding only the fields that changed. It takes
  the next clock value of the persona's scope, keeps the profile's entity id and names
  the previous profile event as its parent.
- Fields are never deleted. A craft the member gives up is written with an empty level,
  and readers leave out any craft whose level is not learning, capable or expert.
- The craft list in the web app is a fixed two-level stand-in; the Order's list as
  events (REQ-066, suggestions, the regulated mark of REQ-067) is still to be built.
  (TASK-038 built the list and the mark; see below.)

Added in TASK-036 (availability, REQ-069):

- Visibility belongs to a whole event, so availability is written in its own
  `profile.set` events with `role:marshal` visibility, on the same profile entity and in
  the same chain of parents as the `circle` events. A reader allowed only `circle`
  events never receives them.
- `availability:now` holds the instant the switch went on (ISO 8601) and is empty when
  off. No rule yet says when an old "available now" stops counting (Q-019).
- `availability:away_until` holds the first day back as a calendar date (YYYY-MM-DD) on
  the member's own calendar, and is empty when cleared. The member is away while that
  day is still ahead.
- The weekly pattern is one field per weekday, `availability:mon` to `availability:sun`,
  each a comma-separated list of the parts of the day the member can usually help
  (`morning`, `afternoon`, `evening`), empty for none. One field per day lets two
  devices change different days without overwriting each other. The parts have no clock
  hours yet (Q-019).
- Each switch writes its one field at once; the weekly pattern is saved from an editor
  as one event holding only the days that changed. A value a reader does not understand
  reads as unset.

Added in TASK-037 (the named persona, REQ-070):

- The named persona's profile is its own `profile.set` chain: signed by the named key,
  in the named persona's scope, with its own entity, clock and parents. Nothing in it
  refers to the masked persona, and the reverse.
- Its display name is the field `name` (the real name); the masked persona's stays
  `alias`. Crafts, area and availability use the same fields on both.
- The member creates it by giving a real name, a craft and an area ("raise your
  visor"). Nothing is copied from the masked profile: identical details on both would
  help someone link them, and the interface says so.
- How others are to know that a persona is the named one, beyond its profile carrying
  `name`, is not decided here; REQ-039 will need it (TASK-015, TASK-018).

Added in TASK-038 (the craft list, REQ-066 and REQ-067):

- The list is the Order's `skill.set` entries (SPEC-003). Fields: `label`; `group`, the
  key of the group the craft belongs to (an entry without one is itself a group);
  `regulated` and `retired`, each `yes` or empty. Labels are in one language until
  REQ-141 is built.
- A craft's key is what a profile stores in `craft:<key>`, so a key is never reused for
  another craft.
- Every build carries a copy of the list. A device that has not met a Keep registers
  from that copy, offline (REQ-065). Once synced, the Order's entries are laid over the
  copy field by field: they add crafts and groups and override the copy's fields. A
  retired craft is no longer offered but keeps its name on profiles that hold it.
- The masked persona's session also reads the `order` scope. That scope is the same
  for every member, so reading it tells the Keep nothing about the reader.
- A regulated craft is shown as "unconfirmed" on the coat of arms. Recording that a
  Steward saw a credential needs Circles (TASK-015); leaving unconfirmed crafts out of
  matching belongs to TASK-018. Suggesting a new craft is not built.

## Encoding choices made in TASK-053

- The device writes a Circle's card as the difference between the persona's profile
  and the card it holds, a field the profile lost as empty, in at most two events (one
  per audience). It does so before every sync and again when the sync brought
  something that lets a card be written, such as an admission. Only a standing member's
  card is written.
- A persona that joined a Circle without a coat of arms of its own, such as the named
  persona before the visor is raised, has no card; the roster shows its key's start.
- Languages are typed as tags separated by spaces and stored in lower case, each once.
  The travel radius is one of 5, 10 or 25 km, or not said. In the profile the radius is
  written apart from the coat of arms, readable by Marshals only.
- Choosing per Circle which crafts and languages go on the card (ADR-023, decision 1)
  is not built: every card carries the whole profile.
- Leaving writes the card's fields empty, then `membership.left`.
- The roster lists standing members by the card's `name`, else `alias`. Its filters
  offer only the crafts, languages and areas some card on it says, and narrow together.
- A Steward is offered `craft.confirmed` for a craft on a card that the device's craft
  list marks regulated and no confirmation covers. A redaction is its author's, so
  only the Steward who confirmed can withdraw. The reduced state keeps each standing
  confirmation by event id (`confirmationEvents`) for that.

## Offline

All profile edits work offline and sync later. Roster search runs on the local store.
