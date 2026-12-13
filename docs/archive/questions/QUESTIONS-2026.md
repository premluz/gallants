---
id: ARC-QUESTIONS-2026
type: archive
status: archived
owner: gmem
date: 2026-12-05
summary: Archived questions for 2026. Not loaded by default; search with --include-archive.
tags: [area/memory]
related: []
---

# Archived questions, 2026

Moved here by `tools/gmem.py archive`. IDs stay valid. Do not edit.

### Q-001: What should "internal communication" cover?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- context: The brief mentions internal communication and then withdraws it.
- default: Beta has notifications, Summons and comment threads on Calls and Quests only. No
  direct messaging. Device-to-device exchange without internet is planned for phase r3.
  See SPEC-016.

### Q-002: In which country does the beta launch, and who is the legal operator?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- context: Decides the data protection regime, hosting region and safeguarding duties.
- default: Design to GDPR standards and host in the EU. See SPEC-004 and SPEC-006.

### Q-003: Who may submit a report of someone needing help?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- default: Anyone, through a public form with abuse limits, as well as signed-in members.
  See REQ-075.

### Q-004: How are Gallants verified before they are sent to vulnerable people?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- default: Vouching inside a Circle (the Accolade) plus Steward approval; no identity
  documents in beta; Calls marked sensitive require a named, verified Gallant. See REQ-038.

### Q-005: Which languages must the beta support?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- default: English and Polish, with all text externalized so more can be added. See REQ-141.

### Q-006: Is the knightly vocabulary in the glossary accepted?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- default: Yes, as written in DOC-007, with plain names in code.

### Q-007: Does the owner accept the proposed architecture decisions?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- context: ADR-002 to ADR-011, ADR-013 and ADR-014 are the architect's proposals.
- default: Experiments in PLAN-001 proceed under the proposals. Feature work waits for the
  decision gate in TASK-012.

### Q-008: Which hosting provider, budget and domain names?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- default: Any EU provider of ordinary virtual servers; nothing provider-specific is used,
  so the choice can be made at TASK-010. See SPEC-006.

### Q-009: Is the beta invite-only, and where is the pilot area?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- default: Invite-only, one pilot Chapter, opened wider after the first review.

### Q-010: Where should the Git repository live?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- context: On 2026-12-05 the owner had a local repository created in the project folder
  (FACT-011). Still open: where the remote lives.
- default: A private GitHub repository created by the owner. Until then work is committed
  locally and checked by the pre-commit hook; a server-side check is added with the remote.

### Q-011: Is emergency escalation in scope?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- context: Reports may describe emergencies the network cannot handle.
- default: No. Gallants is not an emergency service (PRIN-011); intake shows the local
  emergency number and Wardens can mark a report as referred. See REQ-079.

### Q-012: How should signature verification meet the time budget of EXP-003?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- context: Pure JavaScript verification of 10,000 events took about 9.3 s on a desktop
  processor against a budget of 5 s on a mid-range phone; reducing them took about 20 ms
  (PROG-005). The platform's own Ed25519 checked the same signatures in about 1 s but is
  asynchronous. In desktop Chromium and WebKit the same pure JavaScript took 2.6 to 3.9 s
  (PROG-006). Decide at TASK-012.
- default: Keep the synchronous core. Verify each event once, when it arrives, in a
  background worker, and store the result, so a cold rebuild of state reduces events
  without verifying them again. Measure on a phone before choosing anything heavier.
  The owner said on 2026-12-05 to proceed on best judgment, so work continues on this
  default; it is not yet a recorded decision.

### Q-013: Must the private key stay out of the web layer, and survive an uninstall?
- status: answered
- answered: 2026-12-05
- resolution: FACT-020
- asked: 2026-12-05
- context: EXP-002 expects a key that "is not readable from the web layer", but the
  protocol core signs in JavaScript (ADR-016), so the web layer must read the key to
  sign. Ed25519 is not offered by the iOS Secure Enclave. Measured in PROG-008: the iOS
  Keychain kept the stored value after an uninstall, Android removed it with the app.
  Decide at TASK-012 with SPEC-004 (privacy) and the recovery bundle.
