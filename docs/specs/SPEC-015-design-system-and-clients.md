---
id: SPEC-015
type: spec
status: proposed
owner: architect
date: 2026-12-05
summary: Astryx as the design system, the Gallants theme, the PWA and Capacitor mobile clients, accessibility, languages and performance.
tags: [area/design, area/web, area/mobile, phase/r0, phase/r1]
related: [ADR-001, ADR-005, SPEC-002, DOC-007, DOC-010]
---

# SPEC-015: Design system and clients

The owner decided the design system is Astryx (ADR-001) and asked for an architecture that
supports native mobile apps as well as web.

## What was verified about Astryx

MIT licensed (FACT-001); React 19 or later with StyleX, usable with pre-built CSS
(FACT-002); in beta (FACT-003); no stated React Native support (FACT-004). Because Astryx
renders to the browser DOM, the mobile apps reuse the web interface inside a native shell
(ADR-005) instead of a separate React Native interface.

## Layers

| Layer | Content |
|---|---|
| Astryx core | Components and tokens, unmodified |
| Gallants theme | A theme package on Astryx tokens: heraldic palette, typography, shape, light and dark, high contrast |
| Composite components (`packages/ui`) | Profile card, crest, visor switch, Call card, candidate row, sync status bar, map panel |
| Screens (`apps/web`) | Built only from the two layers above |

## Requirements

### REQ-135: One interface codebase for web and mobile
`apps/web` is the only interface code. `apps/mobile` contains the native shell, plugins
and store configuration, and no screens. Phase r0. Must. Verified by TEST-023.

### REQ-136: The web app is an installable, offline-capable PWA
It installs to the home screen, starts with no connection, and updates itself safely
without losing the outbox. Phase r1. Must. Verified by TEST-023.

### REQ-137: The mobile shell supplies what browsers cannot
Secure key storage, native SQLite, background sync, push notifications, camera and code
scanning, calendar and share integration. Each has a web fallback or a stated absence.
Phase r1. Must. Verified by TEST-023.

### REQ-138: Accessibility
All flows meet WCAG 2.2 level AA: keyboard and screen-reader operable, sufficient
contrast in every theme, text scaling to 200 percent, no information by color alone.
Astryx's own accessibility is checked, not assumed. Phase r1. Must. Verified by TEST-022.

### REQ-139: Astryx only, upgraded deliberately
No second component library. Components are customized through tokens and themes;
ejecting a component (FACT-007) needs an ADR. Astryx versions are pinned exactly and
upgraded in a dedicated task with visual regression checks, because it is in beta
(FACT-003). Phase r0. Must. Verified by review in TASK-006.

### REQ-140: Astryx tooling must not overwrite agent instructions
The Astryx CLI `init` writes into `AGENTS.md` and `CLAUDE.md` (FACT-005). Run it only in a
scratch directory or with its output redirected; put its guide in
`docs/design/astryx-guide.md` and link it from the UI package. `AGENTS.md` stays the
single instruction file. Phase r0. Must. Verified by `gmem.py validate` in TASK-006.

### REQ-141: Languages
All interface text, including the knightly terms, lives in translation files. The beta
ships English and Polish by default (Q-005), supports right-to-left layouts structurally,
and formats dates, numbers and distances by locale. Phase r1. Must. Verified by TEST-022.

### REQ-142: Performance on modest devices
On a mid-range Android phone on a 3G-class connection: first load under 5 seconds, later
starts under 2 seconds offline, interactions under 100 ms from the local store. The
initial download is under 500 KB compressed, excluding the SQLite module, which loads
once and is cached. These targets are set by the architect and reviewed after EXP-001.
Phase r1. Should. Verified by TEST-023.

## Offline

The app shell, theme, translations and SQLite module are cached at install.
