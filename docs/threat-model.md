---
id: DOC-017
type: reference
status: accepted
owner: architect
date: 2026-12-12
updated: 2026-12-13
summary: Threat model and data protection impact assessment for the r1 beta: what is protected, from whom, what is built today, and the risks that must close before a real user is invited.
tags: [area/security, area/privacy, area/hosting, phase/r1]
related: [TASK-024, REQ-044, SPEC-004, SPEC-006, SPEC-008, TASK-023, Q-039]
---

# Threat model and data protection impact assessment

Written for TASK-024 (REQ-044). The owner accepted it as written on 2026-12-13
(FACT-070). It
describes the code as it stood on 2026-12-12 (PROG-098); a control is called built only
where the code was read. It does not replace legal advice: the legal points are Q-039.

## 1. What the system holds

| Data | Whose | Where it lives | Who can read it today |
|---|---|---|---|
| Root secret (all of a member's keys) | Member | The device vault; sealed in a recovery bundle on the Keep (ADR-018) | The device; whoever knows the bundle's name and passphrase |
| Report: what is needed, address, point, contact | Person in need, sometimes written by a third party | Keep database; devices of the Chapter's Wardens; the reporter's device | Wardens of the Chapter, the holder of the status link, the Keep's host |
| Call, Summons, Deeds | Person in need, Gallants | Keep database; devices by visibility | Marshals, the summoned Gallant, the host |
| Profile: alias or name, Crafts, coarse cell, availability | Member | Keep database; devices of Circle members | Circle members, the host |
| Link between a member's two personas | Member | Only the member's device | Nobody else by design (REQ-034); the host can guess from timing and address |
| Push registration: device id, persona key, endpoint | Member | Keep database | The host; the push service sees the endpoint and wake times |
| Chronicle posts and images | Member | Keep database (images as text rows) | Readers by visibility, the host |
| Audit log: event headers, first delivery of restricted events | Members | Keep database | Stewards of the Circle, the host |

The people most exposed are not members: a person in need never agreed to an account and
may be described by someone else. A Report can hold health, age, poverty or violence in
free text. That is the reason REQ-040 and REQ-080 exist and the reason this document
ranks intake data above everything else.

## 2. Trust boundaries

1. The device. Trusted by its user. The web app's origin is one boundary: every script
   that runs there can use the vault.
2. The connection. TLS ends at the Keep's proxy (Caddy); the Keep speaks plain HTTP
   inside the Compose network.
3. The Keep. It checks signatures and authority and serves by visibility, but in r1 it
   reads every payload. Its host, the hosting provider and anyone with the database are
   inside this boundary until REQ-043 (r2).
4. Outside services: the push services of browser vendors, later Apple and Google.
   They receive a wake with a type and a nonce, nothing else (ADR-029).
5. Other members. Each holds a copy of what their roles let them pull, for good.

## 3. Adversaries and what holds today

Each line names the defense, then says whether it is built. "Built" means code read on
2026-12-12; "specified" means a requirement or ADR with no code.

### A. Hostile member (wants to find vulnerable people or unmask Gallants)

- Built: the Keep serves each event by visibility and checks every pull again
  (ADR-020); Report payloads go only to Wardens and participants (ADR-021); profile
  location is a coarse cell (ADR-013); sanctions are enforced by the Keep (ADR-028); the
  audit log records who was first served each restricted event.
- Built, with a limit: a Warden reads every Report of the Chapter. That is the role.
  The defense is who is made Warden, and the audit trail afterwards.
- Gap: a removed member's device keeps what it already pulled and is not told (Q-030).
  No technical measure can take data back from a device; removal only stops new data.
- Gap: the audit log's delivery rows are ordinary rows. A member cannot alter them, the
  host can (see C).
- Gap: the Keep takes any bytes as an image up to 512 KiB and strips no metadata; only
  the honest client re-encodes. A modified client can post a photograph with its
  position inside (RISK-07).

### B. False reporter and form abuser

- Built: a proof-of-work stamp, limits per address and per contact, a Charter switch
  that closes the form (ADR-021); Wardens qualify before anything is dispatched
  (ADR-022).
- Accepted in ADR-021: the status link is the report key. Whoever holds the link reads
  the Report, and it stays in browser history.
- Gap: the limits count only accepted Reports, so refused attempts cost the sender only
  the stamp. Covered by RISK-05.

### C. Keep operator, hosting provider, or thief of the database

- Built: backups are encrypted to a key that is not on the Keep (`age`); recovery
  bundles are ciphertext under scrypt (ADR-018); the persona link is never sent.
- Specified, not built: REQ-042 asks that `role` and `participants` payloads be
  encrypted with a key held outside the database. Today they are plain JSON in
  PostgreSQL on an unencrypted volume (RISK-01).
- Specified for r2: end-to-end encryption (REQ-043). Until then the host reads Reports.
  The beta must say so to its users in plain words.
- Gap: push registrations tie a persona key to a push endpoint in plain rows.
- Gap: the audit log is not tamper-evident against the host.

### D. Outside attacker on the network or the web

- Built: challenge and signature sign-in with one-use challenges and one-hour tokens;
  signatures verified on the Keep and again on the device; no cookies, so cross-site
  requests gain nothing a stranger's own key would not.
- Gap: the Order's founding key in the web build is a published development constant
  (Q-018). Whoever has it can grant any role in any Order built that way (RISK-02).
- Gap: no Content-Security-Policy, no security headers, and it is not yet decided where
  the web app is served from. One injected script can open the vault (Q-016) and sign
  as the member (RISK-03).
- Gap: the service worker takes over silently on update (REQ-136 is unbuilt). Whoever
  can publish the bundle once owns every installed app at its next start (RISK-03).
- Gap: no limit on `hello`, `pull`, `push`, `media` or open WebSocket connections; the
  table of sign-in challenges is unbounded (RISK-05).
- Gap: a signed-in persona can register any `https` address as a push endpoint and the
  Keep will call it (RISK-06).
- Gap: failed requests are logged with their full address, query included: bundle
  locators, cells and image names reach the log. REQ-017 forbids that (RISK-06).
- Built, with a limit: bundle lookups are limited per address, which holds only while
  the proxy setting is right; a bundle's strength is its passphrase.

### E. Authority or provider ordering a shutdown

- Built: user-held keys; devices hold their events and can refill a restored Keep
  (TASK-010); the Keep moves between hosts with one stack.
- Built: a backup every day, copied to an S3-compatible bucket at another company
  and removed after 30 days in both places; a Keep is restored from the bucket alone
  (TASK-076, DOC-018). Not done: the owner has named no real bucket, and until one is
  set a seized or deleted host still takes its backups with it (RISK-04).
- Specified for later stages: several addresses, several Keeps (SPEC-006, D1 to D3).

### F. Thief or borrower of a device

- Built on the web: the root secret is sealed under a non-extractable key, which
  defeats a copy of the storage files but not a person using the unlocked browser.
- Not built: the mobile shell uses the same browser vault; Keychain and Keystore are
  TASK-031. Debug builds log plugin arguments, secrets included (PROG-008).
- Not built: revoking one device. A member who loses a device has no way to shut it
  out short of a new account. ADR-019 (second device) is proposed and has a flaw
  (Q-021).

## 4. Risks

Likelihood and harm are the architect's judgement for a beta of one pilot Chapter
(REQ-006). "High" means it must close, or be accepted by the owner in writing, before a
real user is invited.

| Risk | What can happen | Rating | Owner | Mitigation |
|---|---|---|---|---|
| RISK-01 | The database or its volume is read: every Report, address and contact in plain text | High | architect | TASK-073 |
| RISK-02 | The Order key is the published constant: anyone grants themselves Warden and reads intake | High | architect | TASK-074 |
| RISK-03 | Script on the web origin, or one bad release, opens vaults and signs as members | High | architect | TASK-075 |
| RISK-04 | Host lost or seized with its backups; erased data survives in old backups; a member cannot delete an account | High | prez | TASK-076, TASK-077 |
| RISK-05 | The Keep is made unavailable by cheap requests while people wait for help | High | architect | TASK-078 |
| RISK-06 | Logs hold locators and cells; the Keep is used to call inside addresses | High | architect | TASK-079 |
| RISK-07 | An image carries a position or is not an image at all | Medium | architect | TASK-080 |
| RISK-08 | A phone's root secret sits in the web view's storage | High on mobile | architect | TASK-031 |
| RISK-09 | A removed or suspended member keeps data already pulled | Medium, accepted as inherent | prez | Q-030; say it in the Charter |
| RISK-10 | A lost device cannot be shut out | Medium | architect | Q-021, ADR-019 |
| RISK-11 | The host rewrites the audit log | Medium | architect | With REQ-043 in r2 |
| RISK-12 | The host or push service links a persona to a device and to waking times | Low | architect | Stated to users; ADR-029 |
| RISK-13 | A status link leaks from history or a shared screen | Medium, accepted in ADR-021 | prez | Wording on the status page |

RISK-08 blocks only the mobile release; the web beta can open without it.

## 5. Impact assessment

This section follows the shape of an assessment under Article 35 of the GDPR. Whether
one is legally required, and who the controller is, are for a lawyer (Q-039). The
project treats it as required, because the processing concerns vulnerable people.

**The processing.** Members register without personal data (REQ-031). People in need,
or others for them, describe a need, a place and a way to reach them. Wardens read and
qualify; Marshals dispatch; a Gallant receives the contact only by consent for that
Call (REQ-037). Everything is stored on one Keep in the EU (ADR-008) and on members'
devices.

**Necessity.** Help cannot be sent without a place and a way to reach the person. The
form asks for nothing else, and what it asks is listed in SPEC-008. Profiles need no
name; the masked persona exists so that helping does not require being known.

**Proportion.** Location is a cell for members and an address only inside a Report.
Closed Calls are to be redacted after 90 days (REQ-041); that timer is not built yet
and belongs to TASK-077.

**Risks to people.**

| Harm | To whom | From | Treated by |
|---|---|---|---|
| A vulnerable person's address and situation become known | Person in need | RISK-01, RISK-02, RISK-03, a hostile Warden | TASK-073 to TASK-075, choice of Wardens, audit |
| A person is described without knowing it | Third party in a Report | The form itself | Warden qualification; erasure on request (REQ-041) |
| A masked member is identified | Member | Persona linking by the host, image metadata | REQ-034, TASK-080 |
| Data outlives the wish to delete it | Anyone | Backups, other devices | TASK-076, TASK-077; devices stated honestly |
| Help does not arrive | Person in need | RISK-05, a lost host | TASK-078, TASK-076, REQ-079 (emergencies are referred) |

**What cannot be promised.** A copy on another member's device cannot be recalled.
Until r2 the Keep's host can read Reports. The beta's notice to users must say both.

**Rights.** Access and portability: a member's device already holds their events.
Erasure: built for Reports and posts on the Keep and on devices at next sync
(TASK-059); not built for accounts or backups. Rectification: events are superseded by
new events. A person with no account exercises rights through the status link or a
Warden.

## 6. Before the beta opens

1. TASK-073 to TASK-079 done, or each remaining one accepted by the owner in a fact.
2. Q-039 answered: done for the pilot (FACT-070); its legal points still need a lawyer.
3. The notice to users written from section 5 and shown before the form and at
   registration.
4. This document reviewed again against the code, with TASK-023's log audit and load
   check attached.

## Offline

Nothing here changes offline behavior. A device offline keeps what it has; erasure and
removal reach it at its next sync, which is the limit stated in RISK-09.
