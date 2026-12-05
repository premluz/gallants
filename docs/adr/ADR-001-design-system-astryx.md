---
id: ADR-001
type: adr
status: accepted
owner: prez
date: 2026-12-05
summary: The design system is Astryx (React 19 and StyleX). Decided by the owner.
tags: [area/design, area/web, phase/r0]
related: [SPEC-015, FACT-001, FACT-002, FACT-003, FACT-004, ADR-005]
---

# ADR-001: The design system is Astryx

## Status

Accepted by the owner on 2026-12-05 (FACT-008), choosing Astryx over shadcn.

## Context

The product needs one design system for web and mobile that agents can build with
consistently.

## Decision

Use Astryx, Meta's open-source design system, as the only component library and token
source.

## What was verified

MIT license (FACT-001); requires React 19 or later, authored with StyleX, usable through
pre-built CSS (FACT-002); currently in beta (FACT-003); no stated React Native support
(FACT-004).

## Consequences

- The interface is React DOM. Mobile reuses it inside a native shell (ADR-005).
- Beta status means pinned versions and deliberate upgrades (REQ-139).
- Its CLI can overwrite agent instruction files; handled by REQ-140.
- If Astryx stalls or changes license, the fallback is another React DOM library behind
  `packages/ui`; screens import composites from that package to limit the blast radius.

## Validation

EXP-001 builds the app shell and the Gallants theme on Astryx.
