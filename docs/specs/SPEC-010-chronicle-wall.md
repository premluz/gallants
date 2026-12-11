---
id: SPEC-010
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: The Chronicle: a news wall of posts from Circles and the Order, with comments, reactions and system announcements.
tags: [area/wall, area/moderation, phase/r1]
related: [SPEC-003, SPEC-012, SPEC-013, SPEC-014, DOC-007, ADR-025]
---

# SPEC-010: The Chronicle (wall)

The owner's requirement: a wall, like a Facebook wall, where news goes on.

## What appears

| Item | Author | Scope |
|---|---|---|
| News post (text, images, link) | Herald, Steward | Circle or Order |
| Member post | Gallant (Squires if the Circle allows) | Circle |
| Announcement of a new Quest or Muster | generated when one is published | its Circle or Order |
| Deed notice ("3 Gallants helped with a move in the north area") | generated, with no personal details of the person helped, shown only if the Circle enables it | Circle |
| Open Call teaser (category, coarse area) asking for volunteers | Marshal | Circle |

## Requirements

### REQ-095: One feed, built from the member's scopes
The Chronicle shows posts from the Order and from the member's Circles in reverse time
order, with filters by Circle and by kind. There is no engagement-based ranking. Phase r1.
Must. Verified by TEST-017.

### REQ-096: Posting respects roles and the visor
Who may post where follows SPEC-013. A post is signed by the persona active in that
Circle and shown under that persona. Phase r1. Must. Verified by TEST-017 and TEST-020.

### REQ-097: Comments and reactions
Members can comment on and react to posts in scopes they can read. An author can edit or
delete their own post or comment; edits are marked, deletions leave a tombstone. Phase r1.
Must. Verified by TEST-017.

### REQ-098: Pinned and urgent news
A Herald or Steward can pin a post to the top of a Circle's feed and mark it urgent, which
sends a notification to the Circle (SPEC-016). Phase r1. Must. Verified by TEST-024.

### REQ-099: The Chronicle works offline
The last 90 days of each scope are readable offline, including images already viewed.
Posts, comments and reactions written offline are queued. Phase r1. Must. Verified by
TEST-017.

### REQ-100: No personal data of people in need on the wall
Generated notices and Call teasers contain category, coarse area and time only. The
composer warns when a member's post appears to contain a phone number or address. Phase
r1. Must. Verified by TEST-017.

### REQ-101: Any item can be flagged
Every post and comment has a "flag" action that creates a flag for the Circle's Wardens
(SPEC-014). Phase r1. Must. Verified by TEST-021.

### REQ-102: Images are resized on the device
Images are compressed and stripped of location metadata on the device before upload.
Phase r1. Must. Verified by TEST-017.

## Offline

See REQ-099.

## Choices made in TASK-056

How ADR-025 is encoded. Q-032 asks the owner to confirm the first two.

- Every event about a post sits on the post's entity: edits, pins, comments and
  reactions. A comment is named by the id of its `comment.added`, and its edits and
  reactions name it in a `comment` field. So a deleted comment keeps its place under
  its post as a tombstone; with a comment entity of its own, the redaction would take
  the post it belongs to away with the payload. ADR-025 decision 5 spoke of a comment
  entity and a `post` field.
- A notice's `craft` must be a skill key, and a notice with any field beyond `about`,
  `craft`, `cell` and `count` is skipped as `malformed`. Other schemas accept extra
  fields, and a free-text craft or an extra field would let words onto the wall.
- In the Order's scope the reducer takes the comments and reactions it holds: only
  the Keep can tell who is a member of the Order, and it checks on arrival (TASK-057).
- A deleted post in the Order's scope stands as a tombstone only if its author could
  publish news there; in a Circle, if they could post either kind.
- The reactions are `thanks`, `support`, `celebrate` and `seen`; a post cites at most
  four images.

## Choices made in TASK-057

- "Holding an Order grant" (ADR-025, decision 1) counts only a grant whose role the
  table lets read the Order, so a Visitor's grant makes no one a member of the Order.
- The Keep refuses an Order comment or reaction by a persona who is no member of the
  Order as `not_order_member`, and serves `members` to a reader only by the reader's
  own membership.
- The envelope check admits `members` as an audience; a Keep or device older than
  this refuses such events as malformed.
- Images travel as base64 in JSON (`POST /media` returns the name, `GET /media?name=`
  returns the data), both under a session. An image no reader may see answers 404,
  as an unknown one does. An upload nothing cites is kept 24 hours for the event that
  will cite it; an image whose last citing event its author redacted goes at once.
- A citation counts only as long as no redaction by the citing event's own author in
  its own scope has arrived, matching which redactions the protocol honours.

