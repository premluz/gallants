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

## PROG-030 (2026-12-06) Devices verify pulled events on every core

Tasks: TASK-026. Agent: Opus 5.5.

Done: the Keep's verifier pool became `PooledVerifier` in `packages/protocol/src/batch/`
over a small worker port; the Keep wraps Node.js threads, the store wraps Web Workers
(`@gallants/store/browser-verify`). `LocalStore` takes a `Verifier` (default: the
calling thread) and verifies each pulled page before the write transaction; `ingest`
takes the verdicts. A request that cannot be sent to a worker now fails that call
instead of staying pending forever, a gap the Keep's pool also had. The phone page has
a "pooled" step: 10,000 events on one worker per core, first and second call.

Verified: `pnpm run check` passes (119 tests); the new browser tests show worker
verdicts equal the page's, in order, in Chromium and Firefox. The phone page in
headless browsers on the Mac, 10,000 events, one thread against the pool's second call:
Chromium 16 workers 2,307 to 850 ms, Chromium 4 workers 3,281 to 1,134 ms, Firefox 4
workers 12,179 to 3,982 ms. First calls, which include starting workers: 1,908, 1,676
and 4,157 ms.

Not done: a phone run of the pooled step. That the phone gets under 5 s is a projection
from these ratios, not a measurement.

## PROG-031 (2026-12-06) A placeholder "Answer the Call" that works offline

Tasks: TASK-027. Agent: Opus 5.5.

Done: on the Calls for Aid screen, "Answer the Call" records an offer to help in the
browser's local storage and the card shows "You offered to help" with a note that the
offer stays on this device; "Withdraw offer" removes it. No address or contact is shown
or sent, as REQ-089 keeps those until a Summons is accepted. TASK-018 replaces it.
The EXP-001 evidence script now answers a Call with the network off, reloads, and scans
the offered state.

Verified: four unit tests on the offer store (reload, withdraw, other Calls untouched,
corrupt data fails loudly); `pnpm --filter @gallants/web run evidence` passes: the
offer is present after an offline reload and axe finds no violations; `astryx doctor`
passes on source and build; `pnpm run check` passes.

Not done: no person has looked at the offered state yet; it is in the refreshed
`docs/evidence/exp-001/offline-start.webm`.

## PROG-032 (2026-12-06) ADRs accepted by the owner; root secret and browser vault

Tasks: TASK-012 (note only), TASK-013, TASK-028. Agent: Fable 5.2.

Done: recorded the owner's acceptance of ADR-002 to ADR-011 and ADR-013 to ADR-016
(FACT-038) in each ADR, the state and the handoff; TASK-012 stays open for the evidence
review. Split TASK-013 into TASK-028 to TASK-032. Built TASK-028: `generateRootSecret`
in the protocol core, and a browser vault in `apps/web/src/platform/rootSecretVault.ts`
that keeps the root secret in IndexedDB encrypted with AES-GCM under a non-extractable
WebCrypto key. Raised Q-016 and Q-017.

Verified: `pnpm run check` passes. New tests: the root secret is 32 random bytes and
gives two distinct, repeatable personas (Node.js, Chromium, WebKit); in Chromium and
WebKit the vault opens the same secret from a new instance, refuses a second account,
refuses a malformed secret, and the stored record holds a key that `exportKey` rejects
and no plaintext.

Not done: nothing uses the vault yet, so there is nothing to see in the app. TEST-004
is not met (Q-016): no network capture was made, and page script can still open the
secret. Firefox and the mobile shells were not run.

## PROG-033 (2026-12-06) TASK-029: recovery phrase encoding

Tasks: TASK-029. Agent: Fable 5.2.

Done: the owner approved `@scure/bip39` (Q-017, FACT-039); ADR-017 records the
construction. `recoveryPhraseOf` and `rootSecretFromPhrase` in the protocol core turn the
root secret into 24 BIP-39 English words and back.

Verified: `pnpm run check` passes. `recovery.test.ts` in Node.js, Chromium and WebKit:
the published BIP-39 vector for 32 zero bytes; a round-trip property over random
secrets; the phrase restores both personas; spacing and case are ignored; an unknown
word, a failed checksum and a 12-word phrase are refused.

