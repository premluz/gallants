---
id: DOC-011
type: questions
status: active
owner: prez
date: 2026-12-05
summary: Open questions for the owner, each with the default agents take until it is answered.
tags: [area/memory, area/product]
related: [DOC-008, DOC-002]
---

# Questions

An open question keeps its uncertainty visible. Each one states the default that work
proceeds on. To answer: record the answer in an ADR, fact or spec, then set
`status: answered`, `answered: <date>` and `resolution: <ID>`.

### Q-015: How does a device notice that a Keep was restored and lacks its events?
- status: open
- asked: 2026-12-06
- context: REQ-058 says devices refill a restored Keep by re-pushing what it lacks, but
  SPEC-005 does not say how a device learns that. A cursor check alone misses events a
  device pushed after its last pull. Needed for TASK-010 (EXP-005). A protocol question
  for the architect and the owner.
- default: Each Keep database has a random lineage, returned with every pull and
  replaced by every restore. A device that sees a Keep's lineage change re-queues every
  accepted event of the scopes it syncs (the Keep de-duplicates), drops its cursors for
  that Keep and pulls from the start. Implemented for EXP-005 only (TASK-010); cost
  grows with the events a device holds, which TASK-012 should weigh.

### Q-016: Can TEST-004 hold while signing runs in page script?
- status: open
- asked: 2026-12-06
- context: TEST-004 says the stored key cannot be exported by page script. The protocol
  core signs with a JavaScript library (ADR-016), which needs the raw persona key, and
  both keys are derived from the root secret (ADR-003). TASK-028 therefore encrypts the
  root secret at rest under a non-extractable WebCrypto key: a copy of the browser's
  storage is useless, but script running on the origin can still ask the vault to open
  it. Non-extractable Ed25519 keys in WebCrypto would close the gap for signing, but
  cannot be derived from a root secret without exposing it once, and would change
  ADR-003 and ADR-016. For the owner and the threat model (TASK-024).
- default: Keep the root secret encrypted at rest as built, hold opened secrets only in
  memory, and treat script injection as the threat TASK-024 must answer (content security
  policy, no third-party script). TEST-004's second half stays unmet until this is decided.

### Q-018: How does a device learn the founding key of its Order?
- status: open
- asked: 2026-12-06
- context: The local store needs the Order's founding key to judge role grants, and
  registration opens the store before the device has met any Keep (REQ-065 is offline).
  TASK-030 therefore compiles a key into the web app (`apps/web/src/order.ts`). That key
  is the invented development Order: its secret key is the published test fixture, so
  anyone could grant themselves any role under it. For the architect and the owner,
  before TASK-015 (Circles and roles) and before any real member.
- default: One Order per build, its founding key a build-time constant. A real key is
  generated and kept by the owner before TASK-023; until then no build is given to real
  members.

### Q-019: When does "available now" lapse, and what hours are the parts of a day?
- status: open
- asked: 2026-12-07
- context: REQ-069 asks for an "available now" switch and a weekly pattern but not how
  matching (SPEC-009) reads them. A switch left on for a week misleads a Marshal, and
  "morning, afternoon, evening" need clock hours and a time zone before a Call's time
  window can be compared with them. TASK-036 stores the instant the switch went on, so
  any lapse rule can be applied later without changing the format. For the architect,
  before TASK-018 (matching).
- default: The switch stays on until the member turns it off; the parts of a day are
  labels without hours, in the member's local time.

### Q-021: ADR-019's check number cannot be compared before the secret is shown
- status: open
- asked: 2026-12-08
- context: ADR-019 step 4 has both devices show a check number from both one-time public
  keys before the first device shows its answer code. The new device learns the first
  device's key only from that answer code, so it cannot show the number in time. A
  number from the new device's key alone does not help: someone who photographs the new
  device's code can try about a million keys of their own in seconds until one gives the
  same six digits, then show that code to the first device. A sound check needs a third
  step (a commitment, or a code shown back) or a much longer comparison. This is
  security design, for the architect (FACT-008) and then the owner's acceptance.
- default: ADR-019 stays proposed and the second device is not built. The recovery
  phrase and the bundle stay the ways to add a device.

### Q-027: What makes a join by Circle code take the Charter's join mode?
- status: open
- asked: 2026-12-10
- context: A device that joins by Circle code has never read the Circle, so its join
  gets clock value 1 (`circleService.join` passes 0 as the floor), the same as the
  Charter. Equal clocks order by event id, so about half of such joins sort before the
  Charter, are reduced under the default mode and stay "Asked to join" in a Circle
  whose Charter says anyone may join. Seen in the evidence run: with a Circle code the
  member's flow passed once and failed twice; with an invite, which carries the clock,
  three of three (PROG-058). Options include a clock floor in the Circle code, or
  reading a waiting join again under the Charter in force. It changes ADR-020, so it is
  for the architect, then the owner.
