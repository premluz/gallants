---
id: SPEC-017
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: Test strategy and the TEST scenarios that requirements cite. Each scenario names the observable result that proves it.
tags: [area/quality, phase/r0, phase/r1, phase/r2]
related: [SPEC-001, PLAN-001, DOC-008]
---

# SPEC-017: Verification

## Strategy

| Level | Covers | Runs |
|---|---|---|
| Property tests on the protocol core | Signing, canonical encoding, reducers, permission table | every change |
| Contract tests | Event schemas and sync API across versions | every change |
| Integration tests | Client store against a real Keep in containers, including network loss | every change |
| End-to-end tests | The scenarios below, driven through the interface in a browser | before merge to main |
| Device checks | Mobile shell on real iOS and Android devices | before each release |
| Drills | Restore, failover, erasure | before each release |

No scenario is "passed" until its evidence is recorded in a progress entry (PRIN-009). All
fixtures use invented people and places.

## Scenarios

### TEST-001: Tampered events are rejected
Altering any header field, the payload or the signature of a valid event makes every
runtime reject it with a reason. Covers REQ-020, REQ-021.

### TEST-002: Redaction keeps the log verifiable
After a payload is redacted, the event still verifies, reducers produce the "removed"
state, and the payload bytes are absent from the store. Covers REQ-024.

### TEST-003: Replay in any order gives the same state
For generated sets of valid events, every permutation reduces to an identical state in
browser, shell and Keep runtimes. Covers REQ-010, REQ-011, REQ-023.

### TEST-004: Private keys stay on the device
Network capture during registration and use shows no private key material; the stored key
cannot be exported by script that is not part of the build (ADR-033, decision 6, which
answers Q-016). Covers REQ-030.

### TEST-005: Recovery on a new device
With the recovery phrase, and separately with passphrase and Keep bundle, a new device
regains both personas and their history. With neither, it cannot. Covers REQ-032.

### TEST-006: Personas cannot be linked
A second member in the same Circles, with full access to their own device's data and
traffic, finds no field or timing that ties one account's two personas together. Covers
REQ-033, REQ-034, REQ-035, REQ-070, REQ-073, REQ-113.

### TEST-007: Work offline, sync later
With the network off: read feeds, edit a profile, post, write a Report, answer a Muster.
Restart the app. Network on: everything arrives once, marks clear, storage and sync
status were shown throughout. Covers REQ-012, REQ-045 to REQ-047, REQ-050, REQ-052,
REQ-053, REQ-084.

### TEST-008: Interrupted sync resumes
Cutting the connection at random points during push and pull never loses or duplicates an
event. Covers REQ-048.

### TEST-009: Rejections are shown
An event the Keep refuses (revoked role) is rolled back locally and shown as not accepted
with its reason and a retry or discard choice. Covers REQ-021, REQ-049, REQ-134.

### TEST-010: Restore a Keep elsewhere
From backups alone, a Keep is rebuilt on a clean host with one command; clients reconnect,
re-push the missing day, and all data verifies. Restricted payloads are unreadable in the
raw backup. Covers REQ-003, REQ-013, REQ-015, REQ-029, REQ-042, REQ-055 to REQ-058.

### TEST-011: Fail over to another address
With the first address blocked, clients reach the Keep through the second without user
action, and accept an updated Keep list. Covers REQ-003, REQ-013, REQ-059.

### TEST-012: Register and build a profile
A new member registers with only an alias, records the phrase, picks crafts, area and
availability, offline, and appears in a Circle roster after joining. Covers REQ-031,
REQ-065, REQ-066, REQ-069.

### TEST-013: Submit a Report as a Visitor
The public form accepts a valid Report, shows the emergency notice, warns on unneeded
sensitive detail, gives a status link, and throttles a scripted flood. Covers REQ-005,
REQ-040, REQ-075, REQ-076, REQ-079, REQ-081.

### TEST-014: Qualify a Report
A Report is routed to the Chapter covering its location, a duplicate is flagged and
merged, the Warden edits and qualifies it, and a Call exists with a complete log. Covers
REQ-077, REQ-078, REQ-082, REQ-114.