Not done: no screen shows or accepts a phrase yet, so "shown once" and "restores on a
clean device" are open. The library's audit claims were read, not checked (FACT-039).

## PROG-034 (2026-12-06) TASK-033: the local store runs in the web app

Tasks: TASK-033. Agent: Fable 5.2.

Done: `apps/web/src/store/`: a dedicated worker opens the EXP-004 `LocalStore` on the
origin private file system; a page-side client records signed events and reads a
persona's profile. Both sides parse every message; requests are answered in order.

Verified: `pnpm run check` passes. `storeClient.browser.test.ts` in Chromium and
Firefox: two profile events recorded, the store closed and reopened, the merged profile
read back; an unknown persona gives nothing; an event with a broken signature field is
refused with a message and the next call still works.

Not done: no screen uses the store, so the worker is not in the production bundle yet
and the WebAssembly file is not in the offline precache. Safari was not run (Playwright's
WebKit has no origin private file system, PROG-014). The mobile shell needs its own driver.

## PROG-035 (2026-12-06) TASK-030: registration on the web, offline

Tasks: TASK-030, TASK-029 (phrase shown once). Agent: Fable 5.2.

Done: the Coat of arms screen now holds the member's own account. With none on the
device it shows "Join the Order": alias, first craft with a level, area; then the
24-word recovery phrase, shown once and confirmed; then the root secret is sealed in the
vault, the masked persona signs a first `profile.set` event, the store worker keeps it,
and the screen shows the coat of arms read back from the store. The area is reduced to
its cell on the device. The invented profile fixture is gone. Encoding choices are in
SPEC-007; the Order's founding key is a development constant (Q-018). The service worker
now precaches the SQLite WebAssembly file.

Verified: `pnpm run check` passes (51 files, 166 tests), including unit tests for the
field encoding and for the account service (both personas, a valid signed event by the
masked persona in its own scope, no trace of the named key in it, a second account
refused). `pnpm --filter @gallants/web run evidence` on the production build, Chromium,
network off: an empty form shows its problems, the form is filled, 24 numbered words are
shown, the coat of arms appears and is still there after a reload; axe finds no WCAG
2.2 AA violations on the form (four appearances), the phrase step and the coat of arms.
`astryx doctor` passes on source and build. One screenshot of the form was looked at.

Not done: TEST-012 needs the mobile shells and a Circle roster. Firefox, Safari and a
phone were not run. A second tab cannot open the store. No restore from the phrase. One
of five full test runs reported an error that was not captured and did not recur in
three further runs or in eight runs of the storage project; cause unknown. The refreshed
`offline-start.webm` shows the phrase of a throwaway account that exists nowhere else.

## PROG-036 (2026-12-06) TASK-029: restore from the recovery phrase on a clean device

Tasks: TASK-029. Agent: Fable 5.2.

Done: "I have a recovery phrase" on the Join screen opens a restore step: the 24 words
are typed into a field with spelling checks, autocorrect and autofill off; a phrase that
does not decode is refused with one message; a valid one seals the root secret and the
device has its account. With no history on the device the screen says it returns when
the device can reach its Keep, and offers the coat of arms form. The evidence script was
split into three files.

Verified: `pnpm run check` passes. Unit test: an account made from the phrase of
another has the same named and masked keys and no profile. Evidence run on the
production build in Chromium: the phrase read from a registration is typed, reversed,
into a second browser profile with the network off and refused; typed correctly it gives
"Finish your coat of arms", still there after a reload; axe finds no WCAG 2.2 AA
violations on the refused and restored states. The phrase is not in the printed report.
`astryx doctor` passes on source and build.

Not done: history does not come back, because the web app does not sync (TEST-005 stays
open). A wrong phrase that passes the checksum (1 in 256) restores an empty account and
nothing tells the member; that needs the sync. Filling the form after a restore writes a
second first-profile event with the same clock value as the original. Firefox, Safari
and phones were not run.

Test runs under load: one full run in this session failed with three 60 s timeouts in
tests this work does not touch (Keep sync, reducer order, cell matching), 144 s in all,
while the machine's load average was above 60 from headless browsers of another agent
session. The next run passed in 40 s (51 files, 167 tests). The uncaptured error noted
in PROG-035 came from a run that was slow in the same way; that it had the same cause
is likely, not shown.

