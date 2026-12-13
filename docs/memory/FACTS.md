---
id: DOC-010
type: facts
status: active
owner: architect
date: 2026-12-05
summary: Verified findings with source, retrieval date and confidence. Only facts with provenance belong here.
tags: [area/memory, area/design]
related: [DOC-008, ADR-001, ADR-005]
---

# Facts

Each fact has a source that another agent can re-check. Confidence: `high` (primary source,
read directly), `medium` (primary source, indirect or negative finding), `low` (secondary
source only). Re-verify any fact older than 90 days before relying on it for a decision.

### FACT-001: Astryx is MIT licensed
- status: current
- source: https://raw.githubusercontent.com/meta/astryx/HEAD/README.md (License section)
- retrieved: 2026-12-05 (the fetch tool served a copy stored on 2026-11-28)
- confidence: high
- note: An InfoQ article of 2026-09 states the same.

### FACT-002: Astryx requires React 19 or later and is authored with StyleX
- status: current
- source: https://raw.githubusercontent.com/meta/astryx/HEAD/README.md and https://astryx.atmeta.com/
- retrieved: 2026-12-05
- confidence: high
- note: Install is `@astryxdesign/core`, a theme such as `@astryxdesign/theme-neutral`, and
  `@stylexjs/stylex`. Consumers can import pre-built CSS with no build plugin. A CLI,
  `@astryxdesign/cli`, provides `init`, `docs` and `swizzle`. Seven themes are published.

### FACT-003: Astryx is in beta
- status: current
- source: https://astryx.atmeta.com/ ("Currently in Beta") and the repository README
- retrieved: 2026-12-05
- confidence: high
- note: No versioning or stability policy was found. Expect breaking changes.

### FACT-004: Astryx does not state any React Native or native mobile support
- status: current
- source: https://astryx.atmeta.com/ and the repository README; neither mentions React Native
- retrieved: 2026-12-05
- confidence: medium
- note: A negative finding. Components are React DOM components styled with CSS. An InfoQ
  article mentions community ports to Svelte and Flutter only. This drives ADR-005.

### FACT-005: The Astryx CLI `init` command writes its guide into AGENTS.md and CLAUDE.md
- status: current
- source: https://raw.githubusercontent.com/meta/astryx/HEAD/README.md
- retrieved: 2026-12-05
- confidence: high
- note: Risk to this repository's instruction files. See REQ-140 for the handling rule.

### FACT-007: Deep customization of an Astryx component requires ejecting ("swizzling") it
- status: current
- source: https://infoq.com/news/2026/09/meta-astryx-design-system
- retrieved: 2026-12-05
- confidence: low
- note: Ejected code is then maintained by the project. Prefer tokens and themes.

### FACT-008: Owner decisions and instructions given on 2026-12-05
- status: current
- source: Prez, project chat and thread messages of 2026-12-05
- retrieved: 2026-12-05
- confidence: high
- note: (1) The design system is Astryx. (2) The product is built by agents, Opus and Fable.
  (3) Fable 5.2 does the architecture work. (4) The repository must follow the ten-point
  memory structure and auto-archive rules now recorded in DOC-008. (5) The uploaded food
  waste document is not a source for this project.

### FACT-011: The project is a local Git repository in the project folder, with no remote
- status: current
- source: Owner instruction of 2026-12-05 to set up Git; `git log --oneline` and
  `git remote -v` run in the project root
- retrieved: 2026-12-05
- confidence: high
- note: Supersedes FACT-009. Branch `main`. The first commit holds the structure of
  TASK-001 and TASK-002 unchanged. No remote is configured; hosting is still Q-010. The
  check in `.githooks/pre-commit` runs only in a clone where `core.hooksPath` is set.

### FACT-012: Workspace toolchain versions pinned on 2026-12-05
- status: current
- source: npm registry metadata (`npm view <package>`) for versions, release dates,
  engines and peer dependencies; the default configuration each installed tool generates
  (`tsc --init`, `biome init`); `pnpm-lock.yaml`
- retrieved: 2026-12-05
- confidence: medium
- note: Node.js 22.22.2 and pnpm 11.1.3 were installed on the build machine. Pinned:
  TypeScript 7.0.2 (released 2026-07-08, registry tag `latest`), Vitest 5.1.2 (2026-11-25;
  needs Node.js 22.12 or later and Vite as a required peer, resolved to Vite 8.4.1),
  Biome 2.6.10 (2026-12-03). Biome 2.6 formats Markdown unless it is excluded. pnpm
  12.26.0 exists; the project stays on 11.1.3 until someone checks the upgrade. Medium
  confidence because the tools' documentation sites were not read: the check was the
  registry, the generated defaults and a passing run (PROG-004).

### FACT-013: The noble cryptography libraries pinned for the protocol core are audited
- status: current
- source: The README files shipped inside `@noble/curves` 2.4.0 and `@noble/hashes` 2.4.0
  (section "Security"), read from the installed packages; npm registry metadata for
  versions and release dates
- retrieved: 2026-12-05
- confidence: medium
- note: Both 2.4.0 were released 2026-08-27 and need Node.js 20.19 or later. Curves lists
  audits by Trail of Bits (Aug 2026 at 2.3.0, scope everything; Feb 2023), Cure53 (Sep
  2024 at 1.6.0, scope includes ed25519) and Kudelski Security (Sep 2023). Hashes lists
  Cure53 (Jan 2022 at 1.0.0). Medium confidence: the audit reports themselves were not
  read, only the libraries' own listing of them. The test-only library fast-check is
  pinned at 4.11.0 (released 2026-11-21). Details in ADR-016.

### FACT-014: Browser test runner versions pinned on 2026-12-05
- status: current
- source: npm registry metadata; the README shipped inside `@vitest/browser-playwright`
  5.1.2 (configuration example); `playwright install --dry-run`; a passing run (PROG-006)
- retrieved: 2026-12-05
- confidence: medium
- note: `@vitest/browser-playwright` 5.1.2 requires `vitest` 5.1.2 exactly and any
  `playwright`; pinned `playwright` 1.65.2. That Playwright drives Chromium build 1255
  and WebKit build 2388 (WebKit 27.2), downloaded to the user's cache, not the
  repository: run `pnpm exec playwright install chromium webkit` on a new machine. The
  owner approved these dependencies on 2026-12-05. Documentation sites were not read.

### FACT-015: Astryx runs a hosted documentation MCP server
- status: current
- source: JSON-RPC `tools/list` request to https://astryx.atmeta.com/mcp
- retrieved: 2026-12-05
- confidence: high
- note: Supersedes FACT-006. The server answered with tools including `build` and
  `component`, which mirror the CLI commands of the same names. It serves documentation
  only; nothing in this project depends on it.

### FACT-016: The canonical Astryx repository is meta/astryx and its packages use the @astryxdesign scope
- status: current
- source: npm registry metadata for `@astryxdesign/core`, `@astryxdesign/theme-neutral`
  and `@astryxdesign/cli` (field `repository`); README at
  https://raw.githubusercontent.com/meta/astryx/HEAD/README.md
- retrieved: 2026-12-05
- confidence: high
- note: Supersedes FACT-010. All three packages name `git+https://github.com/meta/astryx.git`.
  The path facebook/astryx serves an identical README. Latest stable on 2026-12-05 was
  0.7.19 (released 2026-12-04); core needs `react` and `react-dom` 19 or later and
  `@stylexjs/stylex` ^0.19.0 as peers.

