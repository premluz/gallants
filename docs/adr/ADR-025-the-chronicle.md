---
id: ADR-025
type: adr
status: proposed
owner: architect
date: 2026-12-11
summary: The Chronicle as events (posts, comments, reactions, pins, text-free notices); deletion by redaction; a members audience for the Order; images served by citation.
tags: [area/wall, area/data-model, area/privacy, area/moderation, phase/r1]
related: [ADR-009, ADR-011, ADR-020, ADR-023, SPEC-003, SPEC-010, SPEC-013, SPEC-014, SPEC-016, REQ-027, REQ-095, REQ-096, REQ-097, REQ-098, REQ-099, REQ-100, REQ-101, REQ-102, TASK-019, TEST-017, TEST-020, Q-024, FACT-053]
---

# ADR-025: The Chronicle

## Status

Proposed on 2026-12-11 by Opus 5.5 at the owner's instruction (FACT-053), in place of
the architect of FACT-008. It answers Q-024 once accepted. It binds TASK-019 only after
the owner accepts it.

## Context

SPEC-010 asks for a wall of news and member posts with comments, reactions, pins and
generated notices, readable offline for 90 days. SPEC-003 lists `post`, `comment` and
`reaction` entities but no event types, and no decision says who writes them, how a
deletion leaves a tombstone, or how images are stored and served. SPEC-013 says a Visitor
may not read the Order Chronicle, but today every signed-in persona reads `order`
visibility (`OPEN_TO_SIGNED_IN` in `visibility.ts`) and the Keep lists the `order` scope
to all (Q-024). A wall must also never carry personal data of people in need (REQ-100),
and Call and Deed events are read only by roles that may see that data.

## Decision

1. **A member of the Order is a persona admitted to a recognized Circle or holding an
   Order grant.** A persona with neither is a Visitor. A new audience, `members`, is
   read only by members of the Order; the Keep decides it from the recognitions and
   memberships it holds. `order` keeps today's meaning, any signed-in persona, because
   a device needs the recognitions, the Order's grants and the skill list before it
   holds any standing, and those events are already signed with `order`. The Order
   Chronicle is written with `members`. This answers Q-024: Visitor means a persona
   with no standing, not someone without a persona. SPEC-003's visibility table is
   amended to match in TASK-019.
2. **A post is one entity, opened by `post.published`.** Payload: `kind` (`news` or
   `member`), `body` (text), `media` (zero to four SHA-256 names). The scope is a
   Circle or `order`, and the visibility is `circle` in a Circle and `members` in `order`.
   - `news` needs `publish_circle_news` in that scope. In the `order` scope this means a
     Herald or Steward grant in the `order` scope, which a Seneschal grants.
   - `member` needs `post_in_circle` and is refused in the `order` scope. A Squire holds
     it only while the Charter's `squires_post` field reads `yes` (the "if allowed"
     cell).
   - The author is the persona active in that scope, so the visor applies as for any
     event (REQ-096).
3. **Only the author edits.** `post.edited` replaces `body` and `media`. The last edit
   in protocol order wins (ADR-011), and the reduced post is marked edited. An edit by
   anyone else is skipped.
4. **Deletion is the author's redaction.** Redacting the `post.published` deletes the
   post: the reducer keeps a tombstone (author, time, "deleted"), and the author's
   device also redacts every edit (ADR-009). No new event type. Removal by a Warden
   belongs to SPEC-014 and a later decision.
5. **Comments are flat.** `comment.added` (payload `post`, the post's entity id, and
   `body`) opens a comment entity in the post's scope with the post's visibility. Any
   reader of the post who may post in that scope may comment, and in the `order` scope
   any member of the Order may. `comment.edited` and deletion follow decisions 3 and 4.
   A comment on a deleted post stays in the log and is not shown.
6. **A reaction is one value per member per target.** `reaction.set` (payload
   `target`, a post or comment entity id, and `reaction`, one of a closed set fixed in
   `packages/protocol`, or `none` to remove it). The entity is the target and the
   author's last `reaction.set` on it in protocol order wins. The set holds no free
   text, so a reaction cannot carry personal data.