- default: For r0 the key is held by the secure storage plugin and read into the web
  layer only to sign. Treat survival across an uninstall as unwanted: the app clears its
  Keychain items on the first launch after an install. Revisit native signing if a
  reviewed plugin offers Ed25519.

### Q-014: How should a PostgreSQL with PostGIS be provided for EXP-004 and EXP-006?
- status: answered
- answered: 2026-12-05
- resolution: FACT-027
- asked: 2026-12-05
- context: TASK-011 must compare local cell matching with PostGIS, and TASK-009 needs a
  containerized Keep. The build machine has no container runtime and no PostgreSQL.
  Options: install Docker Desktop or Colima (also needed for TASK-010), or install
  PostgreSQL and PostGIS with Homebrew for the comparison only.
- default: Until answered, local matching is compared with exact distances to the true
  points of the seeded data (PROG-017); the PostGIS criterion stays unchecked.

### Q-017: May the recovery phrase use the `@scure/bip39` library?
- status: answered
- answered: 2026-12-06
- resolution: FACT-039, ADR-017
- asked: 2026-12-06
- context: REQ-032 needs the 32-byte root secret shown as a phrase with a checksum. The
  common standard is BIP-39 (24 words from a list of 2,048). Writing the encoding and
  shipping a word list by hand would be a home-made security component; `@scure/bip39`
  is by the author of the noble libraries already chosen in ADR-016. A new dependency
  needs the owner's approval, and its current version and audit must be checked and
  recorded as a fact before use.
- default: TASK-029 waits. Registration (TASK-030) is built without the phrase step and
  is not offered to real users until the phrase exists.

### Q-020: May a library be added to draw and read the codes for a second device?
- status: answered
- answered: 2026-12-08
- resolution: FACT-044
- asked: 2026-12-07
- context: ADR-019 adds a second device by two scanned codes. Browsers have no feature
  that both draws and reads QR codes everywhere (FACT-042), so this needs a new
  dependency, which the owner approves. The candidate is `qr` 0.7.2: no dependencies,
  same author as the cryptographic libraries, not audited, and its reader's accuracy on
  photos is modest by its own figures. The mobile shell could later use a native
  scanner plugin instead. Before use, its version and behaviour must be checked on real
  phones and recorded as a fact.
- default: The second-device part of TASK-032 waits. The recovery phrase stays the way
  to add a device, and the bundle (ADR-018) is built first once accepted.

### Q-025: How do Reports work in the protocol, before TASK-016 is built?
- status: answered
- answered: 2026-12-09
- resolution: ADR-021
- asked: 2026-12-09
- context: `report.submitted` carries only a summary, while SPEC-008's form needs who,
  what (craft), where (ADR-013 cells, routing in REQ-077), when, contact details and notes,
  some of them sensitive (REQ-040, REQ-080). The public form (REQ-075, REQ-076) needs: who
  signs a Visitor's Report, which proof-of-work and rate limits the Keep applies, how a
  Steward's members-only switch is recorded, where the emergency number comes from
  (REQ-079), and where a Visitor's Report lands until routing exists (TASK-017). Q-023
  (follow-up) overlaps. Protocol and architecture work: an ADR for the architect, then
  the owner, as ADR-020 was for Circles.
- default: TASK-016 waits; no Report schema changes before the ADR is accepted.

### Q-023: How does a requester who is not a member follow their Report?
- status: answered
- answered: 2026-12-09
- resolution: ADR-021
- asked: 2026-12-09
- context: Anyone may report (FACT-020, Q-003), but ADR-020 decision 9 lets only members
  pull a Circle. A person who reported to a Circle they did not join keeps their own
  copy on the device, yet never receives the Warden's steps on it, such as a request for
  more information (SPEC-008). Options: serve a non-member the entities they take part
  in, report into the persona scope and copy to the Circle, or ask requesters to join.
  This is product and protocol design, for the architect and then the owner.