- default: no change; the evidence run joins by invite. Open Circles joined by code
  need a Steward's admission when the join sorts first.

### Q-040: Should an admission raise a notification on the admitted member's device?
- status: open
- asked: 2026-12-12
- context: ADR-029 lists `membership` among the 14 types, raised by an admission for
  the member admitted. Decision 3 says a first pull of a scope raises nothing, with
  two exceptions (an open Summons, an open info request). A persona who asked to join
  cannot pull the Circle until admitted, so the admission always arrives in that first
  pull and is never listed. PROG-105 shows it in a browser: admitted to a Fellowship,
  the device lists later news from it and not the admission. A removal is not listed
  either, as the removed device can no longer pull (Q-030). So no real flow lists
  `membership` on the web. The Keep's wake for it was not looked at. Also seen: a
  role granted while a pull restarts for an earlier grant is taken into the baseline
  and not listed. For the architect, then the owner; it bears on TASK-071.
- default: unchanged. The evidence run has the Gallant admitted, reports what the
  device lists as `membershipOnAdmission` (0), and checks the other 13 types.

### Q-039: Who is the controller, and on what legal basis are Reports processed?
- status: open
- asked: 2026-12-12
- context: DOC-017 (threat model and impact assessment, TASK-024) cannot answer legal
  points. A Report can hold health and similar data about a person who has no account
  and may not have written it. Open: who the data controller is (the owner, a body to
  be founded, each Chapter); the legal basis for Reports and for special categories;
  whether an assessment under Article 35 is required and a prior consultation under
  Article 36; who answers requests from people with no account; what the notice to
  users must say. For the owner, with a lawyer.
- default: the project acts as if the assessment is required and the owner is the
  controller for the pilot. No real user is invited before this is answered.

### Q-038: Who counts the overview figures a Steward's device cannot?
- status: open
- asked: 2026-12-12
- context: ADR-028 decision 14 has a Steward's device count every overview figure from
  audit headers. Two figures cannot be counted that way: the time from Call to
  confirmed Summons, and Calls with a Deed against Calls closed. Both need the Summons
  payload that names its Call, and a header has no payload. A Steward is not in a
  Summons' audience, so the device cannot read it in full either. Found in TASK-066. A
  protocol question for the architect, then the owner.
- default: the device counts the other figures. These are Reports by state, the median
  time to first assessment, Calls closed, and Gallants with a Deed in 30 days, from the
  Deeds every member is served. Its screen says the two others need the Keep. TASK-067
  could have `GET /keep/status`, or a per-Circle route for holders of
  `view_audit_log`, count them on the Keep, which holds the payloads.

