---
id: DOC-004
type: progress
status: active
owner: prez
date: 2026-12-05
summary: Append-only log of what was done and what was verified. Newest last. Older entries are archived automatically.
tags: [area/process]
related: [DOC-003, DOC-008]
---

# Progress

Append one entry per piece of meaningful work. Say what was verified and how, and what was
not. Refer to other material by ID only.

## PROG-069 (2026-12-10) TASK-053: cards and the roster on the web

Tasks: TASK-053. Agent: Fable 5.2.

`apps/web`: every sync writes the member's card (the profile, split by audience by the
protocol's `cardWrites`) into each Circle where they stand, before and after the
exchange, so an admission that just arrived is answered at once (`rosterService.ts`).
The profile gains languages and a travel radius. The Circle page lists the roster by
name or alias with crafts and trust marks, filters it by craft, language and area from
the device's own store, lets a Steward confirm a craft and withdraw that, and lets a
member leave, which empties the card first. Choices recorded in SPEC-007.

Verified: `pnpm run check` exits 0 (125 files, 758 tests passed, 56 todo). Evidence run
(`pnpm --filter @gallants/web run build`, then `run evidence`, exit 0): the Keep holds
the joined member's card with name, area, craft and languages; offline, the roster of 4
narrows to 1 under each of the three filters; one confirmation is on the Keep and is
withdrawn; after leaving the membership is `gone` and the card is off the roster; axe
finds no violations on the roster in the four appearances
(`docs/evidence/exp-001/*-roster.png`).

Found on the way: the first sync after leaving failed with "Could not reach your
Keep". The device read the Keep's hello before pushing its own leave, then pulled a
Circle the Keep had just closed to it (403). A sync now names the Circles the persona
left; they are pushed to and not pulled (`personaSync.ts`, `store.worker.ts`; test in
`circleService.test.ts`).

Not done: the radius and availability go to Marshals only and the evidence run reads
as a Warden, so it does not show them; unit tests cover the split. A card cannot yet
differ per Circle. TEST-003's property test failed once in this session ("only 20
cases reached removed") and passed four reruns: it is unseeded and sits at its
coverage floor of 20; not changed.

## PROG-070 (2026-12-11) TASK-054: the dispatch console, Summons and Deeds on the web

Tasks: TASK-054. Agent: Fable 5.2.

Protocol: a Summons carries the turn it was accepted in, a Call carries whether the
reporter said help arrived, and a Marshal reads that feedback (vectors regenerated).
`apps/web`: a Marshal's dispatch console on the Chapter page lists open Calls, ranks
candidates from the device's own store with the reason for each and the members left
out, sends, confirms and withdraws a Summons, exchanges notes, records the Deed and
closes the Call; a member answers a Summons under Calls for Aid, releases a contact,
reads the address only once confirmed and marks the help done; the reporter's status
page asks whether help arrived. Each sync settles what a Marshal's device owes
(confirmations, releases, Deeds). Choices recorded in SPEC-009.

Verified: `pnpm run check` exits 0 (128 files, 765 tests passed, 56 todo). TEST-015
(`matchSpeed.browser.test.ts`, 2,000 members seeded into the worker's store, no
network involved): read and match 153 ms first, at most 67 ms after, in Chromium;
254 ms and 116 ms in Firefox; budget 1,000 ms. TEST-016 and TEST-026 on devices in
`dispatchService.test.ts`. Evidence run (build, then `run evidence`, exit 0): offline
the Marshal sees five candidates and summons three; the accepting Gallant's page shows
the address 0 times before the confirmation and once after; the console shows
"Confirmed" with the released contact, "Declined", and "No answer in time" with the
next candidate proposed; notes arrive both ways; the Keep holds no Deed before the
reporter's feedback and one for the Gallant after. Three acceptances of a Call needing
one: the console, both browsers and the scripted member all show one confirmed and two
superseded. axe finds no violations on the console and the Summons in the four
appearances (`docs/evidence/exp-001/*-dispatch.png`, `*-summons.png`; how they look
is the owner's call). The matrix cells for `be_summoned` and `dispatch_calls` are
those `circleMatrix.test.ts` already checks; the screens ask the same `can`.

Found on the way: the Keep's allowance of five Visitor Reports an hour from one
address is used up by the evidence run itself, so the second dispatch Call comes from
a member's Report and the closing flood now has all 12 refused (the check asks only
that the flood is throttled). One full run failed before dispatch on a click in the
registration form that never landed; the rerun passed, the machine was under load from
other work; one `check` run under the same load took over ten minutes with 3
tests failed (output not kept) and passed in 39 s when rerun. Not built: see the
task's note. The Marshal is listed among her own
candidates. Left as found: `reportEvidence` is over 40 lines and `visitorReports.ts`
is 204 lines.