### FACT-017: Web shell dependency versions pinned on 2026-12-05
- status: current
- source: npm registry metadata (versions, release dates, peer dependencies); the
  Astryx core README (Vite setup) and CLI docs read from the installed 0.7.19 packages;
  a passing build and evidence run (TASK-006)
- retrieved: 2026-12-05
- confidence: medium
- note: Runtime: `react` and `react-dom` 19.3.1, `@astryxdesign/core` and
  `@astryxdesign/theme-neutral` 0.7.19, `@stylexjs/stylex` 0.19.2. Development: `vite`
  8.4.1, `vite-plugin-pwa` 2.0.0, `@astryxdesign/cli` 0.7.19, `@axe-core/playwright`
  4.14.1, `@types/react` 19.3.3, `@types/react-dom` 19.3.0. The owner approved them on
  2026-12-05. The Astryx packages were under pnpm's minimum release age, so they are
  excluded from it by exact version. Their install scripts, and esbuild's, are denied:
  they only print a nudge to run `init` or check a binary vite 8 does not use. Vite 8
  needs no React plugin for JSX: its built-in transform takes `oxc.jsx.runtime`.

### FACT-018: Native shell versions pinned on 2026-12-05
- status: current
- source: npm registry metadata (versions, release dates, peer and regular dependencies);
  the READMEs of `capacitor-secure-storage-plugin` and `@capacitor-community/sqlite` on
  GitHub; builds and runs recorded in PROG-008
- retrieved: 2026-12-05
- confidence: medium
- note: `@capacitor/core`, `cli`, `ios` and `android` 8.3.7; `capacitor-secure-storage-plugin`
  0.14.2 (iOS Keychain, Android Keystore with SharedPreferences); `@capacitor-community/sqlite`
  8.1.1 (uses SQLCipher, which carries Apple export-compliance reporting). Capacitor 9.0.0
  was not chosen: the SQLite plugin targets 8, `@aparajita/capacitor-secure-storage` 8.0.1
  pulls Capacitor 8 as a regular dependency, and 9.1.0 was under the release-age gate.
  The Capacitor CLI cannot read a `capacitor.config.ts` with TypeScript 7, so the config
  is JSON. Android builds use OpenJDK 21 from Homebrew via JAVA_HOME; Gradle itself
  installed SDK Build-Tools 35. The owner approved these on 2026-12-05.

### FACT-019: Background Runner 3.0.0 setup and platform limits, checked 2026-12-05
- status: current
- source: README of `ionic-team/capacitor-background-runner` (main branch); npm registry
  metadata; builds and runs recorded in PROG-009
- retrieved: 2026-12-05
- confidence: medium
- note: `@capacitor/background-runner` 3.0.0 (2025-12-10) is the last stable release for
  Capacitor 8; 3.1.0 exists only as dev builds. Unlike the README, 3.0.0 still needs its
  local `android-js-engine-release.aar` added to `flatDir` in `android/app/build.gradle`
  (its install script, denied here, would edit that file). The engine adds about 8 MB to
  the debug APK. The iOS simulator refuses BGTaskScheduler requests
  (BGTaskSchedulerErrorDomain code 1); Android's WorkManager refuses a forced run before
  the first interval has passed.

### FACT-020: Owner answers to the open questions (TASK-003), 2026-12-05
- status: current
- source: Prez, answers given in the agent session of 2026-12-05, choosing among options
  that each stated the default from DOC-011
- retrieved: 2026-12-05
- confidence: high
- note: Every default in DOC-011 was confirmed as written. Q-001: no direct messaging in
  the beta. Q-002: design to GDPR and host in the EU; country and operator decided before
  real users (TASK-024). Q-003: anyone may report, through a public form with abuse
  limits, as may members. Q-004: Accolade vouching plus Steward approval, no identity
  documents, sensitive Calls need a named verified Gallant. Q-005: English and Polish.
  Q-006: the glossary DOC-007 is accepted. Q-007: the proposed ADRs are endorsed as the
  working direction; each is accepted or changed at the TASK-012 gate on experiment
  evidence. Q-008: hosting chosen at TASK-010. Q-009: invite-only, one pilot Chapter, place
  named later. Q-010: a private GitHub repository created by the owner. Q-011: not an
  emergency service; refer out. Q-012: verify each event once on arrival in a background
  worker and store the result. Q-013: the key is read into the web layer only to sign;
  the app clears leftover Keychain items on first launch after an install. The
  constitution DOC-006 is accepted as written.

### FACT-021: GitHub Actions versions pinned for the CI check, 2026-12-05
- status: current
- source: `git ls-remote --tags` on the three action repositories and each tag's
  `action.yml` from raw.githubusercontent.com
- retrieved: 2026-12-05
- confidence: high
- note: Latest release tags: actions/checkout v7.0.1 (commit 3d3c42e5), actions/setup-node
  v7.2.0 (commit 8fccf151), pnpm/action-setup v6.1.1 (annotated tag; commit 73e46992).
  All three run on node24. pnpm/action-setup's `version` input is optional and the
  workflow relies on the `packageManager` field instead. setup-node accepts `cache: pnpm`.
  The workflow pins full commit SHAs. It has not run on GitHub yet: no remote (Q-010).

### FACT-022: TASK-009 and TASK-011 may start before TASK-008 closes, 2026-12-05
- status: current
- source: Prez, answer given in the agent session of 2026-12-05
- retrieved: 2026-12-05
- confidence: high
- note: TASK-008's code and tests are complete; only the mid-range phone run is
  missing. The owner accepted the risk that the phone result may force protocol changes
  that TASK-009 and TASK-011 then have to follow. The dependency in TASKS.md stays as
  written; TASK-008 still has to close before TASK-012.

### FACT-023: SQLite WebAssembly package for the browser store, 2026-12-05
- status: current
- source: `npm view @sqlite.org/sqlite-wasm`; the package's README and `dist/index.d.mts`
  at 3.54.1-build1; a run of its Node.js build on the build machine
- retrieved: 2026-12-05
- confidence: high
- note: Version 3.54.1-build1 (SQLite 3.54.1), published 2026-10-19, Apache-2.0, 3.0 MB
  unpacked, published by the SQLite project. Approved by the owner on 2026-12-05 and
  pinned exactly in `packages/store`. Its Node.js build supports only in-memory
  databases. Persistent browser storage uses the `opfs-sahpool` VFS
  (`installOpfsSAHPoolVfs`), which works only in a dedicated worker and needs no
  cross-origin isolation headers; the plain `opfs` VFS needs COOP/COEP headers. The
  README asks Vite users to exclude the package from dependency pre-bundling.

### FACT-024: Browser storage measured for EXP-004 (headless Chromium), 2026-12-05
- status: current
- source: `pnpm run probe:store` on the build machine (Apple silicon Mac), headless
  Chromium 159.0.8154.6 from Playwright 1.65.2; diagnostic in Playwright WebKit 2388