### TEST-015: Match by skills and location
Against a seeded Chapter of 2,000 invented members, a Call needing two crafts returns the
expected ranked candidates with explanations in under one second, online and offline;
unconfirmed regulated crafts and masked personas are excluded from a sensitive Call; an
assisting Fellowship can be included. Covers REQ-039, REQ-050, REQ-067, REQ-085, REQ-086,
REQ-117.

### TEST-016: Summons to Deed
A Marshal summons three candidates; one accepts and releases a phone number, and only then
sees the address; one declines; one expires and the next candidate is proposed; the
thread works; the Deed is confirmed through the feedback link. Covers REQ-037, REQ-080,
REQ-083, REQ-088, REQ-089, REQ-091, REQ-092, REQ-147.

### TEST-017: The Chronicle
Feed shows the right scopes in time order; role rules for posting hold; edit, delete and
react work; 90 days are readable offline; a generated notice has no personal data; an
uploaded photo has no location metadata. Covers REQ-027, REQ-095 to REQ-097, REQ-099,
REQ-100, REQ-102.

### TEST-018: Find a Quest near me
Location search, nearest first and filtered (FACT-058), returns the same ordered results
from the Keep and from the offline store; propose, approve, join, hit capacity, join the
waiting list; roster search by craft works. Covers REQ-072, REQ-103 to REQ-107, REQ-127.

### TEST-019: Found a Circle and grant roles
Found a Chapter, invite by code, vouch twice and confirm an Accolade, grant and revoke a
Marshal; the authority chain verifies on a device that was offline throughout; masked
personas cannot be granted sensitive roles. Covers REQ-026, REQ-038, REQ-071, REQ-111,
REQ-112, REQ-115, REQ-119, REQ-122, REQ-124, REQ-126.

### TEST-020: The permission matrix holds
For every cell of the matrix in SPEC-013, a generated test confirms the client hides the
action and the Keep refuses the event and the read, including for a Keep administrator.
Covers REQ-011, REQ-014, REQ-080, REQ-096, REQ-108, REQ-120, REQ-121, REQ-123, REQ-131.

### TEST-021: Administration and audit
Member management, settings, a flag through to sanction and appeal, Keep console, bulk
invites and export all work, and each action appears in the audit log; dashboards suppress
small counts. Covers REQ-093, REQ-101, REQ-116, REQ-125, REQ-128 to REQ-130, REQ-132,
REQ-133.

### TEST-022: Accessibility and languages
Automated and manual checks at WCAG 2.2 AA on every flow, in both themes; every string
comes from translation files; the interface is complete in each shipped language. Covers
REQ-004, REQ-138, REQ-141.

### TEST-023: One build on web, iOS and Android
The same interface bundle installs as a PWA and runs in both mobile shells with secure key
storage, native SQLite and background sync, within the performance targets. Covers
REQ-001, REQ-062, REQ-135 to REQ-137, REQ-142.

### TEST-024: Notifications
Each type is raised from synced events; with push disabled they still appear on open;
push bodies contain no personal data; preferences and quiet hours hold; reminders fire.
Covers REQ-064, REQ-098, REQ-109, REQ-143 to REQ-146.

### TEST-025: Erasure
Deleting an account and erasing a Report remove the personal payloads from the Keep, its
next backup cycle, and other devices at next sync, leaving verifiable tombstones; closed
Calls are redacted after the retention period. Covers REQ-041.

### TEST-026: Concurrent decisions resolve the same way everywhere
Two Wardens decide one Report offline; three Gallants accept a Call needing one; two
members take the last place at a Muster. After sync every device shows the same winner
and the others see a clear "superseded" notice. Covers REQ-025, REQ-028, REQ-090, REQ-107.

### TEST-027: Precise locations do not leak
No API response, local database of an ordinary member, or console view contains a
Gallant's position more precise than their cell. Covers REQ-036, REQ-068, REQ-087.

### TEST-028: A Chapter on a local Keep with no internet
Phase r2. Devices on an isolated network sync through a local Keep, complete a Report to
Deed cycle, and reconcile with the main Keep when an uplink returns. Covers REQ-051.

### TEST-029: Two Keeps, one Circle
Phase r2. A Circle is mirrored to a second, independently run Keep, its home is moved,
members follow automatically, and cross-Keep discovery works. Covers REQ-060, REQ-061,
REQ-074, REQ-110, REQ-118.
