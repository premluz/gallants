---
id: ADR-021
type: adr
status: accepted
owner: architect
date: 2026-12-09
summary: A Report is one event in the Chapter's scope; a Visitor signs with a report key carried in the status link; the Keep admits by hashcash stamp, rate limits and a Charter switch.
tags: [area/intake, area/security, area/privacy, area/data-model, phase/r1]
related: [ADR-002, ADR-011, ADR-013, ADR-016, ADR-020, SPEC-003, SPEC-008, SPEC-013, REQ-037, REQ-040, REQ-043, REQ-075, REQ-076, REQ-077, REQ-079, REQ-080, REQ-081, REQ-083, REQ-084, REQ-114, TASK-016, TASK-017, TASK-024, Q-023, Q-024, Q-025, FACT-048]
---

# ADR-021: Report intake

## Status

Proposed on 2026-12-09 by the architect (Fable 5.2) for TASK-016, answering Q-025 and
Q-023, and accepted by the owner the same day (FACT-048). Adds to ADR-020; supersedes
nothing.

## Context

`report.submitted` carries only a summary, while the form of SPEC-008 has seven fields,
some sensitive (REQ-040, REQ-080). Anyone may report (FACT-020), yet a Visitor has no
key, only members pull a Circle (ADR-020, decision 9), and nothing limits who pushes a
Report. REQ-076 asks for rate limits, a proof-of-work with no third party and a
Steward's switch; REQ-081 asks that a reporter without an account can follow, add to
and withdraw a Report. A Chapter must run a Report to Deed cycle on a local Keep with
no internet (REQ-051), so a Report cannot depend on an Order-wide service.

## Decision

1. **A Report lives in the scope of the Chapter that will handle it**, chosen by the
   reporter's device before signing, since the scope is under the signature. A Report
   whose place no Chapter covers goes to the `order` scope, which is the Order-level
   queue of REQ-077.
2. **The Keep tells a device which Chapters cover a cell.** `GET /intake/chapters?cell=`
   returns, for recognized Chapters this Keep holds whose Charter `area` covers the
   cell: scope, name, `intake` and `emergency`, in order of recognition. It needs no
   session and discloses nothing about members. The device sends the cell (ADR-013),
   never the point. A member's device may also choose from the Charters it holds, which
   works offline. Until TASK-017 decides how overlapping Chapters share a Report
   (REQ-114), the device takes the first Chapter listed.
3. **The payload is the form.** `report.submitted` carries `fields`, a text map:
   `subject` (`self` or `other`), `subject_knows` (`yes`, `no`, `unknown`), `craft`
   (an id from the craft list), `description`, `place` (address as text), `point`
   (latitude and longitude, optional), `cell`, `when` (`now`, `by`, `recurring`),
   `when_detail`, `contact`, `contact_time`, `reporter_contact`, `notes`. The time
   written is the envelope's `created_at` (REQ-084). The old `summary` field goes; no
   Keep holds a real Report, so the type keeps its name.
4. **A Visitor signs with a report key.** The public form draws a fresh Ed25519 key
   pair in the browser and signs the Report with it. The Keep signs nothing and vouches
   for nothing (ADR-002). A member signs with a persona: the visor of that Circle if
   they are a member there, otherwise the persona they choose.
5. **The status link is the report key.** The link carries the 32-byte seed in the URL
   fragment, which browsers do not send to a server; the same text is shown as a code.
   Whoever holds it is the Report's creator: they say `hello` with the key, read the
   Report's progress, add information and withdraw (REQ-081), and later give feedback
   (REQ-083). The browser does not store it. Losing the link loses the follow-up, not
   the Report.
6. **A visibility may name several audiences**, joined by `+`; any of them may read.
   The first event of a Report and each step that changes its state have visibility
   `role:warden+participants`, so every Warden and the creator read them. What a Warden
   records for Wardens only (corrections, urgency, the sensitive mark, notes: TASK-017)
   stays `role:warden`. A reason given on rejection is therefore written for the
   reporter to read.
7. **A creator outside the Circle is served their own entities** (Q-023). A key may pull
   a scope where it is not a member and receives exactly what `canRead` allows: events
   it signed and `participants` events of entities that name it. `hello` adds the scopes
   where the key created a Report. Nothing else changes in ADR-020, decision 9.
8. **Two creator steps are added.** `report.withdrawn`, by the creator, from
   `submitted`, `in_review` or `needs_info` to `withdrawn`. `report.info_added` is also
   allowed in `submitted` and `in_review`, where it leaves the state unchanged.