- retrieved: 2026-12-05
- confidence: medium (one run, headless, desktop)
- note: Chromium, OPFS `opfs-sahpool` in a dedicated worker, 50,000 report events:
  signing 13.9 s; pull, verify and store through `LocalStore.sync` in 500-event pages
  42.9 s (about 0.86 ms per event); count 46 ms; count by type 4 ms; entity lookup
  1 ms; read model rebuild 1.1 s; all 50,000 present after closing and reopening;
  usage grew by about 62 MB (about 1.2 KB per event); quota reported 10.8 GB;
  `persisted()` false (no persistence requested, headless). Playwright's WebKit has no
  origin private file system: `navigator.storage.getDirectory()` fails with
  UnknownError in a worker. This says nothing yet about real Safari, which needs its
  own run, nor about Firefox or mobile browsers.

### FACT-025: Browser storage measured for EXP-004 (headless Firefox), 2026-12-05
- status: current
- source: `pnpm run probe:store` on the build machine, headless Firefox 159.0 from
  Playwright 1.65.2 (build firefox-1572), same run as a repeat of FACT-024's Chromium
- retrieved: 2026-12-05
- confidence: medium (one run, headless, desktop)
- note: Firefox, OPFS `opfs-sahpool` in a dedicated worker, 50,000 report events:
  signing 44.2 s; pull, verify and store 79.6 s (about 1.6 ms per event); count 34 ms;
  count by type 4 ms; entity lookup 1 ms; read model rebuild 0.6 s; all 50,000 present
  after reopening; usage grew by about 62 MB; quota reported 10.7 GB; `persisted()`
  false. The repeat Chromium run matched FACT-024 within 0.1% (ingest 42,968 ms).

### FACT-026: Geohash cell matching measured for EXP-006, 2026-12-05
- status: current
- source: `packages/store/src/geo/matching.test.ts` run in Node.js 22.22.2, headless
  Chromium 159.0.8154.6 and Playwright WebKit (Version/27.2) on the build machine
- retrieved: 2026-12-05
- confidence: medium (one seeded city, desktop runtimes, no phone)
- note: 2,000 invented members (30% in five clusters) and 500 Quests over Warsaw's
  extent (about 52° N), precision-5 cells, travel radii 3 to 20 km, 200 Calls. Against
  exact distances to the true points, identical in all three runtimes: 0 members in
  reach missed; 13,017 of 54,681 matches (24%) were beyond their radius, at worst by
  5.39 km, because reach is measured from the cell's nearest edge; 95th-percentile true
  distance by band: same cell 3.96 km, neighbour 7.97 km, further 21.21 km; 116,295 of
  3,387,490 candidate pairs (3.4%) ranked against true distance, 43 by more than one
  cell diagonal, worst 1.2 diagonals. Offline Quest search (cell IN query, then exact
  distance) gave exactly the brute-force order in 200 searches. Matching time per Call,
  95th percentile and worst: Node.js 4.9 and 20.6 ms, Chromium 6.7 and 38.6 ms, WebKit
  4 and 9 ms.

### FACT-027: Container runtime installed; PostGIS agrees with local matching, 2026-12-05
- status: current
- source: Prez chose Colima in the agent session of 2026-12-05 (Q-014); `brew install
  colima docker`; Docker Hub tag metadata for postgis/postgis and postgres;
  `pnpm --filter @gallants/keep run compare:postgis` on the build machine
- retrieved: 2026-12-05
- confidence: high for the setup, medium for the comparison (one seeded city)
- note: Colima 0.10.3 (aarch64 VM, 2 CPUs, 2 GiB), Docker client 29.10.1, engine
  29.5.2; started by hand, not as a login service. postgis/postgis:18-3.7 is published
  for amd64 only, so `infra/postgis/Dockerfile` adds `postgresql-18-postgis-3` from the
  PostgreSQL apt repository to the official multi-architecture `postgres:18-bookworm`
  (pinned by digest sha256:e742a266...); it runs PostGIS 3.7.0 natively. Comparison on
  FACT-026's seeded city, 200 Calls and 200 Quest searches: PostGIS (WGS84 ellipsoid,
  `ST_GeomFromGeoHash`, bands from cell equality and `ST_Touches`) and the local code
  (sphere) differ in 108 member and 69 Quest memberships, all within 50.7 m of the
  radius boundary; 136 searches order near-equal Quests differently, by at most 17.4 m;
  no band disagreed.

### FACT-028: Browser storage measured for EXP-004 (Safari 26.6.2, desktop), 2026-12-06
- status: current
- source: `pnpm --filter @gallants/keep run test:safari` on the build machine: the probe
  page opened in the owner's Safari 26.6.2 (21624.5.1.11.3), result posted back
- retrieved: 2026-12-06
- confidence: medium (one run, desktop, normal profile)
- note: OPFS `opfs-sahpool` in a dedicated worker works in Safari. 50,000 report
  events: signing 18.9 s; pull, verify and store 51.5 s (about 1.0 ms per event); count
  65 ms; count by type 9 ms; entity lookup 1 ms; read model rebuild 0.9 s; all 50,000
  present after reopening; reported usage grew from 6.3 MB to 109 MB (Safari reports
  in coarse steps, so about 103 MB, against about 62 MB in Chromium and Firefox); quota
  reported 82.5 GB; `persisted()` false. `safaridriver` (enabled) could not create a
  session: it timed out "finding or launching a compatible local Safari" three times.

### FACT-029: WebSocket library for the Keep (ws 8.23.1, @types/ws 8.18.2), 2026-12-06
- status: current
- source: npm registry metadata for `ws` and `@types/ws`; owner approval in the session
  of 2026-12-06
- retrieved: 2026-12-06
- confidence: high
- note: ws 8.23.1, released 2026-11-27, MIT, no runtime dependencies, already in the
  lockfile through @vitest/browser. @types/ws 8.18.2, released 2026-09-29, depends only
  on @types/node. Both added to apps/keep only; devices use the platform WebSocket.
  Node.js 22's built-in WebSocket can fire `error` without a following `close` when a
  handshake is cut (PROG-021), so the client treats either event as the end.

### FACT-030: Persistence requests in real desktop browsers (EXP-004), 2026-12-06
- status: current
- source: `pnpm --filter @gallants/keep run test:safari 1000 <app>` on the build machine:
  the probe page asked `navigator.storage.persist()` (15 s deadline), then stored 1,000
  events, in the owner's own browser profiles
- retrieved: 2026-12-06
- confidence: medium (one run each, desktop, page served from http://127.0.0.1 on a
  new random port per run, never installed)
- note: Safari 26.6.2: denied, `persisted()` false, quota 82.5 GB. Chrome 158: granted,
  quota 10.7 GB. Firefox 161: showed a permission prompt, which the owner accepted
  (owner, 2026-12-06), quota 997.6 GB. Brave (Chrome
  158 engine): denied, quota 2.1 GB, the smallest seen. All four reopened 1,000 of 1,000
  events. Eviction under storage pressure is not measured; phones are not measured.

### FACT-031: TASK-010 may start before TASK-009 closes, 2026-12-06
- status: current
- source: Prez, answer given in the agent session of 2026-12-06
- retrieved: 2026-12-06
- confidence: high
- note: TASK-009 lacks only phone storage and eviction measurements, which need a phone.
  The owner accepted that those results may change the Keep. The dependency in TASKS.md
  stays as written; TASK-009 still has to close before TASK-012.

### FACT-032: Keep stack components for EXP-005, checked and approved, 2026-12-06
- status: current
- source: npm registry and GitHub release pages for postgres, Caddy and age; Docker Hub
  tags for Garage; owner approval in the agent session of 2026-12-06
