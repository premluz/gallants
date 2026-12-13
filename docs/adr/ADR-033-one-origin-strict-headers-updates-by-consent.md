---
id: ADR-033
type: adr
status: accepted
owner: architect
date: 2026-12-13
summary: The stack serves the web app and the Keep from one origin with a strict Content-Security-Policy; a new version waits for consent or an idle start; Q-016 is answered by naming what holds.
tags: [area/security, area/web, area/hosting, area/offline, phase/r1]
related: [ADR-003, ADR-016, ADR-018, Q-016, REQ-136, TASK-075, TEST-004, TEST-023, DOC-017, FACT-070]
---

# ADR-033: One origin, strict headers, and updates by consent

## Status

Accepted on 2026-12-13 by the owner, "adrs accepted, go with recommendation"
(FACT-072), which also settles the open points below as proposed. Drafted the same
day by Fable 5.2 (FACT-070).

## Context

Script running on the web app's origin can ask the vault to open the root secret
(Q-016). The app's defence is therefore that only its own built script ever runs
there (RISK-03 of DOC-017). Today nothing enforces that. The Compose stack serves only
the Keep, with no headers, and it is not decided where the app is served from. The
service worker is built with `autoUpdate`: a new version takes over open pages at
once, without a word. REQ-136 asks for safe updates that never lose the outbox.

The built `index.html` has no inline script or style and loads nothing from another
origin. The app loads SQLite as WebAssembly and runs three workers, all from its own
origin. Styles are compiled by StyleX into a stylesheet.

## Decision

1. **One origin.** The stack's proxy serves the built app as static files and the
   Keep under `/keep` on the same site, as `order.ts` already assumes. No second
   host, no content network, no cross-origin requests.
2. **Content-Security-Policy**, sent as a header on every response:
   `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self';
   img-src 'self' blob: data:; font-src 'self'; connect-src 'self'; worker-src
   'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action
   'none'`. No inline script, no remote script, no `unsafe-eval`.
3. **Other headers.** `Strict-Transport-Security` for a year with subdomains;
   `X-Content-Type-Options: nosniff`; `Referrer-Policy: no-referrer`, because status
   links and bundle locators are in addresses; `Cross-Origin-Opener-Policy:
   same-origin`; a `Permissions-Policy` that grants nothing the app does not use.
4. **One table of headers.** The proxy's configuration and the evidence run's preview
   server read the same file, so what is checked is what is served.
5. **Updates wait.** The service worker is built to wait. A waiting version is applied
   when the member agrees to "An update is ready", or when the app next starts with
   no other page open. It never replaces a page in use. The outbox lives in the
   device's store, which an update does not touch; a test holds a pending event
   across an update.
6. **Q-016, answered.** What holds: no script but the build's own runs on the origin;
   a copy of the browser's storage cannot open the vault. What does not: the build's
   own script, and so a dependency in it or whoever controls the host that serves it,
   can open the vault. TEST-004's second half is restated as "cannot be exported by
   script that is not part of the build". Pinned dependencies and the age gate answer
   the first; the mobile shells' secure storage and, in r2, signed releases answer
   the second.

## Options considered

- **A separate static host or content network for the app.** Two origins, requests
  across them, and a third party that sees who uses the app.
- **The policy in a `meta` element.** It cannot forbid framing and does not cover
  workers the same way.
- **Signing with keys that script cannot read.** It would change ADR-003 and ADR-016
  (Q-016). Not for r1.

## Consequences

- If a library the app uses writes styles at run time, `style-src 'self'` will break
  it. That is to be found in the evidence run before acceptance as built, not solved
  with `unsafe-inline`.
- `wasm-unsafe-eval` is assumed needed for SQLite; it allows compiling WebAssembly
  only. If the browsers in the matrix run without it, it is dropped.
- A member who never agrees and never closes the app stays on an old version. The
  Keep's protocol version check already tells an old client when it must update.

## Open points, settled as proposed (FACT-072)

- The site's name, and whether its subdomains may be bound by the transport rule.

## Validation

The evidence run reads the headers from the served app and fails on a missing or
weaker one; its flows pass under the policy in every browser of the matrix. A test
shows a new version waiting, applied on consent, with a pending event still in the
outbox.
