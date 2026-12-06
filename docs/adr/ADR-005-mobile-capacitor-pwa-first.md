---
id: ADR-005
type: adr
status: accepted
owner: architect
date: 2026-12-05
summary: PWA first; native iOS and Android apps are a Capacitor shell around the same Astryx web interface.
tags: [area/mobile, area/web, area/design, phase/r0, phase/r1]
related: [SPEC-015, ADR-001, FACT-004]
---

# ADR-005: PWA first, native apps as a Capacitor shell around the same interface

## Status

Accepted by the owner on 2026-12-06 (FACT-038), before the TASK-012 gate reviewed the
experiment evidence. The status before acceptance, kept for the record:

Proposed by the architect. Awaiting the owner (Q-007) and EXP-001, EXP-002.

## Context

The owner wants native mobile apps as well as web (PRIN-008). Astryx is a React DOM
library with no stated React Native support (FACT-004). The apps need secure key storage,
a reliable local database, background sync and push.

## Options

1. React Native app plus a separate web app. Native feel; Astryx cannot be used on
   mobile, so two interfaces and two design implementations must be built and kept alike.
2. PWA only. One codebase; weaker storage guarantees, limited background work and push,
   and no store presence.
3. The web app as a PWA, and the same bundle inside a native shell (Capacitor) that adds
   native capabilities through plugins. One interface, Astryx everywhere, real store apps.
4. As option 3 with a different shell (for example Tauri mobile). Similar outcome; chosen
   shell maturity on mobile to be compared in the experiment.

## Decision

Option 3. Build the PWA first. Wrap it with Capacitor for iOS and Android. All screens
live in `apps/web` (REQ-135).

## Rationale

It is the only option that honors both owner decisions, Astryx and native apps, with one
interface. The capabilities the product needs from the platform are few and well covered
by shell plugins.

## Consequences

- Interface performance is that of a web view; REQ-142 sets targets and EXP-002 measures.
- Store review may question apps that are "only a web view"; the native capabilities in
  REQ-137 are the answer, and REQ-062 keeps a path that needs no store.
- If Astryx later ships React Native support, revisit with a new ADR.

## Validation

EXP-001 and EXP-002. Overturn if key storage, SQLite or background sync cannot be made to
work in the shell, or if scrolling a 500-item feed is visibly poor on a mid-range phone.