- retrieved: 2026-12-06
- confidence: high
- note: `postgres` (porsager) 4.2.0, released 2026-11-29, Unlicense, no runtime
  dependencies, chosen over `pg` 8.23.1, which pulls in six packages. Caddy 2.11.9,
  released 2026-11-05, Apache-2.0. Garage v2.6.0, Docker Hub tag of 2026-11-24,
  AGPL-3.0, run unmodified. age v1.4.0, released 2026-12-01, BSD-3-Clause, for backup
  encryption to a public key. Images are pinned by digest when added.

### FACT-033: EXP-005 measured on two local hosts, 2026-12-06
- status: current
- source: `pnpm --filter @gallants/keep run exp005` on the build machine: two Colima
  virtual machines (2 CPUs, 2 and 4 GB), each with its own checkout of commit 456c219
- retrieved: 2026-12-06
- confidence: medium (one run; both hosts on one computer and one network, so neither
  a second provider nor real network latency is tested)
- note: Starting the second machine took 24.2 s. `infra/keep/up.sh` on it, with no
  cached images, brought up a working Keep with TLS in 48.0 s. A backup of 1,002 events
  took 0.4 s. After host A was wiped, `restore.sh` on host B took 37.0 s, including
  building the backup image there. Two devices, through FailoverTransport, moved to
  host B, saw the new lineage and re-pushed the 300-event gap: settled in 6.1 s. Host B
  then served all 1,302 events, each verifying; both devices held 1,302. Idle after the
  load: Caddy 57 MB, Keep 76 MB, Garage 17 MB, PostgreSQL 33 MB of memory. The object
  store held no objects, so its restore is exercised but not checked for content.

### FACT-034: Hosting provider is Hetzner (owner), with prices, 2026-12-06
- status: current
- source: Prez, answer given in the agent session of 2026-12-06 (provider); prices from
  https://www.hetzner.com/cloud/cost-optimized/, https://www.hetzner.com/cloud/regular-performance/,
  https://docs.hetzner.com/cloud/servers/overview and https://www.hetzner.com/storage/storage-box/
- retrieved: 2026-12-06
- confidence: high for the choice; medium for prices (read by an agent from the pages)
- note: Narrows Q-008: the Keep is hosted at Hetzner in the EU. Budget and domain names
  are not yet given. Monthly prices excluding VAT: CX23 (2 vCPU, 4 GB, 40 GB) 5.99 EUR;
  CX33 (4 vCPU, 8 GB, 80 GB) 8.99 EUR; CAX11 (2 Arm vCPU, 4 GB) 6.49 EUR; CPX22 (2 vCPU,
  4 GB, 80 GB) 19.99 EUR in NBG1, 16.99 EUR in HEL1; primary IPv4 0.50 EUR; Storage Box
  BX11 (1 TB) 3.20 EUR. All include 20 TB of traffic. On that day the pages marked the
  CX and CAX lines, and the CPX create buttons, as currently unavailable.

### FACT-035: Keep load at the REQ-006 scale and a first sizing estimate, 2026-12-06
- status: current
- source: `pnpm --filter @gallants/keep run load 60` against the Compose stack on a
  Colima machine (2 CPUs, 2 GB) on the build machine, load generated on the same computer
- retrieved: 2026-12-06
- confidence: low to medium (one run; the build machine's cores are likely faster than
  shared cloud vCPUs, and the load generator competed with the stack for the CPU)
- note: 2,000 invented members each pushed one Report and read the Circle (about 2,400
  events), 50 at a time: 89 s, with the Keep at 70 to 107 % of one core throughout, push
  p50 0.96 s and p95 6.4 s, and 59 of 7,885 pulls (0.7 %) past the 15 s client timeout,
  which devices retry. Then 60 s with 20 Marshals pushing and pulling every 2 s and 200
  members polling every 15 s: the Keep at 5 to 30 % of one core. Peak memory: Keep 118 MB,
  PostgreSQL 68 MB, Caddy 45 MB, Garage 5 MB. The single-threaded Keep, mostly verifying
  signatures, is the bottleneck; more cores help only once the Keep uses them. Estimate:
  one CX33 (4 vCPU, 8 GB) at 8.99 EUR plus IPv4 0.50 EUR, about 9.50 EUR a month before
  VAT, with CX23 (6.49 EUR) enough for steady use. Off-site backups must be at another
  provider (REQ-056), not priced yet; at Hetzner prices a 1 TB box is 3.20 EUR.

### FACT-036: Keep load with verification on worker threads, 2026-12-06
- status: current
- source: `pnpm --filter @gallants/keep run load 60` at commit 5903029, same machine and
  workload as FACT-035; and an in-process push of 2,000 events in 20 concurrent batches
- retrieved: 2026-12-06
- confidence: medium (one run each; same caveats as FACT-035)
- note: In process, 2,000 events took 2,579 ms verified on the main thread, 1,346 ms
  with 2 verifier threads and 849 ms with 4. On the stack (2 CPUs): the burst of 2,000
  members took 21.9 s instead of 89 s, with no failures instead of 59 timeouts; push
  p50 0.42 s and p95 0.73 s (were 0.96 s and 6.4 s); pull p50 16 ms, p95 102 ms, p99
  2.7 s (were 54 ms, 785 ms, 13.3 s). The Keep stayed at or under one core and peaked at
  184 MB of memory (118 MB before). Steady use unchanged at 2 to 12 % of one core. A
  CX23 (2 vCPU) now carries the burst; the CX33 estimate in FACT-035 keeps headroom.

### FACT-037: First phone run: protocol, storage and matching on Android, 2026-12-06
- status: current
- source: `docs/evidence/phones/2026-12-06T12-11-30.574Z.json`, saved by `phone:serve`
  from the phone page (DOC-016) run by the owner over local Wi-Fi
- retrieved: 2026-12-06
- confidence: medium (one run on one phone; the model was not recorded, the browser
  reports Android 10 and Chrome 158 mobile; page served over a self-signed certificate)
- note: Signing 10,000 events took 7,519 ms, verifying them 7,092 ms against the 5,000 ms
  budget (1.4 times over; 3.1 times the 2,305 ms of desktop Chrome on an M3), reducing
  48 ms. Persistence was denied. Storing 10,000 events: ingest 12,621 ms (1.26 ms per
  event, 4 times desktop), count 4 ms, count by type 3 ms, entity lookup 1 ms, read
  model rebuild 258 ms, all 10,000 present after reopening, usage grew by 21 MB, quota
  10.8 GB. Matching 200 Calls against 2,000 members: p95 12 ms, worst 42 ms against the
  1,000 ms budget. Verifying on arrival, once, as the Q-012 default says, spreads the
  7 s over the first sync; a cold rebuild must not verify again.


### FACT-038: The owner accepts ADR-002 to ADR-011 and ADR-013 to ADR-016, 2026-12-06
- status: current
- source: Prez, answer given in the agent session of 2026-12-06. Asked whether to build
  placeholders, run the TASK-012 gate now or start TASK-013 early, after being told that
  r1 features wait for the gate where these ADRs are accepted, the owner answered
  "Consider accepted" and asked to continue with features
- retrieved: 2026-12-06
- confidence: high. Its reach was first the architect's reading (r1 feature work may
  start before TASK-012 closes); the owner confirmed that reading in the same session