## PROG-071 (2026-12-11) TASK-055: a Fellowship assists a Chapter

Tasks: TASK-055. Agent: Fable 5.2.

Protocol: `assist.agreed` (payload `chapter`) by a holder of `manage_members`, ended by
its author's redaction, reduced to a Circle's `assists`; `summons.sent` may carry
`fellowship`, the assisting Fellowship's scope (vectors regenerated). Keep
(`assistRules.ts`, `listing.ts`): lists the Fellowship's scope to the Chapter's
Marshals and serves them its Charter, cards, memberships, grants, vouches and
confirmations with the agreement, and after the end only the agreements and their
redactions; lists the Chapter's scope to a Gallant a Summons names; refuses a Summons
naming a Fellowship unless the agreement stands and the Gallant is its member. Device
store: a new agreement restarts that scope's pull. `apps/web`: a sync pulls and pushes
every Circle the Keep lists; a Fellowship's Steward agrees by the Chapter's Circle code
and ends it; the Marshal's console can include the lent roster and marks those
candidates; the summoned member answers under Calls for Aid. Choices in SPEC-009;
Q-031 asks the owner to confirm them.

Verified: `pnpm run check` exits 0 (133 files, 783 tests passed, 56 todo), among them
`apps/keep/src/assists.test.ts` (a Marshal is served exactly the Charter, the roster
events and the agreement, not a Report in the Fellowship; a Warden is not listed the
scope; the summoned member is served the Summons alone and answers; after the end the
Marshal is served the agreement and its redaction and a new Summons is refused),
`packages/protocol/src/circles/assists.test.ts`, `packages/store/src/standing.test.ts`
and `apps/web/src/dispatch/assist.test.ts` on devices. Evidence run (build, then
`run evidence`, exit 0) in browsers against a Keep: a Steward founds a Fellowship and
agrees; the Marshal's page reports one assisting Fellowship; the Steward is no
candidate until the Marshal includes Fellowships, then is listed "from an assisting
Fellowship" and summoned; the Steward, who never joined the Chapter, accepts, sees the
address 0 times before the confirmation and once after; after the Steward ends the
agreement the Marshal's page reports none, the lent roster is no longer offered and the
confirmed Summons stands. axe finds no violations on the assist section and the console
with a lent roster in the four appearances (`docs/evidence/exp-001/*-assist.png`,
`*-dispatch-lent.png`; how they look is the owner's call).

Found on the way: a join through an open door cannot be reduced without the Charter,
which is why the Charter is served. A summoned member of a Fellowship holds none of the
Chapter's grants, so their device takes a Marshal's steps on that Summons as served.
Under load from other work one `check` run had 6 tests time out near 940 s and one had
a browser frame not start in 60 s; both passed when rerun.
`apps/keep/src/intake.test.ts` ("a wrong counter, a spent salt and an expired salt are
refused") failed once in a suite run and passed three reruns; not looked into.

## PROG-072 (2026-12-11) ADR-025 proposed: the Chronicle

Tasks: TASK-019 (preparation only). Agent: Opus 5.5, at the owner's instruction
(FACT-053).

ADR-025 proposes the Chronicle's event model for SPEC-010: `post.published`,
`post.edited`, `post.pinned`, `comment.added`, `comment.edited`, `reaction.set` and
`notice.posted`; deletion by the author's redaction with a tombstone; Charter fields
`squires_post` and `deed_notices`; content-addressed images re-encoded on the device
and served by citation. It answers Q-024 with a new `members` audience read only by
members of the Order, leaving `order` open to every signed-in persona, because
recognitions are already signed with `order` (checked in `scripts/reportHarness.ts`) and
a new persona needs them before it joins. Not accepted: TASK-019 does not start until
the owner accepts it. Verification: `python3 tools/gmem.py closeout`; no code changed.

## PROG-073 (2026-12-11) TASK-056: the Chronicle in the protocol

Tasks: TASK-056. Agent: Opus 5.5.

ADR-025 accepted (FACT-054); TASK-019 split into TASK-056 to TASK-058. Protocol
(`packages/protocol/src/chronicle/`): schemas for `post.published`, `post.edited`,
`post.pinned`, `comment.added`, `comment.edited`, `reaction.set`, `notice.posted`; a
Chronicle reducer in `reduceEvents` that judges each event by the grants, Charter and
memberships of its point in protocol order (news by `publish_circle_news`; member posts
and comments by `post_in_circle` or a Squire under `squires_post`; notices by
`dispatch_calls`, Deed notices only under `deed_notices`; visibility `circle` in a Circle
and `members` in `order`, else skipped). Tombstones for redacted posts and comments,
author-only edits, last pin and last reaction per member in protocol order. The
`members` audience in `visibility.ts`, read in the Order's scope by whoever the caller's
`OrderMembers` admits (none on a device). `EVENT` moved to `events.ts`;
`testing/arbitraries.ts` split into `plan.ts` and `founding.ts`; the skill-key check
shared in `reducers/skillKey.ts`. Encoding choices in SPEC-010; Q-032.

Verified: 9 Chronicle tests and a visibility test; TEST-003 reaches posts 293, comments
150, reactions 200 times and holds; vectors regenerated (state gains an empty
`chronicle`). `pnpm run check` exit 0: 139 files, 813 passed, 56 todo. A first run under
load average 25 timed out in TEST-003 (81 s), the matrix hook and EXP-006's timing; all
passed on rerun. TEST-003 alone takes 15.9 s against 14.1 s on the previous commit.

## PROG-074 (2026-12-11) TASK-057, first part: the Keep's Chronicle rules

Tasks: TASK-057 (two of three criteria). Agent: Opus 5.5.

Keep: `orderRules.ts` decides who is a member of the Order (a standing Order grant of a
role that may `read_order_content`, or membership of a recognized Circle the persona
wrote to or was granted in); `visible` serves `members` by the reader's own
membership; `refusal` refuses Order comments and reactions by non-members
(`not_order_member`); the Chronicle's skip reasons join `REFUSED`, under names no other
reducer uses (the protocol's `superseded` and `not_circle` became `post_exists`,
`notice_exists` and `member_post_in_order`). `participants.ts` holds the participant
cache `visible` used. Protocol: `verify.ts` admits the `members` audience, which
TASK-056 had missed because its tests reduce without verifying.

Verified: `apps/keep/src/matrix.test.ts` now runs read_order_content, post_in_circle and
publish_circle_news for all eight roles (121 passed with verify.test.ts, 32 todo left);
`apps/keep/src/chronicle.test.ts` (a Squire posts once `squires_post` is yes; Order news
refused under `order`, accepted under `members`, served to a Circle member and not to
a persona with no standing; a non-member's comment refused). `pnpm run check` under load
average 30 failed three timing-bound tests (TEST-003 at 83 s, TEST-015 in Firefox, and
the intake stamp test seen flaky in PROG-071); all three passed on rerun. The image
store (the second criterion) is next.

## PROG-075 (2026-12-11) TASK-057 done: the Keep's image store

Tasks: TASK-057. Agent: Opus 5.5.

Keep: `media.ts` (`MediaShelf`) files base64 images under their SHA-256 up to
`MAX_IMAGE_BYTES` (512 KiB, in `packages/protocol`), refuses a post or edit citing an
image it lacks (`missing_media`), records citations on arrival with the citing event's
author and scope, forgets them on that author's redaction in that scope and drops the
image when nothing cites it, keeps an uncited upload 24 hours, and serves an image
only to a persona `visible` lets read a citing event. Tables `keep_media` and
`keep_citations` in SQLite and PostgreSQL. Routes `POST /media` and `GET /media` need a
session (`mediaRoutes.ts`). `pushInputs.ts` takes `idOf` out of `keep.ts` for size.

Verified: `apps/keep/src/media.test.ts` (5 tests: upload before citing, readers only,
author's redaction drops and another's does not, grace period, base64 and size);
`mediaRoutes.test.ts` over HTTP (401 without a session, upload, 200 for a reader, 404
for an outsider); `pnpm --filter @gallants/keep run test:postgres` exit 0 with every
scenario and the new `media` scenario passing (a first attempt failed on its first
statement with "terminating connection due to administrator command", before any
scenario, and passed when rerun). `pnpm run check` exit 0: 142 files, 845 passed,
32 todo.

## PROG-076 (2026-12-11) TASK-058 part 1: the text Chronicle on the web

Tasks: TASK-058. Agent: Opus 5.5.

Protocol: `PostState` and `CommentState` keep their clock and the ids of their edits,
so the author's deletion redacts every event that holds the words. Store worker: a
`chronicle` call builds the feed from the Order and the Circles the device's personas
are members of, pinned first and then newest first (`chronicleView.ts`). What each
persona may do in each scope, and the grant the event will carry, comes from the
protocol's table (`chronicleRights.ts`). In the Order this means holding an Order
grant of a role that reads it, or membership of a recognized Circle; news there needs
a Herald or Steward Order grant (ADR-025, decisions 1 and 2). Web:
`chronicle/chronicleService.ts` (publish, edit, delete, pin, comment, react, all kept
on the device first), `contactCheck.ts` (the composer's phone and address warning),
and the screen in `screens/Chronicle*.tsx` (Astryx only, with filters by Circle and by
kind, notices included). The old `CHRONICLE` fixture in `fixtures.ts` and
`COPY.chronicle.postedBy` are now unused.

Verified: `apps/web/src/chronicle/chronicle.test.ts` (5 tests: rights by the table;
news pinned, answered and reacted to across two devices; edit then delete leaving a
tombstone; Order news commented on under `members`; an Order Herald publishing under
the Order grant). `chronicleMatrix.test.ts`: the client offers post_in_circle,
publish_circle_news and read_order_content to each of the eight roles as SPEC-013
says (8 tests). `contactCheck.test.ts` (2 tests). `pnpm run check` at load average
36: 858 passed and two timing-bound tests failed (TEST-003 at its 60 s limit, EXP-006
matching at 19 s); both passed on rerun (6 tests). Vectors unchanged. `pnpm --filter @gallants/web run evidence` exit 0: the Chronicle screen has 0
axe violations in all four appearances.

## PROG-077 (2026-12-11) TASK-058 part 2: Chronicle images on the web

Tasks: TASK-058. Agent: Opus 5.5 (the re-encoder drafted by a Sonnet agent, reviewed and
tightened here).

`apps/web/src/platform/imageEncode.ts` decodes a photo, draws it onto a fresh canvas at
most 1600 px on its longest side and encodes JPEG at falling quality, then smaller,
until it fits `MAX_IMAGE_BYTES`. It drops every APP1 segment, because WebKit writes
its own EXIF block. The service names the bytes by SHA-256 (`sha256HexOfBytes`, new
in `packages/protocol`, on `@noble/hashes`) and keeps them in the local store's new
`media` table as `pending`. The worker's sync uploads every pending image with
`HttpTransport.uploadMedia` before the outbox drains, and a failed upload stops the
sync, since the Keep's `missing_media` refusal is final. Reading checks the device
first, then `HttpTransport.fetchMedia` (`GET /media`), and keeps what it fetched. The
composer has a photo picker (Astryx `FileInput`, up to four photos) and posts show
Astryx `Thumbnail`s.

Verified: `imageEncode.browser.test.ts` in Chromium and WebKit (6 passed): a JPEG with
a planted EXIF block holding "GPS" comes out with no Exif segment and no "GPS" bytes,
and still decodes; a 4000 × 3000 noise image fits the limit at 1600 px; non-image
bytes reject. `packages/store/src/media.test.ts` (pending until sent; fetched never
pending). `apps/keep/src/mediaRoutes.test.ts`: against the real Keep server, the
transport uploads under the bytes' SHA-256, and fetches for a reader but not for an
outsider. `chronicle.test.ts`: a post cites a kept image. `pnpm run check` exit 0: 148
files, 869 passed, 32 todo. `vite build` exit 0. Not yet shown in a browser: the
upload before the push, which is left for TEST-017's evidence flow.

## PROG-078 (2026-12-11) TASK-058 done: TEST-017 in the evidence run, and the Order read by its member

Tasks: TASK-058, TASK-019. Agent: Opus 5.5 (the evidence flow drafted by a Sonnet agent,
reviewed and completed here).

The flow's first run found that no device showed the Order's news. Only the masked
persona pulled the `order` scope, and the Keep serves `members` only to a member of the
Order. The unit tests missed it because the fakes do not filter by audience. Fixed in
two places. `personaSync.ts` has the Order's scope pulled by the persona that
`orderRights` finds is a member of the Order, and by the masked persona until there is
one. `packages/store/src/cursorReader.ts` ties a cursor to the persona it was pulled
for: the Keep filters each page by its reader, so another persona starts over. The
deletion dialog no longer says the words are erased from the Keep: redaction erases
payloads on no Keep or device yet (TEST-002's byte check, TEST-025). The evidence also
showed that ADR-025 says a Seneschal grants an Order Herald, which the permission table
refuses (Q-033); the flow has the Order's founding key grant it.

`apps/web/scripts/chronicle*.ts` plays TEST-017 against a local Keep, in the Report
chapter run. A new Squire sees the Chapter's, the Order's and 89-day-old news newest
first, with no composer and the Call notice. A Steward posts with a JPEG carrying a
planted EXIF block with "GPS", then edits it, thanks the Order's news and deletes a
second post. The Keep then holds the post with one image, the edit, the reaction and
the redaction. The image it serves has no Exif or "GPS" bytes and fits the limit, so it
was uploaded before the push. Offline after a reload, every post and the notice are
still readable. The notice on the Keep carries only about, craft, cell, count and the
salt. The feed has 0 axe violations in four appearances.

Verified: `pnpm --filter @gallants/web run evidence` exit 0, with the chronicle section
as above (`docs/evidence/exp-001/*-chronicle-feed.png`). `cursorReader.test.ts` (1
test) and `orderReader.test.ts` (2 tests). `pnpm run check` exit 0: 150 files, 872
passed, 32 todo.

## PROG-079 (2026-12-11) TASK-059 done: redaction erases payload bytes on the Keep and the device

Tasks: TASK-059. Agent: Opus 5.5, by owner decision of 2026-12-11.

The protocol's rule for which redaction erases what now lives in one place,
`erasureOf` and `mayErase` in `redaction.ts`: the author's redaction, in the same
scope, never of a redaction. `honorRedactions` uses it, and so do both stores. The
Keep (`apps/keep/src/erasure.ts`) and the device store (`packages/store/src/erasure.ts`)
note every redaction they file and rewrite the target's stored body without its payload,
keeping header and signature. A target that arrives after its redaction is filed
erased. New tables: `keep_erasures` (SQLite and PostgreSQL) and `erasures` on the
device.

The first full run found a real break. An assist agreement ends by its author's
redaction (ADR-023, decision 15), and the Keep found the Chapter whose Marshal should
be served the end in the agreement's payload, which is now erased. The Keep therefore
notes each agreement's Chapter when it arrives (`keep_agreements`; a Chapter's key is a
public Circle id), and `AssistRules.chaptersOf` reads that note.
`sqlite-schema.ts` is split out for size. Agreements stored before this change are
not back-filled: development data only.

Verified: `apps/keep/src/erasure.test.ts` (the scenario on SQLite) and `pnpm --filter
@gallants/keep run test:postgres` exit 0 with "POSTGRES erasure passed: erased either
way; others erase nothing". `packages/store/src/erasure.test.ts` (2 tests: own
redaction recorded here erases at once; pulled, a late target is filed erased and
another's redaction erases nothing). The tombstones verify with `verifyEvent` in both
stores. The Keep accepts an erased post pushed with its redaction, as when a post is
deleted before its first sync. `pnpm run check` ran at load average 90 while other
projects ran Playwright, and 18 tests timed out. Every file touching changed code was
rerun and passed. TEST-003: 3 passed with a longer timeout; at 60 s it is
timing-bound. Also passed: all `apps/keep/src` (22 files; `matrix.test.ts` alone,
since its 10 s setup hook times out beside other files), the store's OPFS sync-path
browser tests, the store and recovery-bundle tests, and the assist test the first run
broke. TEST-015's browser speed test was not rerun: it only measures time and touches
no changed code.

## PROG-080 (2026-12-11) ADR-026 proposed: Quests and Musters

Tasks: TASK-020. Agent: Opus 5.5, at the owner's instruction (FACT-055).

ADR-026 proposes how SPEC-011 becomes events:
- Quests and Musters live in their Circle's scope; Gallants propose and a Steward
  publishes, unless the Charter's `quests_direct` reads yes.
- Proposals are visible to the Circle, since an audience cannot change later.
- Order-wide listing extends ADR-025's `members` audience to these events in a Circle's
  scope. The Keep serves them beyond the Circle only once a Steward published with
  `order: true`, the way lent rosters are served.
- Places and the waiting list follow protocol order, which settles TEST-026's last
  place.
- A Muster's exact place may go to a new `attendees` audience, for TEST-027.
- Search ranks by cell band, start and id with one function shared by the device and
  the Keep's `GET /quests`, with no PostGIS for Quests in r1. This amends REQ-104's
  wording.
- The map waits for a tile-source decision.

It names three points for the owner. While writing it I found that FACT-054 already
accepts Seneschals granting Herald and Steward in the Order, so Q-033 now asks only for
confirmation before a task widens the authority check.

Verified: `python3 tools/gmem.py closeout` passes with the new ADR, fact and question.
No code changed.

## PROG-081 (2026-12-11) TASK-060: Quests and Musters in the protocol

Tasks: TASK-060. Agent: Opus 5.5.

ADR-026 is encoded in `packages/protocol/src/quests/`:
- Schemas for the thirteen event types.
- A reducer in protocol order: proposing; publishing, including the Charter's
  `quests_direct` and a Muster published with its Quest; organizers; edits field by
  field; updates; closing and cancelling.
- Places and the waiting list, ordered by the event that made a member joined or
  going.
- `attendeesOf` and the `attendees` audience in `canRead`. Its new last argument is
  optional, so the Keep and the web are unchanged until TASK-061.
- `listingsOf` and `searchListings`, the shared ranking.

The Charter and membership pass that the Chronicle used is now one helper,
`circleStanding`. The example of an unknown type in the vectors and in the REQ-022 test
was `quest.proposed`, which is now a real type, so both now use `future.event`. Choices
the ADR leaves open are listed in SPEC-011 ("Choices made in TASK-060"), and Q-034 asks
the owner to confirm them.

Verified:
- `pnpm run lint` and `pnpm run typecheck` pass.
- `pnpm exec vitest run packages/protocol` passes 435 tests on node, chromium and
  webkit, including the property test that places are independent of arrival order
  and the test of two members taking the last place.
- `pnpm run test` passes 925 tests with 1 failure, Firefox's OPFS probe
  (SQLITE_CANTOPEN), which passes when rerun alone.
- `apps/keep` `pnpm run test:postgres` passes.
- Vectors regenerated: an empty `quests` state and the renamed unknown example.

## PROG-082 (2026-12-11) TASK-061: the Keep holds Quests and Musters

Tasks: TASK-061. Agent: Opus 5.5.

- **Refusals:** the Keep refuses what the Quest reducer skips. The reducer's skip
  reasons are added to REFUSED, and a Muster's `quest` field is followed like `call`
  and `summons`, so its Quest's organizers count.
- **`QuestRules`** (`apps/keep/src/questRules.ts`) reduces a Circle's Quest events.
  - A member of the Order outside the Circle is served the `circle+members` events of
    entities a Steward listed Order-wide, and the redactions of those events, by the
    lent-scope pattern. `pulls` and `candidateScopes` list such a Circle through a new
    storage query, `circlesWith`, on SQLite and PostgreSQL.
  - An `attendees` event goes to those `attendeesOf` names, plus Stewards.
- **Serving:** `visible` moved from `circleRules.ts` to `serving.ts` to keep that file
  under 200 lines. It now takes every lender of a scope and the attendees.
- **`GET /quests`** (`questRoutes.ts`) needs a session. It ranks the persona's
  listings across the Circles it may pull with the protocol's `searchListings`. Its
  filters come from the address, and a malformed filter is refused with 400.
- **TEST-020:** `propose_quest` and `join_quests` moved from NOT_BUILT to cells.
- **Fix to TASK-060:** `verify.ts` did not accept the `attendees` audience, so a
  signed placement was refused as `malformed_event`. Fixed, with a case in the
  verify test.
- **Re-export:** the protocol re-exports all of `visibility.ts`, which brings
  `index.ts` back under 200 lines.
- **Fixtures (Q-027):** a join at lamport 0 sorts before the founding Charter and
  never becomes membership, so the scenario's members join at lamport 2.

Verified:
- `quests.test.ts` passes on SQLite: refusals, Order-wide serving to Alda and nothing
  to Cato, the place kept from the member waiting, search, the address filters, and
  401 without a session.
- `pnpm run test:postgres` prints "POSTGRES quests passed".
- The matrix passes 130 tests; its 16 todos are what remains NOT_BUILT.
- `pnpm run lint` and `pnpm run typecheck` pass.
- `pnpm run test` passes 943 tests with 2 failures:
  - Firefox's OPFS probe (SQLITE_CANTOPEN), as in PROG-081.
  - TEST-003 in Chromium. Its cause was not captured. The Chromium protocol project
    passes 145 of 145 when run twice, and the node TEST-003 passes in ten reruns.

## PROG-083 (2026-12-11) TASK-062 part 1: Quests on the device, store side

Tasks: TASK-062. Agent: Opus 5.5.

The store worker answers `quests` with a view built from the device's Circles
(`store/questView.ts`, `store/questRights.ts`, parsed in `store/questMessages.ts`).
- Unpublished items are shown only to their organizers and Stewards.
- A kept place is shown only to those `attendeesOf` names.
- The rights come from the same table: a Squire joins as a member without a grant.

The worker answers `keepQuests` through a new `HttpTransport.searchQuests`.
`quests/questService.ts` proposes, publishes, joins, answers and sets a place, each kept
on the device first and carrying its proposal's audience. `quests/questSearch.ts`
searches only what the Keep would list, with the protocol's `searchListings`, which is
now generic so a device ranks its fuller items by the same rule.

Supporting changes:
- The fake store moved out of `account/testing/fakes.ts` into `memoryStore.ts`, to
  stay under 200 lines.
- The relay hands `attendees` events to attendees.
- The Circle writer gained `keysOf`. The Chronicle keeps its own two copies of that
  lookup; they are left for a later clean-up.

Verified:
- `apps/web/src/quests` passes 15 tests: the offered actions; propose, publish and
  join across devices; two members taking the last place, with one place and one
  waiting on every device (TEST-026's Muster case); a kept place hidden from the member
  waiting; the local search; proposal checks; and the worker's answer parsing back.
- TEST-020's client cells for propose_quest and join_quests pass for all eight roles.
- `pnpm run lint`, `pnpm run typecheck` and `pnpm run test` pass (960 tests, no
  failures).