## PROG-037 (2026-12-07) TASK-034: the web app syncs with a Keep

Tasks: TASK-034. Agent: Fable 5.2.

Done: the store worker has a `sync` call (push, then pull, as one persona) that reports
what was sent, pulled and is still waiting; the account service syncs the masked
persona's scope; the Coat of arms screen shows whether the Keep was reached, with "Sync
now". The Keep answers cross-origin requests. `LocalStore.retryNow` ends the outbox's
wait when the member or the returning network asks. Fixed a bug found on the way:
`HttpTransport` called `fetch` as a method, which browsers refuse, so it had never
worked outside Node.js. Choices are recorded in SPEC-005.

Verified: `pnpm run check` passes (51 files, 174 tests). Chromium and Firefox, against
a real local Keep: a profile pushed by one store is pulled by a clean store with the
same keys; with the Keep unreachable the failure is reported and one event waits, a
plain sync leaves it waiting (backoff), a retry sends it. Node.js: the Keep answers a
preflight with 204 and the allow headers and still returns 401 without a session; the
account service says hello only as the masked persona. Evidence run on the production
build in Chromium with a local Keep behind `/keep`: registered offline, the screen says
the Keep was not reached; network back, "Up to date with your Keep"; a second, empty
browser profile restored from the phrase offline shows "Finish your coat of arms", and
after the network returns shows the original alias. `astryx doctor` passes.

Not done: only the phrase path of TEST-005; the passphrase bundle is TASK-032. Safari,
phones and the mobile shells were not run. The sync line is on one screen. The first
version said "up to date" while an event was still postponed; the evidence run caught
it, and the summary now counts waiting events. The quiet five-second look also pulls
each time while online, which is more traffic than needed.

## PROG-038 (2026-12-07) TASK-035: editing the coat of arms

Tasks: TASK-035, TASK-014 (started). Agent: Fable 5.2.

