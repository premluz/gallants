---
id: ADR-029
type: adr
status: accepted
owner: architect
date: 2026-12-12
summary: Notifications derived on the device by one shared table; push as a content-free wake-up from the Keep; preferences and quiet hours on the device; email and SMS out of r1.
tags: [area/notifications, area/privacy, area/offline, area/mobile, area/sync, phase/r1]
related: [ADR-003, ADR-005, ADR-011, ADR-021, ADR-022, ADR-023, ADR-025, ADR-026, ADR-028, SPEC-004, SPEC-005, SPEC-006, SPEC-010, SPEC-011, SPEC-016, REQ-034, REQ-043, REQ-064, REQ-098, REQ-109, REQ-143, REQ-144, REQ-145, REQ-146, TASK-007, TASK-022, TEST-024, FACT-062, FACT-063]
---

# ADR-029: Notifications

## Status

Proposed on 2026-12-12 by Opus 5.5 at the owner's instruction (FACT-062), in place of
the architect of FACT-008, and accepted by the owner the same day, with the five points
below as proposed (FACT-063).

## Context

SPEC-016 lists the notification types and asks for four things:
- notifications derived on the device from synced events (REQ-143);
- delivery by the live connection, then push as a wake-up, then optional email or SMS
  (REQ-144);
- push messages with only a type and an opaque id (REQ-145);
- per type and per Circle preferences with quiet hours (REQ-146).

REQ-064 asks that nothing is lost without push gateways. REQ-098 (urgent news) and
REQ-109 (Muster reminders) are verified by the same test, TEST-024.

What exists:
- The live connection: the Keep's `subscribe` WebSocket announces new cursors and the
  device pulls (SPEC-005).
- Every event a notification needs is already in the protocol: Summons, Reports, Calls,
  pinned news, Quests and Musters, roles and sanctions.
- The mobile shell's background tick runs on Android by OS schedule (PROG-009).

What does not exist:
- No push of any kind. TASK-007's push wake-up needs Apple signing and a Firebase
  project from the owner.
- No notification list or preferences on the device.

Three constraints shape the answer:
- Reducers have no clock (ADR-011), yet a Summons expires, a Call can wait too long,
  and a Muster reminder fires at a time.
- A push gateway (Apple, Google, a browser vendor) must learn nothing but timing.
- The home Keep can already link a member's personas in the beta (SPEC-004, stage D0;
  REQ-043 removes that in r2). A push token is one per app install, so a device
  registering push for both personas tells the Keep the same again, durably.

## Decision

### What a notification is

1. **A notification is a device read model, never an event.** A pure function maps the
   device's synced state to notifications for this device's personas. It is keyed by
   type and entity, so a notification is raised once, whatever channel woke the
   device. Read marks stay on the device and are not synced. A second device repeats
   them; Q-021 already holds that device back.
2. **One table maps events to notification types and audiences.** It lives in
   `packages/protocol`, because the device and the Keep both read it: the device to
   raise, the Keep to decide whom to wake.

   | Type | Raised by | To | Urgency |
   |---|---|---|---|
   | `summons` | `summons.sent` | the summoned | high |
   | `summons_expiring` | clock: `reply_by` minus a lead | the summoned, unanswered | high |
   | `summons_confirmed` | `summons.confirmed` | the summoned | high |
   | `summons_released` | `summons.withdrawn` | the summoned | normal |
   | `report_info` | `report.info_requested` | the Report's creator or subject | normal |
   | `report_status` | `review_started`, `qualified`, `merged`, `referred`, `rejected`, `transferred` | the Report's creator | normal |
   | `report_new` | `report.submitted` | Wardens of the scope | high |
   | `call_waiting` | clock: `call.opened` with no accepted Summons after a wait | Marshals of the scope | high |
   | `news_urgent` | `post.pinned` with `urgent` | the Circle's members | high |
   | `muster_reminder` | clock: `starts` minus each lead | attendees holding a place or going | normal |
   | `quest_update` | `quest.update`, `quest.edited`, `muster.edited`, `muster.cancelled` | those joined or answering | normal |
   | `membership` | `membership.admitted`, `membership.removed` | the member | normal |
   | `role` | `role.granted`, `role.revoked` (an Accolade is a `gallant` grant) | the grantee | normal |
   | `sanction` | `sanction.imposed`, `sanction.reviewed` | the sanctioned | normal |

   The leads and the wait are constants beside ADR-023's timings: a Summons warns
   15 minutes before `reply_by`; a Call waits 30 minutes; a Muster reminds 24 hours
   and 1 hour before it starts. Visitors' Reports keep their status page (ADR-021);
   a visitor has no device to notify.
3. **What raises and what does not.**
   - A persona is never notified of its own events.
   - Only events the persona may read count. Sync already ensures it.
   - On the first pull of a scope, events already there raise nothing. The exceptions
     still call for action: an unanswered, unexpired Summons, and an open info request.
     Joining a busy Circle must not ring a hundred times.
   - A clocked type is computed from the state and the device's clock, each time the
     list is read and on each wake.

### Channels

4. **The live connection first, push second, sync on open always.** While the app is
   open, the `subscribe` socket brings events and the list updates. Push only wakes a
   closed app. Every notification can be derived again on open, so a lost push loses
   nothing (REQ-064).
5. **The Keep wakes the devices that registered.**
   - A device registers once per persona with `PUT /push`. The body carries:
     - a random device id;
     - the platform (`web`, `fcm` or `apns`);
     - the endpoint or token, and for web push its keys;
     - the notification types it wants to be woken for.
   - `DELETE /push` removes the device's registration for that persona.
   - When the Keep accepts an event, it looks up the type and audience in the table of
     decision 2. It wakes each registered persona that may read the event under the
     serving rules, has not authored it, and listed the type.
   - A clock on the Keep wakes the audiences of the clocked types. It checks every
     minute against what it holds.