### Q-037: Are the moderation encodings the ones intended?
- status: answered
- answered: 2026-12-12
- resolution: FACT-061
- asked: 2026-12-12
- context: TASK-063 encoded ADR-028 where its wording leaves room (SPEC-014, "Choices
  made in TASK-063"): an expulsion stops grants and blocks admission until lifted, a
  role read ignores a suspension unless the caller gives a time, removal also erases
  edits and updates, and a review counts only after the appeal. For the owner.
- default: built as described; TASK-064 and TASK-065 build on it.

### Q-036: Does a Quest search need a radius?
- status: answered
- answered: 2026-12-12
- resolution: FACT-058
- asked: 2026-12-12
- context: TEST-018 and REQ-104 ask for a search "with a radius". ADR-026, decision 9
  filters by date, craft, Circle, kind, places and words, and orders by distance band
  between coarse cells, with no radius filter. TASK-062's evidence shows the device
  and the Keep agree on that order with filters in the address. A radius would be one
  more optional filter (`within`, in distance bands) in the shared ranking function,
  the address and `GET /quests`. For the owner.
- default: no radius; results are ordered nearest first. TASK-020's TEST-018 criterion
  stays unchecked until this is answered.

### Q-035: How does a member who gains a Muster place get a place set earlier?
- status: answered
- answered: 2026-12-12
- resolution: ADR-027
- asked: 2026-12-12
- context: TASK-062's evidence run: a Steward set a Muster's place for attendees
  (ADR-026, decision 7), then two Squires answered going. The one holding the place
  was never shown it in six syncs. The Keep left the `muster.placed` event out when
  that device first pulled past it, because the device was no attendee then, and a
  cursor only moves forward. ADR-023, decision 16 restarts a scope's pull when an
  event names the device's own persona. Gaining a place names no one, and the
  device's own answer never arrives as a new event on its own device. Options: (a)
  widen decision 16: restart the scope's pull when the persona's own going answer is
  accepted, or a new answer or capacity edit arrives on a Muster it answered going
  to; (b) the Keep serves an attendee the latest place of each Muster it attends.
  For the architect, then the owner.
- default: none taken. TEST-018's place-for-attendees check stays red and TASK-062
  stays open. Recommended: (a), the pattern ADR-023 already accepts.

### Q-034: Are the Quest and Muster encodings the ones intended?
- status: open
- asked: 2026-12-11
- context: TASK-060 encoded ADR-026 where its wording leaves room (SPEC-011, "Choices
  made in TASK-060"): only the proposer names organizers, a Muster's organizers
  include its Quest's, joining needs the item published, a Steward may also place a
  Muster, and a Muster published with its Quest is listed when the Quest is. For the
  owner.
- default: built as described; TASK-061 and TASK-062 build on it.

### Q-033: Who grants Herald and Steward in the Order's scope?
- status: open
- asked: 2026-12-11
- context: ADR-025, decision 2, says Order news needs a Herald or Steward grant in the
  `order` scope, "which a Seneschal grants". The permission table gives granting
  (`manage_members`) to Stewards and the founding key, not to Seneschals, and REQ-119
  names only Steward at founding and Seneschal as a Seneschal's grants. So the Keep
  refuses a Seneschal's Herald grant in the Order. The owner accepted ADR-025 with this
  point named (FACT-054), so the gap is in the implementation: the authority check and
  REQ-119 were never widened. For the owner: confirm, so that a task can widen them.
- default: the Order's founding key grants them; TEST-017's evidence does so.

### Q-032: Are the Chronicle's encodings the ones intended?
- status: open
- asked: 2026-12-11
- context: TASK-056 encoded ADR-025 with two departures from its wording (SPEC-010,
  "Choices made in TASK-056"): comments, their edits and reactions sit on the post's
  entity and a comment is named by its event id, so a deleted comment keeps its place;
  and a notice's craft must be a skill key and a notice may carry no other field. It
  also fixed the reaction set and four images a post. For the owner.
- default: built as described; TASK-057 and TASK-058 build on it.

### Q-031: Are the encodings of a Fellowship's assist the ones intended?
- status: open
- asked: 2026-12-11
- context: ADR-023, decision 15, says what an assist does and not how the reducers
  admit it. TASK-055 chose (SPEC-009, "Choices made in TASK-055"): an optional
  `fellowship` field on `summons.sent`; the check that the agreement stands and the
  Gallant is the Fellowship's member made by the Keep alone, devices taking the
  Summons as served; a summoned member of a Fellowship taking a Marshal's steps on
  that Summons as served, since the Chapter's grants are not theirs to read; and the
  Fellowship's Charter served with the roster, although the decision says "nothing
  else", because without the join mode a device cannot tell who is a member. Wire
  format and trust rules: for the architect and then the owner.
- default: built as described. TASK-055's first criterion stays unchecked until the
  Charter's serving is confirmed or replaced.

### Q-030: How does a device learn that its member was removed from a Circle?
- status: open
- asked: 2026-12-10
- context: ADR-023, decision 16, has a device delete what it may no longer read when it
  reduces a removal naming its own persona. A Keep serves a removed member only the
  events they wrote, so the `membership.removed` never reaches the device: it keeps
  everything it held of the Circle and still shows the member as one
  (`apps/keep/src/standing.test.ts`, PROG-068). The same holds for a member who left
  on another device. Options: the Keep serves a persona the membership events on its
  own membership entity whatever its standing; or `hello` lists the scopes the persona
  may read and the device deletes a Circle that left the list. Protocol and privacy
  design, for the architect and then the owner.
- default: nothing more is built. A removed member's device keeps the Circle content it
  already held and is served nothing new.

### Q-026: How does a member's profile reach the other members of their Circles?
- status: answered
- answered: 2026-12-10
- resolution: ADR-023
- asked: 2026-12-09
- context: REQ-072 (roster search by craft, language and area) and REQ-115 (the roster)
  need fellow members' `circle` profile fields, but profiles are written in the
  persona's own scope (TASK-034) and the Keep serves a persona only the Order scope, its
  own scope and its Circles (ADR-020 decision 9). So no member receives another's
  profile; the Circle page shows key prefixes (PROG-050). Options include copying the
  profile into each Circle's scope or serving a persona scope to co-members; each bears
  on unlinkability (REQ-035, REQ-070, TEST-006) and on what a Keep learns. No profile
  field holds a language yet. For the architect, then the owner.
- default: TASK-014's roster search waits; no profile placement changes before a decision.

### Q-024: May a Visitor read the Order scope?
- status: answered
- answered: 2026-12-11
- resolution: ADR-025
- asked: 2026-12-09
- context: SPEC-013 says Visitors may not read the Order Chronicle or public Quests, but
  the Keep lists the Order scope to every persona in `hello` and serves it (TASK-040),
  and `public` visibility is open to all. Either Visitor means someone with no persona
  at all, or the Keep must withhold Order content from personas without a Circle role.
  For the architect, then the owner; it bears on TASK-019.
- default: unchanged; the matrix test leaves `read_order_content` as a todo (PROG-051).