Done: "Edit coat of arms" opens an editor for the alias, the area and the crafts: a
level per craft, a remove button, and a searchable "Add a craft" grouped as in SPEC-007.
Saving writes one `profile.set` event with only the changed fields, at the next clock
value of the scope, and syncs. The store gained `head` (the next clock value and the
author's latest event of a type) and the worker a call for it; the store's queries moved
to their own file. The craft list is now twelve crafts in six groups, still a stand-in.
Encoding rules are in SPEC-007.

Verified: `pnpm run check` passes (51 files, 178 tests): the field diff (only changes,
an empty level for a craft given up, nothing for no change, no crafts refused); the
account service (the edit is valid, clock value 2, same entity, parent named, and a
repeat writes nothing); the store's `head`. Evidence run on the production build in
Chromium, network off: First aid added as Expert, Carpentry removed, the area changed
to Fenwick Cross, all still so after a reload; axe finds no WCAG 2.2 AA violations in
the editor; with the network back the device is up to date, and a second browser
profile restored from the phrase shows the alias and "First aid: Expert" after its sync.
`astryx doctor` passes on source and build.

Not done: no person has looked at the editor. Firefox, Safari and phones were not run
for the screens. An area outside the short place list cannot be chosen. Two devices
editing the same craft offline are merged by clock value and event id, untested here.

## PROG-039 (2026-12-07) TASK-036: availability on the coat of arms

Tasks: TASK-036, TASK-014. Agent: Fable 5.2.

Done: the Coat of arms screen has an Availability card: an "Available now" switch, an
"Away until" date and the weekly pattern with its own editor (parts of the day per
weekday). Each switch writes one `profile.set` event at once; the pattern editor writes
one event with only the days that changed. These events have `role:marshal` visibility
and continue the same profile; `profileEvent` now takes the visibility. Encoding rules
are in SPEC-007; Q-019 asks when "available now" lapses and what hours the parts mean.

Verified: `pnpm run check` passes (52 files, 186 tests): the field encoding (one field
per switch and per day, only changes written, unknown values read as unset, the away
date against the member's calendar) and the account service (three changes give three
valid events, each `role:marshal`, same entity, parent named; a repeat writes nothing;
refused without a coat of arms). Evidence run on the production build in Chromium,
network off: the switch on, away until 14 March 2031 and Saturday morning are all still
so after a reload; axe finds no WCAG 2.2 AA violations on the card or in the editor;
after the sync a second browser profile restored from the phrase shows the same three.
`astryx doctor` passes on source and build.

Not done: no person has looked at the card or the editor. Firefox, Safari and phones
were not run. The Keep stores the `role:marshal` events but nothing yet checks who may
read them: there are no Circles or Marshals (TASK-015). Only the masked persona has
availability. Of the two evidence runs that reached the restore screen, one counted
its refusal message twice, which fails the run's "exactly one" check; the next run
counted one with that screen unchanged, so the check is flaky and was not investigated.

## PROG-040 (2026-12-07) TASK-037: the named persona's coat of arms

Tasks: TASK-037, TASK-014. Agent: Fable 5.2.

Done: the Coat of arms screen has a "Visor down / Visor up" choice. Visor up asks for a
real name, a craft and an area and writes the named persona's first profile; after that
each persona has its own coat of arms, editor and availability. The account service
takes the persona for every change, and a sync is one exchange per persona, each with
its own hello and scope. The store's outbox used to send every waiting event in
whichever session was syncing, which would have carried one persona's events in the
other's session; it now sends only the events of the scopes being synced. The profile
screen was split in two files. Encoding rules are in SPEC-007, sync rules in SPEC-005.

Verified: `pnpm run check` passes (53 files, 189 tests): the named profile's fields
(`name`, not `alias`); four events from two personas, each valid, in its own scope with
its own clock, entity and chain, and neither set containing the other's key; a change
to one profile leaves the other as it was; two hellos, neither naming both keys; the
store sends nothing for a scope it was not asked to sync and leaves it waiting.
Evidence run on the production build in Chromium, network off: the visor raised as an
invented person, and after a reload the named coat of arms shows the name once, the
masked one never shows it, the named one never shows the alias, and "available now",
on for the masked persona, is off for the named. No WCAG 2.2 AA violations on the form
or the view. After the sync a second browser profile restored from the phrase shows
both coats of arms. `astryx doctor` passes on source and build.

Not done: TEST-006 as written needs a second member in a shared Circle and was not
run; what the Keep received per session was checked in unit tests, not observed at the
Keep. The Keep can still tie the personas by address and timing (stage D0). No person
has looked at the screens. Firefox, Safari and phones were not run. The property that
holds the display name is still called `alias` in the web app's types for both
personas. How others learn that a persona is the named one is undecided.

## PROG-041 (2026-12-07) TASK-038: the craft list as events

Tasks: TASK-038, TASK-014. Agent: Fable 5.2.

Done: the protocol has a `skill.set` event and a reducer for the Order's skill list:
entries count only from an author allowed to manage the Order, and merge per field under
the skill's key. The vectors were regenerated with a Seneschal grant and two skill
events. The web app reads the list from the store's `order` scope, laid over a copy
bundled with the build, and reloads it after each sync; the masked persona's session
reads that scope. A regulated craft shows as "unconfirmed" on the coat of arms; Nursing
was added to the bundled copy as one. The local test Keep can start with seed events.
The evidence run's refusal check now reads the field's invalid state instead of counting
the message text (the flaky count of PROG-039, which failed one more run here).

Verified: `pnpm run check` passes (57 files, 205 tests): Seneschal entries merge and a
later write wins; an entry by a Marshal, one citing no grant, one made before its
author's grant and one with a malformed key change nothing; reversed arrival gives the
same state, and TEST-003's any-order property now requires skill entries to be reached;
the published vectors match; the list model (bundled copy, overrides, retired, a craft
under an unnamed group). Evidence run on the production build in Chromium against a
Keep seeded with a Seneschal's regulated craft "Wound care": offline and never synced
the editor does not offer it and registration works from the bundled list; after the
sync it can be picked and shows as "Wound care: Capable, unconfirmed". No WCAG 2.2 AA
violations on the scanned screens. `astryx doctor` passes on source and build.

Not done: nobody can edit the list in the app (the seed is made by a script with the
published test keys); suggesting a craft; a Steward's confirmation; leaving unconfirmed
crafts out of matching. The Keep serves the `order` scope to any session and does not
yet check visibility. Why the refusal text was sometimes on the page twice was assumed
(a screen reader announcement), not confirmed. No person has looked at the screens;
Firefox, Safari and phones were not run. A device in a Circle with a different Order
key would trust no entry: the founding key is still the build's constant (Q-018).

## PROG-042 (2026-12-07) TASK-032: proposals for the recovery bundle and a second device

Tasks: TASK-032. Agent: Fable 5.2.

Done: no feature code. Wrote ADR-018 (the recovery bundle) and ADR-019 (a second device
by two codes), both proposed, with the facts behind them (FACT-040 to FACT-042) and
Q-020 (a QR library is a new dependency).

Verified: what the installed `@noble/hashes` offers and what its audit covers, read
from its README; the OWASP settings and the QR facts, quoted by a fetch agent; one
scrypt timing in Node.js (275 ms at the proposed setting on a laptop).

Not done: the owner has not accepted either ADR. No browser or phone timing of scrypt.
The QR library was not installed or tried.

## PROG-043 (2026-12-07) TASK-032: the recovery bundle, ADR-018 accepted and built

Tasks: TASK-032. Agent: Opus 5.5.

Done: the owner accepted ADR-018 (FACT-043). The protocol derives the locator, sealing
key and bundle key from passphrase and recovery name, seals the root secret with
WebCrypto AES-256-GCM and signs writes and deletes; vectors published. The Keep files
bundles by locator in SQLite and PostgreSQL, takes only changes signed by the filed key
and newer than it, and limits lookups per address (behind Caddy, the forwarded one,
KEEP_TRUST_PROXY in the Compose stack). The web app derives in a worker with progress,
stores a bundle from the coat of arms screen, and restores from one on a clean device;
the restore screen says that without phrase or bundle there is no way back.

Verified: `pnpm run check` (63 files, 231 tests), including the vectors checked against
Node.js's own scrypt, HKDF, AES-GCM and Ed25519; `pnpm --filter @gallants/keep run
test:postgres` (BUNDLE scenario passed on PostgreSQL; the first try failed before any
scenario, the database not yet accepting connections); `pnpm --filter @gallants/web run
evidence` exit 0: a too-short passphrase refused, the bundle stored, then in a second
browser profile a wrong passphrase found nothing and the right one brought back the
masked and the named coat of arms after sync, no axe violations; Astryx doctor on source
and build. TEST-005 bundle path passes in Chromium.

Not done: changing the passphrase leaves the old bundle on the Keep (the web app does
not remember it). No phone or browser timing of the derivation (FACT-041 is Node.js on a
laptop). Firefox and Safari not run. No human has looked at the new card and restore
form. The first full check failed in the browser project while Vite optimized the newly
imported scrypt module; a rerun passed. A second device waits on ADR-019 and Q-020.

## PROG-044 (2026-12-07) TASK-032: a new passphrase deletes the old bundle

Tasks: TASK-032. Agent: Opus 5.5.

Done: ADR-018, decision 6. The web app keeps the current bundle's locator and bundle
key in a second sealed vault record; storing under another locator retires the old one
and deletes it on the Keep, and a delete that could not reach the Keep stays retired
and is sent with the next store, which the card then says. A bundle restore adopts the
bundle it came from. Recorded in SPEC-004 under REQ-032.

Verified: `pnpm run check` (63 files, 236 tests), with service tests against a local
Keep for the change, a cut delete retried on the next store, and an adopted bundle
retired; the sealed record in Chromium and WebKit. `pnpm --filter @gallants/web run
evidence` exit 0: the first device stores a bundle, then stores again under a new
passphrase; in a second browser profile the old passphrase finds nothing and the new
one restores both coats of arms after sync; no axe violations. Astryx doctor clean.

Not done: a device restored from the phrase cannot delete a bundle stored elsewhere.
Retired deletes are retried only on the next store, not on sync. Phone timing, Firefox
and Safari still not run; no human has looked at the screens.