- default: only members pull a Circle (TASK-040). A requester sees their Report as
  submitted until a later decision; TASK-041 does not build the requester's follow-up.

### Q-022: How are Circles founded, joined and authorized, before TASK-015 is built?
- status: answered
- answered: 2026-12-09
- resolution: ADR-020
- asked: 2026-12-08
- context: TASK-015 (TEST-019, TEST-020) needs protocol decisions that no ADR records:
  (1) how a device and the Keep learn each Circle's founding key, since the Keep and
  `reduceEvents` take one root today, and how a Seneschal's approval of a Charter is
  checked (REQ-111); (2) the Charter, membership, invite and vouch event schemas, and
  the membership state machine (REQ-112, SPEC-003 entity catalog); (3) how an invite
  code is signed and checked offline, and whether it expires; (4) how the Accolade
  becomes Gallant status, as a `gallant` grant or a derived state (REQ-038); (5) how
  anyone can tell a named persona from a masked one to refuse sensitive roles (REQ-122)
  without linking the two (REQ-034); (6) how the Keep filters reads by membership and
  role (REQ-120, SPEC-003 visibility), replacing `scopesFor`'s stopgap. Architecture
  work for Fable (FACT-008), then the owner's acceptance.
- default: TASK-015 waits. No Circle code is written until an accepted ADR answers these.
  ADR-020 (proposed 2026-12-09) answers them once the owner accepts it.

### Q-029: How does a Call stand on the device of a Marshal who is no Warden?
- status: answered
- answered: 2026-12-10
- resolution: ADR-024
- asked: 2026-12-10
- context: A Call stands only while the Report's accepted qualification names it
  (ADR-022, decision 3), and `report.qualified` is read by Wardens and the Report's
  participants (decision 2). A Marshal who is not also a Warden is served the
  `call.opened` and no qualification, so their device skips the Call as `unqualified`
  and, under ADR-023, every Summons to it as `no_call`. The existing test "a Marshal
  no Report step" shows the reads; no test reduced a Call on such a device. Options:
  let Marshals read `report.qualified` (it carries only the Call's id) and have a
  reader who holds no Report take the first authorized qualification of a Report in
  protocol order, with the Keep refusing a `call.opened` whose qualification does
  not stand on arrival; or have a reader without the Report trust the Calls it is
  served. Either changes ADR-022, so it needs an ADR and the owner.
- default: none taken. The protocol is unchanged; TASK-054's console cannot be
  demonstrated for a Marshal who is no Warden until this is decided.

### Q-028: How do Reports written before a Warden's grant reach that Warden?
- status: answered
- answered: 2026-12-10
- resolution: ADR-023
- asked: 2026-12-10
- context: A device pulls a scope from a cursor it keeps per Keep and scope
  (`packages/store/src/log.ts`). Events it could not read when it passed them are not
  served again when it is later granted a role that may read them. Seen in the evidence
  run (PROG-062): a member made a Warden was shown 3 waiting Reports where the Chapter
  held 4; the one written before the grant was missing. The same holds for any role's
  earlier events. Options include the device starting the scope over when its own
  roles change, or the Keep serving a reader what became readable. It touches the sync
  protocol, so it is for the architect, then the owner.
- default: no change; a new Warden sees Reports written after the grant. Earlier
  Reports stay with the Wardens who already held the role.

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

### Q-016: Can TEST-004 hold while signing runs in page script?
- status: answered
- answered: 2026-12-13
- resolution: ADR-033, decision 6 (FACT-072): names what holds against page script and what does not
- holds: no script but the build's own runs on the app's origin, since the site's
  policy allows no inline and no remote script (TASK-075); a copy of the browser's
  storage cannot open the vault.
- does not hold: the build's own script can open the vault, and so can a dependency
  inside it, or whoever controls the host that serves it. Pinned dependencies and the
  age gate answer the first; the mobile shells' secure storage and, in r2, signed
  releases answer the second.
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

