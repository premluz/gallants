---
id: SPEC-001
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: What Gallants is, who uses it, the module map, release phases r0 to r3 and what is out of scope.
tags: [area/product, phase/r0, phase/r1, phase/r2, phase/r3]
related: [DOC-006, DOC-007, SPEC-002, PLAN-001]
---

# SPEC-001: Product overview and scope

## Purpose

Gallants is a social network for helping. People register with their skills, join local
groups, and are matched to neighbors who need help. It borrows the convention of knights
(DOC-007): members are Gallants, groups are Circles, a request is a Call for Aid.

## Who uses it

| Person | Wants to | Main surfaces |
|---|---|---|
| Someone reporting a need (member or not) | Tell the network that a person needs help | Report form (SPEC-008) |
| Gallant | Offer skills, answer Summons, join Quests, follow news | Profile, Chronicle, Quests, Circles |
| Warden | Check and qualify incoming Reports, handle flags | Intake console (SPEC-008, SPEC-014) |
| Marshal | Find the right Gallants for a Call and summon them | Dispatch console (SPEC-009) |
| Herald | Publish news for a Circle | Chronicle (SPEC-010) |
| Steward | Run a Circle: members, roles, Musters | Admin console (SPEC-014) |
| Seneschal | Run a Keep and Order-wide settings | Admin console (SPEC-014), SPEC-006 |

## Module map

| Module | Spec | First phase |
|---|---|---|
| Architecture | SPEC-002 | r0 |
| Data and event model | SPEC-003 | r0 |
| Identity, anonymity, privacy | SPEC-004 | r1 |
| Sync and offline | SPEC-005 | r1 |
| Hosting and decentralization | SPEC-006 | r1 |
| Profiles and skills | SPEC-007 | r1 |
| Intake: Reports and Calls | SPEC-008 | r1 |
| Dispatch and matching | SPEC-009 | r1 |
| The Chronicle (wall) | SPEC-010 | r1 |
| Quests and Musters (projects grid) | SPEC-011 | r1 |
| Circles | SPEC-012 | r1 |
| Roles and permissions | SPEC-013 | r1 |
| Admin and moderation tools | SPEC-014 | r1 |
| Design system and clients | SPEC-015 | r0 |
| Notifications and communication | SPEC-016 | r1 |
| Verification | SPEC-017 | r0 |

## Release phases

| Phase | Name | Outcome | Decentralization stage (SPEC-006) |
|---|---|---|---|
| r0 | Foundations | Repository, tooling, six experiments that test the proposed architecture. No users. | none |
| r1 | Beta | All modules usable online by one pilot Chapter on one Keep. Devices keep working offline and sync later. | D0 |
| r2 | Offline and federation | A Chapter can run on a local Keep with no internet. Several Keeps federate. Sensitive data encrypted end to end. | D1, D2 |
| r3 | Decentralized | No privileged Keep. Device-to-device exchange. Algorithmic dispatch suggestions graduate where approved. | D3 |

## Requirements

### REQ-001: One product for web and mobile
The same features are available in a browser and in native iOS and Android apps, from one
codebase (PRIN-008). Phase r1. Must. Verified by TEST-023.

### REQ-002: Every module states its offline behavior
Each module spec has an "Offline" section saying what works without a connection in each
phase (PRIN-002). Phase r0. Must. Verified by review at TASK-012.

### REQ-003: Decentralization readiness from the first release
The beta may run on one Keep, but nothing in its data model, identity or client may assume
there is only one, so later stages need no data migration that breaks identities or
history (PRIN-003). Phase r1. Must. Verified by TEST-010 and TEST-011.

### REQ-004: Knightly vocabulary in the interface, plain names in code
Interface text uses the terms in DOC-007 through the translation files; identifiers use
the code names. Phase r1. Must. Verified by TEST-022.

### REQ-005: Not an emergency service
Every surface where help is requested states that Gallants does not replace emergency
services and shows the local emergency number (PRIN-011). Phase r1. Must. Verified by
TEST-013.

### REQ-006: Beta scale targets
The beta is sized for one pilot Chapter: up to 2,000 members, 200 open Calls and 20
concurrent Marshals on one Keep, on a mid-range phone and a 3G-class connection. These are
planning figures set by the architect, to be confirmed with Q-009. Phase r1. Should.
Verified by a load check in TASK-023.

## Out of scope for the beta

- Payments, donations and fundraising.
- Direct messaging and group chat (Q-001).
- Algorithmic dispatch without a human decision (PRIN-006).
- Identity document checks (Q-004).
- Public, unauthenticated browsing of anything except the Report form and a landing page.