- note: The acceptance came before the gate reviewed the evidence. Still open and not
  settled by it: the experiments in TASK-006 to TASK-011 that need the owner's devices,
  verification speed on a phone (Q-012, FACT-037), the unverified comparison in ADR-010,
  and the review of SPEC-003's authority and redaction rules. TASK-012 stays open for
  these, for the spec statuses and for the detailed r1 plan. A result that contradicts
  an accepted ADR is handled by a superseding ADR.

### FACT-039: `@scure/bip39` 2.4.0 approved and checked for the recovery phrase, 2026-12-06
- status: current
- source: Prez, "approved" in answer to Q-017 in the agent session of 2026-12-06; the npm
  registry (`npm view @scure/bip39`); the README shipped in the installed package
- retrieved: 2026-12-06
- confidence: high for the approval and the version; medium for the audit, which is the
  maintainer's own statement and was not checked against the reports
- note: 2.4.0 is the current version, last published 2026-08-28. Its only dependency is
  `@noble/hashes` 2.4.0, the version already pinned. The README says: audited by Cure53
  in January 2022 at version 1.0.0, and self-audited by the maintainer in April 2026 at
  version 2.2.0, scope everything. So the release in use is two minor versions past the
  last audit of any kind and far past the independent one. Used in ADR-017.

### FACT-040: OWASP's current settings for scrypt and Argon2id, 2026-12-07
- status: current
- source: OWASP Password Storage Cheat Sheet,
  https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html,
  read through a fetch agent that quoted the page
- retrieved: 2026-12-07
- confidence: medium: quoted by an agent, not read directly; the guidance is written for
  storing login passwords on a server, not for sealing a key
- note: scrypt: N=2^17, r=8, p=1 (128 MiB), or N=2^16 with p=2, N=2^15 with p=3, N=2^14
  with p=5, N=2^13 with p=10. Argon2id: at least 19 MiB with 2 iterations, or 46 MiB
  with 1. "While Argon2id should be the best choice for password hashing, scrypt should
  be used when the former is not available." Used in ADR-018.

### FACT-041: scrypt and argon2 in `@noble/hashes` 2.4.0: audit, advice and speed, 2026-12-07
- status: current
- source: the README shipped in the installed package and the one on the main branch
  (through a fetch agent); a timing run with `node` in `packages/protocol`
- retrieved: 2026-12-07
- confidence: high for what the README says; the audit is the maintainer's statement;
  the timing is one run on one machine
- note: The Cure53 audit of January 2022 (version 1.0.0) covered everything except
  blake3, sha3-addons, sha1 and argon2, so scrypt is inside it and argon2 is not. The
  README says "Argon2 can't be fast in JS" and suggests scrypt, says increasing `p` is
  meaningless in JavaScript, offers `scryptAsync` with `onProgress`, and says being
  about five times slower than native code gives attackers an advantage. Measured:
  scrypt with r=8, p=1 and 64 bytes out took 84 ms at N=2^15, 150 ms at 2^16 and 275 ms
  at 2^17 in Node.js 22.22.2 on an Apple M3 Max. No browser or phone was measured.
  Used in ADR-018.

### FACT-042: Drawing and reading QR codes in a browser, 2026-12-07
- status: current
- source: MDN, Barcode Detection API; the README of github.com/paulmillr/qr and the npm
  registry entry for `qr`, all through a fetch agent
- retrieved: 2026-12-07
- confidence: medium: quoted by an agent; nothing was installed or run
- note: MDN marks the Barcode Detection API experimental and of limited availability,
  "not Baseline because it does not work in some of the most widely-used browsers", and
  it only reads codes. The package `qr` 0.7.2, by the author of the noble libraries,
  has no dependencies, draws codes (SVG among others) and reads them from camera frames
  through `qr/dom.js`, and is MIT or Apache-2.0. Its README claims no audit and reports
  decoding 58% of a photo test set. Camera access needs HTTPS. Used in ADR-019, Q-020.

### FACT-043: The owner accepts ADR-018, the recovery bundle, 2026-12-07
- status: current
- source: Prez, "Accept ADR-018, go ahead with the bundle", in the agent session of
  2026-12-07, after being told what the bundle needs and what it costs
- retrieved: 2026-12-07
- confidence: high
- note: ADR-019 (a second device by two codes) and Q-020 (the QR library) were not
  answered and stay open. The phone measurement of the derivation that ADR-018 asks for
  before release is still owed.

### FACT-044: The owner approves the `qr` library for the second device, 2026-12-08
- status: current
- source: Prez, "add QR library" and "go ahead with rest", in the agent session of
  2026-12-08, answering Q-020; the package `qr` 0.7.2 as fetched from the npm registry
  with `npm pack` on 2026-12-08