6. **A push carries nothing personal** (REQ-145). The payload is `{"t": <type>, "n":
   <random 128-bit nonce>}`. The nonce exists only to make each message distinct; the
   Keep keeps no record of it. Wakes to one device are coalesced to one per 30 seconds,
   collapsed by type. A gateway learns that a device was woken and when.
7. **Where the platform makes the wake visible, it says only the type.** Browsers show a
   notification for every web push. The service worker cannot open the device's store,
   which needs a dedicated worker. So it shows a fixed text per type with no names,
   such as "A Summons is waiting for you", and opening it syncs and shows the detail.
   In the shells the push wakes the app. It syncs, then shows notifications from the
   store, as decision 1 derives them.
8. **Senders.**
   - Web push signs with a VAPID key pair the host generates. It needs no account
     anywhere.
   - FCM and APNs need the owner's Firebase project and Apple signing (TASK-007).
   - Each sender is configured by the host's secrets. With none configured that channel
     is off and everything else works.
   - `/keep/status` reports which senders are configured.

### Preferences

9. **Preferences stay on the device.**
   - Per type, per Circle: on, off or quiet.
   - Quiet hours are a daily window in local time.
   - During quiet hours, or for a type set to quiet, a notification arrives without
     sound, vibration or a lock-screen alert, wherever the platform allows it.
   - A Summons breaks quiet hours only if the member allowed it (REQ-146).
   - A type set off in every Circle is left out of the device's `PUT /push`. The Keep
     learns which types may wake a device, never a schedule or a Circle.
   - The service worker reads the preferences from the page's IndexedDB to choose quiet
     or not.
10. **Personas and the push token.** A device registers push for the personas that use
    it. The Keep then holds one token for both. That repeats what it can already link
    in D0 (SPEC-004) and is to be removed with the rest in r2 (REQ-043). The interface
    says so beside the switch that turns push on. A member who wants no stored link can
    leave push off and still gets every notification on open and over the live
    connection.

### Offline

11. Notifications for events made on the device, and clocked ones whose state the
    device holds, appear at once. The rest appear on the next sync or wake.
    Preferences change offline. A push registration waits for the next connection
    (PRIN-002).

### Not in r1

12. **Email and SMS (REQ-144's third channel).** They need contact data on the Keep and
    an outside provider. They go with r2's Keep work, and SPEC-016 says so if this is
    accepted.
13. **Native scheduled local notifications.** Reminders then rely on the Keep's clocked
    wakes and on opening the app. A local scheduling plugin waits until the shells'
    push works on real devices.
14. **Direct and local messaging (REQ-148)** stays r3.

## Options considered

- **The Keep composes notifications with their text.** One place would decide, but the
  Keep would write content into push messages, against REQ-145. It also breaks
  REQ-143's single derivation. Rejected.
- **Push carrying the event id.** It saves the app a lookup, but a gateway could then
  correlate pushes with events. Rejected for the nonce.
- **One push token per persona.** It is impossible: a native token belongs to the app
  install, and a browser has one subscription per service worker. Rejected. Decision 10
  states the cost instead.
- **Preferences on the Keep.** The Keep could filter before waking, but it would learn
  each member's schedule and Circles of interest. Rejected; only the set of types goes.
- **Wake on any new event in a watched scope.** It would need no audience table, but it
  rings for Summons meant for others, and the scope list links personas just the same.
  Rejected.

## Consequences

- Protocol: the notification table, its constants, and a pure function from state,
  clock and baseline to notifications. Vectors are unchanged, since no event changes.
- Keep: the `push_devices` table (SQLite and PostgreSQL); `PUT` and `DELETE /push`; a
  sender per platform; the minute clock; coalescing; senders in `/keep/status`.
- Device: a notifications screen and badge; preferences; the read marks and the
  first-pull baseline in the store; the web push handler in the service worker. The
  service worker may have to move from a generated one to one with our own push
  handler.
- New dependencies, each to be checked and approved in its task: a web push library
  for the Keep (VAPID and RFC 8291 encryption; no hand-rolled cryptography), and the
  Capacitor push plugin for the shells.
- TEST-024 on both mobile shells waits for TASK-007's push wake-up and the owner's
  accounts. On the web it needs nothing from the owner.

## Points for the owner

1. Push is a content-free wake-up. Browsers show a fixed text per type (decision 7).
2. The Keep holds one push token for both personas of a device, repeating what D0 can
   already link. Push off avoids it (decision 10).
3. Preferences stay on the device. Only the set of wake types goes to the Keep
   (decision 9).
4. The leads and waits as constants: 15 minutes before a Summons' `reply_by`, a Call
   waiting 30 minutes, Muster reminders 24 hours and 1 hour before (decision 2).
5. Email and SMS wait for r2, and native scheduled reminders for working shell push
   (decisions 12 and 13).

## Validation

TEST-024, with an injected clock on the device and the Keep:
- Each type of decision 2 is raised from synced events, once.
- With push off, every notification appears on open and over the live connection.
- Every push the Keep sends is captured by a test sender. Its body is a type and a
  nonce only.
- Preferences and quiet hours hold, including a Summons allowed to break them.
- Muster reminders, Summons expiry and a waiting Call fire from the Keep's clock and on
  the device.
- On the web in the evidence run; on both shells once TASK-007's push works.