9. **Admission is the Keep's; validity is the protocol's.** The gates below decide
   whether a Keep takes a Report in. They are not reducer rules: a Report a Keep holds
   is a Report on every device, and a Warden rejects what should not be there.
   - **Stamp.** A `report.submitted` from a key that is not a member of the scope needs
     a hashcash stamp. `GET /intake/challenge` returns `salt` (16 random bytes), `bits`
     and `expires`; the Keep keeps the salt until it is spent or ten minutes pass. The
     device finds a `counter` such that SHA-256 over the context `gallants/v1/intake`,
     the salt, the event id and the counter starts with `bits` zero bits, using
     `@noble/hashes` (ADR-016). The stamp travels beside the event in the push, not
     inside it, and each salt is spent once. `bits` is Keep configuration; TASK-016
     measures it on a phone, aims for about two seconds and records the value as a fact.
   - **Rate limits.** Per network address and per normalized `contact`: Reports per
     hour and per day, Keep configuration, defaults set in TASK-016. Counters are keyed
     by a hash salted with a value redrawn daily and are deleted after 24 hours. The
     address comes only from the transport or one configured proxy header (Q-008).
   - **Follow-ups.** A creator may add at most 20 events to one Report.
   - **The switch.** The Charter gains `intake`: `public` (default) or `members`, set
     by a Steward (ADR-020, decision 4). With `members` the Keep refuses Reports from
     non-members, the form says the Chapter takes Reports from members only, and the
     Report does not fall through to the `order` queue. The `order` queue has no switch
     in r1: it is always open and always stamped.
10. **The emergency number** is the Charter field `emergency`, set by a Steward. Before a
    place is chosen, and where a Charter has none, the form shows the Keep's configured
    number, and with neither a sentence telling the person to call their local
    emergency number (REQ-079).
11. **Offline** (PRIN-002): a member writes a Report with no connection, choosing among
    Chapters whose Charters the device holds or leaving it to the `order` queue; the
    stamp is fetched and worked at sync. The public form needs a Keep (REQ-084). A
    status link opened offline says it needs a connection.

## Options considered

- **The Keep signs a Visitor's Report.** No key in the browser, but the Keep becomes an
  author that can forge Reports, against ADR-002. Rejected.
- **Visitors must register.** One code path, but it breaks REQ-075 and the owner's
  answer to Q-003. Rejected.
- **All Reports in the `order` scope, routed by a later event.** One queue, but a
  signed event cannot change scope, Chapter Wardens would need Order reads, and an
  isolated Chapter could not take Reports (REQ-051). Rejected.
- **Reports in the reporter's own scope, copied to the Circle** (Q-023). The copy needs
  a signer other than the reporter, and Warden steps would live apart from the Report.
  Rejected.
- **Let a Report's creator read every event of its entity.** No new visibility, but the
  reporter would read Warden notes and the sensitive mark. Rejected for decision 6.
- **A status code of 12 words derived to a key.** Easier to copy by hand, but adds a
  derivation step for a link people will tap. Not taken; can be added later.
- **A third-party challenge service.** Excluded by REQ-076.
- **The intake switch as a reducer rule.** Devices would have to agree on the Charter's
  state at each Report's position; an admission gate needs no such agreement. Rejected.

## Consequences

- Protocol: the `fields` payload, `report.withdrawn`, the `+` form in the visibility
  pattern and in `canRead`, new vectors. SPEC-003 and SPEC-008 are edited on acceptance.
- Keep: two routes without a session, the stamp and limit checks on push, pulls by
  non-members, `hello` listing a creator's scopes, Charter fields `intake` and
  `emergency`.
- Anyone holding a status link reads the Report it made, the address and contact
  included, as the author of an event may always read it. Links stay in browser
  history. The form must say so; TASK-024 weighs it with retention.
- A Keep sees network addresses and contact details while it counts them, and reads
  Report payloads until they are encrypted (REQ-043). When payloads are encrypted in r2
  the per-contact limit needs another design.
- A report key is a key like a persona's, so the Keep serves it the Order scope as it
  does any signed-in key. Q-024 stays open and now covers report keys.
- Events served to a creator carry clock values that hint at how busy a Circle is.
- Routing is the reporter's device's choice, so a Report can reach the wrong Chapter.
  Handing a Report from one scope to another, and overlap (REQ-114), are for TASK-017.

## Validation

TEST-013, with a scripted flood that is throttled by the stamp and by each limit.
Property tests that a Report's state is independent of event order with creator and
Warden steps mixed. Tests that a creator outside the Circle receives only their own
Report's `participants` events, headers included, and that a `role:warden` event of the
same entity never reaches them. A measured stamp time on a phone, recorded as a fact.