- retrieved: 2026-12-08
- confidence: high for the approval; the package facts were read from the tarball
- note: 0.7.2 is still the latest release (published 2026-09-28, past any release-age
  gate). Its package.json lists no dependencies and no install scripts. It exports
  `encodeQR` (SVG output among others) from `qr`, a decoder from `qr/decode.js`, and
  `QRCamera`, `rearCamera`, `frameLoop` from `qr/dom.js`, all typed. Not installed yet:
  the second device waits on Q-021, a flaw in ADR-019's check number. Behaviour on real
  phones is still unchecked (Q-020's condition).

### FACT-045: The owner has Opus draft the Circle ADR, 2026-12-09
- status: current
- source: Prez, "draft the ADR yourself", in the agent session of 2026-12-09, after
  being told that AGENTS.md section 8 (FACT-008) gives architecture work to Fable 5.2
- retrieved: 2026-12-09
- confidence: high
- note: An exception for ADR-020 (Q-022) only; FACT-008 stands otherwise. The owner
  still accepts the ADR; drafting it is not acceptance.

### FACT-046: The owner accepts ADR-020, Circles, 2026-12-09
- status: current
- source: Prez, "accept ADR-020, go ahead with TASK-015", in the agent session of
  2026-12-09, after a summary of its seven main decisions
- retrieved: 2026-12-09
- confidence: high
- note: Answers Q-022. TASK-015 is split into TASK-039 to TASK-042.


### FACT-047: The owner rescopes TASK-042 and closes TASK-015, 2026-12-09
- status: current
- source: Prez, "option 1, and yes leave REQ-081 open", in the agent session of
  2026-12-09, answering a proposal to close TASK-015 on the matrix actions built so far
  and move each remaining matrix cell to the task that builds its feature
- retrieved: 2026-12-09
- confidence: high
- note: Breaks the loop TASK-015, TASK-042, TASK-016. TASK-016 may close with REQ-081
  open until Q-023 is answered.

### FACT-048: The owner accepts ADR-021, Report intake, 2026-12-09
- status: current
- source: Prez, "accepted, push and go ahead", in the agent session of 2026-12-09, after
  a summary of its six main decisions and three points to weigh
- retrieved: 2026-12-09
- confidence: high
- note: Answers Q-025 and Q-023. TASK-016 is split into TASK-043 to TASK-045.

### FACT-049: Stamp hash rates on desktop runtimes, 2026-12-10
- status: current
- source: `packages/protocol/src/intake/stamp.test.ts` ("reports how fast this runtime
  works a stamp"), run with `pnpm exec vitest run packages/protocol/src/intake/stamp.test.ts
  --silent=false --reporter=verbose` on an Apple M3 Max (Mac15,8), three runs
- retrieved: 2026-12-10
- confidence: medium (one machine, short runs, engines as Playwright 1.65.2 ships them)
- note: SHA-256 stamps per second: Node.js 520,000 to 540,000; WebKit 320,000 to
  510,000; Chromium 165,000 to 185,000. A stamp of 16 bits needs about 65,000 hashes on
  average, so about 0.4 s in Chromium here; 18 bits about 1.5 s. No phone was measured.
  The Keep's default is 16 bits (`DEFAULT_INTAKE`), set with KEEP_INTAKE_BITS.

### FACT-050: The owner accepts ADR-022, qualification and Calls, 2026-12-10
- status: current
- source: Prez, "accepted, go ahead with larger chunks of tasks", in the agent session of
  2026-12-10, after a summary of its four main decisions and three points to weigh
  (REQ-114 narrowed for r1, the Order queue's Warden, unmeasured duplicate thresholds)
- retrieved: 2026-12-10
- confidence: high
- note: TASK-017 is split into TASK-046 to TASK-048. Who holds the Warden grant in the
  `order` scope was not named.

### FACT-051: The owner accepts ADR-023, roster cards, dispatch and Deeds, 2026-12-10
- status: current
- source: Prez, "accepted, push and go ahead", in the agent session of 2026-12-10, after
  a summary of its decisions and three points to weigh (the summoning Marshal's device
  confirms an acceptance without a further tap; two syncs lie between accepting and
  the address; REQ-085, REQ-093, REQ-116 and REQ-147 narrowed for r1)
- retrieved: 2026-12-10
- confidence: high
- note: Accepted without changes, so confirmation is automatic (decision 10). TASK-018
  is split into TASK-049 to TASK-055. Q-026 and Q-028 are answered by it.

### FACT-052: The owner accepts ADR-024, a Marshal reads the qualification, 2026-12-10
- status: current
- source: Prez, "accepted, push and go ahead", in the agent session of 2026-12-10, after
  a summary of the fault (Q-029), the three parts of the fix and the one case that
  remains
- retrieved: 2026-12-10
- confidence: high
- note: Accepted without changes. It amends ADR-022, decisions 2 and 3. Q-029 is
  answered by it.

### FACT-053: The owner asks Opus 5.5 to write the Chronicle ADR, 2026-12-11
- status: current
- source: Prez, "push and write the Chronicle ADR", in the agent session of 2026-12-11,
  sent while the session ran Opus 5.5, after being told FACT-008 gives ADR work to
  Fable 5.2
- retrieved: 2026-12-11
- confidence: high
- note: An exception for ADR-025 only; FACT-008 otherwise stands.

### FACT-054: The owner accepts ADR-025, the Chronicle, 2026-12-11
- status: current
- source: Prez, "accepted, push and go ahead", in the agent session of 2026-12-11, after
  a summary of its decisions and three points to weigh (the `members` audience for
  Q-024, Seneschals granting Herald and Steward in `order`, the owner's choices on
  reactions, image size, Charter fields and flat comments)
- retrieved: 2026-12-11
- confidence: high
- note: Accepted without changes. Q-024 is answered by it. TASK-019 is split into
  TASK-056 to TASK-058.

### FACT-055: The owner asks Opus 5.5 to write the Quests and Musters ADR, 2026-12-11
- status: current
- source: Prez, choosing "ADR for TASK-020 (Recommended)" in the agent session of
  2026-12-11, offered as "Write ADR-026, Quests and Musters (proposed), for your
  acceptance, as with ADR-025"
- retrieved: 2026-12-11
- confidence: high
- note: An exception for ADR-026 only, like FACT-053; FACT-008 otherwise stands.

### FACT-056: The owner accepts ADR-026, Quests and Musters, 2026-12-11
- status: current
- source: Prez, "accepted, push and go ahead", in the agent session of 2026-12-11, after
  a summary of its decisions and three points (Order-wide listing through the Circle's
  scope, `manage_members` for publishing, the map waiting for a tile-source decision)
- retrieved: 2026-12-11
- confidence: high
- note: Accepted without changes, the three points as proposed. TASK-020 is split into
  TASK-060 to TASK-062. Q-033 was not answered by this.

### FACT-057: The owner answers Q-035 with option (a), 2026-12-12
- status: current
- source: Prez, "Q-035 (a), build it, finish TASK-062 and push", in the agent session of
  2026-12-12, after the two options were set out
- retrieved: 2026-12-12
- confidence: high
- note: Recorded as ADR-027, written by Opus 5.5 at the owner's word and accepted by
  this answer. It widens ADR-023, decision 16 and supersedes nothing.

### FACT-058: The owner answers Q-036: no radius, 2026-12-12
- status: current
- source: Prez, "Q-036 no radius, write the TASK-021 ADR", in the agent session of
  2026-12-12, after the question was set out with its default
- retrieved: 2026-12-12
- confidence: high
- note: Quest search orders nearest first and has no radius filter (ADR-026, decision
  9). REQ-104 and TEST-018 lose "with a radius"; TEST-018 counts as passing for
  TASK-020.

### FACT-059: The owner asks Opus 5.5 to write the TASK-021 ADR, 2026-12-12
- status: current
- source: the same message as FACT-058, answering the offer "If you want me to write
  the TASK-021 ADR the way I wrote ADR-026, say so"
- retrieved: 2026-12-12
- confidence: high
- note: An exception for ADR-028 only, like FACT-053 and FACT-055; FACT-008 otherwise
  stands. ADR-028 is proposed and binds nothing until the owner accepts it.

### FACT-060: The owner accepts ADR-028, moderation, the audit log and the consoles, 2026-12-12
- status: current
- source: Prez, "ADR-028 accepted, push and go ahead", in the agent session of
  2026-12-12, after a summary of its decisions and five points (headers without
  payloads for Stewards, first delivery as "who saw it", a Warden's removal erasing
  bytes, appeals to another Steward, the list kept out of r1)
- retrieved: 2026-12-12
- confidence: high
- note: Accepted without changes, the five points as proposed. TASK-021 is split into
  TASK-063 to TASK-065. SPEC-012 and SPEC-014 note decision 16.

### FACT-061: The owner confirms the moderation encodings (Q-037), 2026-12-12
- status: current
- source: Prez, "Q-037 yes, push and go ahead with TASK-065", in the agent session of
  2026-12-12, after the four choices were set out
- retrieved: 2026-12-12
- confidence: high
- note: The choices in SPEC-014 ("Choices made in TASK-063") stand as built.

### FACT-062: The owner asks Opus 5.5 to write the notifications ADR, 2026-12-12
- status: current
- source: Prez, choosing "Write ADR-029 (Recommended)" in the agent session of
  2026-12-12, offered as "Opus 5.5 writes the notifications ADR for TASK-022 as
  proposed, for your acceptance, as with ADR-028"
- retrieved: 2026-12-12
- confidence: high
- note: An exception for ADR-029 only, like FACT-053, FACT-055 and FACT-059; FACT-008
  otherwise stands. ADR-029 is proposed and binds nothing until the owner accepts it.

### FACT-063: The owner accepts ADR-029, notifications, 2026-12-12
- status: current
- source: Prez, "Commit and go ahad approved", in the agent session of 2026-12-12, after
  a summary of ADR-029 and its five points (a fixed text per type in browsers, one push
  token per device, preferences on the device, the leads and waits as constants, email,
  SMS and native scheduled reminders after r1)
- retrieved: 2026-12-12
- confidence: medium
- note: Read as acceptance of ADR-029 with the five points as proposed; the agent stated
  that reading in its reply. If the owner meant otherwise, ADR-029 goes back to proposed.

### FACT-064: web-push 4.0.0 is ESM, has no types, and sends RFC 8291 pushes with VAPID
- status: current
- source: the npm registry (`npm view web-push`) and the 4.0.0 tarball's README.md and
  src/ (index.js, web-push-lib.js, web-push-error.js, vapid-helper.js)
- retrieved: 2026-12-12
- confidence: high
- note:
  - 4.0.0 was published 2026-11-06, after 3.6.7 (2024-01-16). It is `type: module`,
    MPL-2.0 and needs Node 16 or later. It depends on jws, asn1.js, http_ece 1.2.1 and
    https-proxy-agent.
  - Its named exports include `sendNotification(subscription, payload, options)`,
    `generateVAPIDKeys()` and `WebPushError`, which carries `statusCode`, `body` and
    `endpoint`.
  - Options used by the Keep: `vapidDetails`, `TTL` in seconds, `urgency`, `timeout`
    in milliseconds, and `topic`. A topic is at most 32 URL-safe base64 characters.
    The default content encoding is aes128gcm.
  - The package ships no declarations. @types/web-push (3.6.4) describes 3.x, so the
    Keep declares the calls it makes in `apps/keep/src/push/web-push.d.ts`.
  - The README notes that Safari rejects a VAPID subject of `https://localhost`.

### FACT-065: The owner approves the web push dependency, 2026-12-12
- status: current
- source: Prez, "go ahead", in the agent session of 2026-12-12, answering the request to
  approve a web push library (the `web-push` npm package) for TASK-070
- retrieved: 2026-12-12
- confidence: medium
- note: Read as approval of `web-push`, pinned exactly at 4.0.0 in the Keep only. The
  agent's message also offered TASK-071's device side as the alternative, so the reply
  could be read either way; the agent stated its reading in its report.

### FACT-066: The owner lets several unblocked tasks run at once, TASK-024 among them, 2026-12-12
- status: current
- source: Prez, "go ahead take few at once if not conflicting so no need stopping work",
  in the agent session of 2026-12-12, answering a status list that named TASK-023 and
  TASK-024 as the tasks after TASK-072
- retrieved: 2026-12-12
- confidence: medium
- note: Read as leave to start TASK-024 although TASK-012 is open, as FACT-022 did for
  TASK-009. The message names no task; the agent stated its reading in its report.

### FACT-067: The owner drops TASK-078's criterion on refused Reports, 2026-12-12
- status: current
- source: Prez, "go ahead", in the agent session of 2026-12-12, answering a report
  that listed four points: drop that criterion or overturn TASK-044's rule; clear the
  second Colima machine's data and rerun EXP-005; fix the lost notification
  preference; the load script's limits
- retrieved: 2026-12-12
- confidence: high
- note: The first reply chose nothing between dropping and overturning, and the agent
  read it as dropping. Asked to confirm or overturn that reading, the owner answered
  "confirmed" on 2026-12-13. The criterion's text is in PROG-100.

### FACT-068: The hosts of the four browser vendors' web push services
- status: current
- source: vendor pages read by a fetching agent: Mozilla's autopush documentation
  (https://mozilla-services.github.io/autopush-rs/); Microsoft's firewall allow-list
  for notifications
  (https://learn.microsoft.com/en-us/windows/apps/design/shell/tiles-and-notifications/firewall-allowlist-config)
  and its Edge push guide; WebKit's "Meet Web Push"
  (https://webkit.org/blog/12945/meet-web-push/); Chrome's "Web Push Interoperability
  Wins" (https://developer.chrome.com/blog/web-push-interop-wins)
- retrieved: 2026-12-12 (Mozilla, Microsoft) and 2026-12-13 (Apple, Google)
- confidence: medium
- note:
  - Mozilla: `updates.push.services.mozilla.com`. Microsoft: `*.notify.windows.com`.
  - Apple: WebKit writes "be sure to allow URLs from any subdomain of push.apple.com".
    Apple's own developer page returned only its title to the agent.
  - Google: Chrome's page writes "if the origin is `fcm.googleapis.com`, it's
    working", with the example `https://fcm.googleapis.com/fcm/send/...`. It also
    names an older form on `android.googleapis.com`, which the Keep does not list.
  - No page claims to list every host a vendor uses. A host can replace the list with
    `KEEP_PUSH_HOSTS`. No real browser has registered against the list yet.

### FACT-069: What the mobile shell's plugins write to the device log
- status: current
- source: the installed packages in `apps/mobile/node_modules`: `@capacitor/android`
  and `@capacitor/ios` 8.3.7 (CapConfig.java, Logger.java, MessageHandler.java,
  CAPInstanceDescriptor.swift), `@capacitor/cli` 8.3.7 (declarations.d.ts),
  `@capacitor-community/sqlite` 8.1.1 (android and ios sources)
- retrieved: 2026-12-13
- confidence: medium
- note:
  - Capacitor's `loggingBehavior` defaults to `debug`: its own logger, and the
    console lines the bridge forwards, write nothing in a release build. Its bridge
    logs the plugin and method of a call, not the arguments.
  - The SQLite plugin does not use that logger. It calls `android.util.Log` 72 times
    and Swift's `print` 75 times with no check of the build, among them the database
    path and SQLite error messages. No call that prints a statement's values was
    found by grep; error messages were not traced to their text.
  - Read from source only. No release build was made or its log read.

### FACT-070: The owner's answers of 2026-12-13
- status: current
- source: Prez, in the agent session of 2026-12-13, answering the agent's list of open
  points: "q40 yes / 39 > go with recommendation / threat go with reocmm / 72
  apporved / 76 go with recomm / draft adr"
- retrieved: 2026-12-13
- confidence: medium
- note:
  - Q-040: an admission notifies the admitted member. Recorded as ADR-030; the rule in
    it is the architect's.
  - Q-039: read as its stated default. The owner is the controller for the pilot and
    the project acts as if an impact assessment is required. The legal basis, a prior
    consultation and the notice's wording were not answered and still need a lawyer.
  - DOC-017: read as reviewed and accepted as written, its risk table and task list
    included.
  - TASK-072: the Capacitor push plugin is approved. Its version is to be checked
    against its documentation and recorded before it is added.
  - TASK-076: the agent had recommended no second provider, so this answer chose
    nothing. Asked again in the agent's report of 2026-12-13.
  - ADRs for TASK-073, TASK-074, TASK-075 and TASK-077 are to be drafted as proposals.

### FACT-071: The Capacitor push plugin's line for Capacitor 8 is 8.1.3
- status: current
- source: the npm registry, `npm view @capacitor/push-notifications` (version,
  dist-tags, peerDependencies)
- retrieved: 2026-12-13
- confidence: medium
- note: `latest` is 9.0.2 and needs `@capacitor/core` 9 or later. The tag `latest-8`
  is 8.1.3; the mobile shells are on Capacitor 8.3.7. The plugin's documentation and
  its peer range for 8.1.3 were not read: do that before adding it (TASK-072).

### FACT-072: The owner accepts ADR-031 to ADR-034 and the backup recommendation, 2026-12-13
- status: current
- source: Prez, "push, adrs accepted, go with recommendation, next tasks", in the agent
  session of 2026-12-13, answering a report that asked: accept ADR-031 to ADR-034 or
  change them; which second backup provider, with the recommendation "any
  S3-compatible bucket at a different company from the Keep's host", needing a copy
  tool in the backup image and credentials from the owner; whether to push
- retrieved: 2026-12-13
- confidence: medium
- note: Read as: the four ADRs are accepted as written, their open points settled as
  each proposed (the report had named ADR-034's three); TASK-076 copies backups to an
  S3-compatible bucket, with a copy tool allowed in the backup image. The owner named
  no provider and gave no credentials, and did not say where the payload key file or
  the Order key's copies will live: those stay with the owner.

### FACT-073: What sealing costs a pull, 2026-12-13
- status: current
- source: `pnpm --filter @gallants/keep run seal:cost`, three runs on the build
  machine at the commit that adds it
- retrieved: 2026-12-13
- confidence: medium (in process, one machine; cloud cores are likely slower)
- note: 2,400 restricted Reports, the size of the load script's Circle: sealing all
  took 24 to 30 ms and opening all 18 to 19 ms, about 8 microseconds a payload. A
  stored body grows from 909 to 1,089 bytes on average. Against FACT-036, where
  verifying 2,000 signatures takes 849 ms on 4 threads, the cost does not change the
  sizing. The load script itself writes `circle` Reports, which are not sealed, so it
  cannot measure this.

### FACT-074: What the site's policy needs from the app and its library, 2026-12-13
- status: current
- source: the built app served under the headers of `infra/keep/headers.caddy` in
  headless Chromium, with a listener for policy refusals; Astryx 0.7.19's
  `dist/theme/defineTheme.js` and `dist/Layer/layerSlideRules.js`; `pnpm exec astryx
  docs cli/api/functions/theme-build`
- retrieved: 2026-12-13
- confidence: high for Chromium; not tried in Firefox or Safari
- note: With `style-src 'self'`, three `<style>` elements were refused: two from an
  unbuilt theme, one with the library's layer rules. A theme compiled with
  `themeBuild()` from `@astryxdesign/cli/api` only sets an attribute. The layer rules
  are static and the library adds them only when no element with the id
  `astryx-layer-slide-rules` exists, so a linked file under that id replaces them;
  this rests on the library's internals and the evidence run fails if they change.
  Without `'wasm-unsafe-eval'` Chromium refuses to compile SQLite's WebAssembly
  ("violates the following Content Security policy directive"), so it stays.

### FACT-075: The owner accepts ADR-035 and ADR-036 and sets this round's rule, 2026-12-13
- status: current
- source: Prez, "acceptted / payload > go with recoom / bucket > go with recomm / push
  and go with all aoteher task that you can go in this go without stopping / ignore
  gates > that's my rule on this round only", in the agent session of 2026-12-13,
  answering a report that asked: accept or reject ADR-035 and ADR-036; where the
  payload key's copy will live; the bucket provider and its credentials; whether to push
- retrieved: 2026-12-13
- confidence: medium
- note: Read as: ADR-035 and ADR-036 are accepted as written, open points as proposed.
  The payload key file lives beside the stack and its copy is kept off the host with
  the `age` secret, as DOC-018 says. The off-site copy goes to any S3-compatible bucket
  at another company than the Keep's host; no provider was named and no credentials
  were given, so TASK-076 is built against settings and shown with a stand-in bucket.
  "Ignore gates", for this round only, is the agent's reading: work goes on without
  stopping for sign-off, and a task may be built although the task it depends on is
  open. Tests are still run, and the memory tool still keeps a task open behind an
  open dependency.


### FACT-076: rclone 1.76.1 copies to any S3-compatible bucket from settings alone
- status: current
- source: https://github.com/rclone/rclone/releases/latest ; the tag's `go.mod` ;
  https://rclone.org/docs/ ; https://rclone.org/s3/ ;
  https://rclone.org/commands/rclone_copy/ ; https://rclone.org/commands/rclone_delete/ ;
  https://rclone.org/install/ ; and the drill `test:offsite` in this repository
- retrieved: 2026-12-13
- confidence: high
- note: The latest stable release is v1.76.1 of 2026-12-09; it needs Go 1.26 or newer
  and installs with `go install github.com/rclone/rclone@<tag>`, so the backup image
  builds it as it builds `age`. A remote is defined by environment variables alone
  (`RCLONE_CONFIG_<NAME>_TYPE=s3` and one variable per option): `provider` (`Other` for
  any S3-compatible store), `endpoint`, `region`, `access_key_id`, `secret_access_key`;
  `force_path_style` is true by default; `no_check_bucket` is for keys that may not
  create a bucket. `copy` does not delete at the destination; `delete` removes files
  and leaves the bucket. Measured here: `delete --min-age 30d` removed a file whose
  time was 40 days old and left today's, against Garage 2.6.0 (the drill).

### FACT-077: The owner leaves Q-042 to the agent's judgment, 2026-12-13
- status: current
- source: Prez, "You decide best judgment urs / go head", in the agent session of
  2026-12-13, answering a report that asked for an answer to Q-042, a bucket and its
  credentials, the real Order's key, and whether to push nine commits
- retrieved: 2026-12-13
- confidence: medium
- note: Read as: Q-042 is decided by the agent, and the commits are pushed. Decided
  as built: account deletion redacts the member's own words, the list of ADR-034's
  decision 2 (`leavesWithAccount`), and not what the member signed for others while
  holding a role, since decision 4 keeps help under way going. A member's flags and
  Quest or Muster proposals stay under their key. Each device is deleted on that
  device; a second one drops the payloads at its next sync. The bucket with its
  credentials and the real Order's key cannot be decided by an agent: they need
  an account at a provider and a key only the owner may hold.

### FACT-078: The owner waives the gates and asks for the open features, 2026-12-13
- status: current
- source: Prez, "go ahead with what u can open features and u have persmission to skip
  gates / finish what in orighnal plan and see what else can be added as per features
  for mvp", in the agent session of 2026-12-13
- retrieved: 2026-12-13
- confidence: medium
- note: Read as: TASK-012, the architecture gate, is waived and no longer holds a
  task; work that the plan or a task's note names as not built may be built without a
  further word; the placeholder Calls may go. Not read as: a criterion that needs a
  device, a server or the owner's key counts as met. A task stays open while a
  criterion of its own, or of a task it depends on, is unmet.

### FACT-079: The owner has the pending work committed and asks for the distance filter, 2026-12-13
- status: current
- source: Prez, "Go ahead filter by travel ojk / commit / continue with build / you have
  approval to skip gates", in the agent session of 2026-12-13, answering a report that
  TASK-085 and TASK-086 were uncommitted because a browser speed test timed out on a
  loaded machine
- retrieved: 2026-12-13
- confidence: medium
- note: Read as: TASK-085 and TASK-086 are committed although `pnpm run test` was not
  green in one run, with what failed written in the progress log; a Marshal's filter
  by distance in the dispatch console is wanted. The agent had told the owner that
  FACT-058 ruled a radius out; FACT-058 is about the Quest search only, and stands.

