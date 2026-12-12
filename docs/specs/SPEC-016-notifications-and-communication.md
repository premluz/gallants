---
id: SPEC-016
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: Notifications for Summons, news and reminders, their delivery channels and fallbacks, and the limited member communication in the beta.
tags: [area/notifications, area/offline, phase/r1, phase/r3]
related: [SPEC-005, SPEC-009, SPEC-010, SPEC-011, DOC-011, ADR-029]
---

# SPEC-016: Notifications and communication

The brief left "internal communication" undecided (Q-001). The beta therefore includes
notifications and comment threads only.

## Notification types

| Type | To | Urgency |
|---|---|---|
| Summons received, expiring, confirmed, released | the summoned Gallant | high |
| Report needs information; Report status changed | the reporter | normal |
| New Report in queue; Call unassigned too long | Wardens; Marshals | high |
| Urgent Circle news | Circle members | high |
| Muster reminder; Quest update | attendees; team | normal |
| Admission, Accolade, role change, sanction | the member | normal |

## Requirements

### REQ-143: Notifications are derived locally from events
A device creates its notifications from the events it syncs, so they are consistent
whatever the delivery channel and appear after an offline period. Phase r1. Must. Verified
by TEST-024.

### REQ-144: Delivery channels with fallbacks
In order: the live connection while the app is open; platform push in the mobile shell and
web push in browsers, as a wake-up only; optional email or SMS for high-urgency types if
the member gave an address or number. Loss of any channel does not lose the notification
(REQ-064). Phase r1. Must. Verified by TEST-024.

### REQ-145: Push messages carry no personal data
A push message contains only a type and an opaque ID. Content is fetched by the app over
the authenticated sync connection. Phase r1. Must. Verified by TEST-024.

### REQ-146: Members control what reaches them
Per type and per Circle: on, off, or quiet hours. A Summons can break quiet hours only if
the member allows it. Phase r1. Must. Verified by TEST-024.

### REQ-147: Comment threads for coordination
Participants of a Call (Marshal and assigned Gallants) share a comment thread with
`participants` visibility; Quests and Musters have threads visible to their members.
Phase r1. Must. Verified by TEST-016.

### REQ-148: Direct and local messaging
End-to-end encrypted direct messages between members, and exchange between nearby devices
without internet, are deferred until Q-001 is answered. Phase r3. Could. Verified by a
test to be defined if adopted.

## Choices made in ADR-029

ADR-029 (accepted, FACT-063) decides how these requirements are built. In r1 REQ-144's
third channel, email or SMS, is not built: it needs contact data on the Keep and goes
with r2's Keep work. Reminders on the mobile shells come from the Keep's clocked wakes
and on opening; native scheduled local notifications wait until shell push works on
real devices.

## Offline

Notifications for events created on the device are immediate. Others appear on sync.