7. **Pins and urgency are a news holder's last write.** `post.pinned` (payload `pinned`
   and `urgent`, both booleans) needs `publish_circle_news` in the post's scope. The
   last one in protocol order wins. An urgent pin is what SPEC-016 will notify on.
   Nothing is sent before that spec has a decision.
8. **Notices carry no text.** A Marshal posts a Deed notice or a Call teaser with
   `notice.posted` (payload `about`, `deed` or `call`; `craft`, a skill id; `cell`, a
   coarse cell at the Circle's precision under ADR-013; `count`, a whole number). It
   needs `dispatch_calls`, carries `circle` visibility, and has no free-text field, so
   REQ-100 holds by schema. A Deed notice is refused unless the Charter's
   `deed_notices` field reads `yes`. Quest and Muster announcements are derived on the
   device from their own events and wait for TASK-020's decision.
9. **Images are content-addressed blobs.** The device re-encodes every image before
   upload, which drops location and other metadata, and resizes it within a size limit
   fixed in `packages/protocol` (REQ-102). It uploads the blob to the Keep under its
   SHA-256 before the event that cites it, and the Keep refuses an event citing a blob
   it does not hold (`missing_media`). The Keep serves a blob to a persona who may read
   some unredacted event citing it (REQ-027), and drops a blob that no unredacted event
   cites. Blobs are not encrypted to readers before phase r2 (SPEC-003).
10. **The feed is a view, not state.** The device merges the posts of the `order` scope
    and the member's Circles, pinned posts first in each Circle, the rest newest first
    by `created_at`. This orders display only and decides nothing, so the SPEC-003 rule
    on `created_at` holds. There is no ranking (REQ-095). The composer's warning about a
    phone number or address is a check in the interface, not a protocol rule.
11. **Offline is the existing log.** Posts, comments and reactions are events and queue
    like any other. A device keeps at least 90 days of each scope it reads, and the
    images it has shown (REQ-099).

## Options considered

- **A `post.deleted` event in place of redaction.** It leaves the body readable in the
  log for every reader. Redaction already removes payloads and is author-only. Rejected.
- **Visitor means someone with no persona.** It keeps today's code, but SPEC-013 then
  gives any fresh persona the Order Chronicle, and a persona costs nothing. Rejected.
- **Narrow `order` to members of the Order.** A new persona could no longer read the
  recognitions it needs to verify a Circle before joining it, and events already
  signed with `order` would change audience. Rejected for a new audience.
- **Free-text notices written by Marshals.** A Marshal reads Reports, and one slip puts
  a person in need on the wall. Rejected for a schema with no text.
- **Threaded comments.** More state for a small Circle wall. Left for later.
- **Images inline in the event.** The log grows with every photo, and every pull
  carries them. Rejected by REQ-027.

## Consequences

- Protocol: new event types `post.published`, `post.edited`, `post.pinned`,
  `comment.added`, `comment.edited`, `reaction.set` and `notice.posted`; a Chronicle
  reducer; the reaction set and the image size limit as constants; the `members`
  audience in `visibility.ts`, which needs Order membership as a reader fact. Vectors
  regenerate.
- Keep: Order membership in serving and in accepting writes to the `order` scope; a blob
  store with upload, read by citation and removal when nothing cites it. ADR-007
  already names an object store. Seneschals may grant Herald and Steward in `order`,
  which widens REQ-119.
- Charter: two fields, `squires_post` and `deed_notices`, read as `yes` or absent.
- No event already written changes audience, and nothing is migrated: no Keep in use
  holds a post.
- Flags (REQ-101) name a post or comment entity id, so SPEC-014 can build on these
  entities without changing them.
- The Keep learns which personas react to and comment on what, as it learns every
  other event, until payload encryption in phase r2.

## Validation

TEST-017 with this event model, including a tombstone after a redaction, a photo whose
re-encoded bytes carry no location metadata, and a notice whose schema refuses text.
TEST-020 cells for `read_order_content`, `post_in_circle` and `publish_circle_news`, in
the Keep and the client, with a Visitor refused the Order Chronicle and a Squire who
may post only under `squires_post`.
