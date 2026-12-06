---
id: ADR-015
type: adr
status: accepted
owner: architect
date: 2026-12-05
summary: Pnpm workspaces, TypeScript checked from one root config, Vitest and Biome, with packages consumed as TypeScript source.
tags: [area/architecture, area/process, phase/r0]
related: [ADR-004, SPEC-002, TASK-005, FACT-012]
---

# ADR-015: Workspace toolchain

## Status

Accepted by the owner on 2026-12-06 (FACT-038), before the TASK-012 gate reviewed the
experiment evidence. The status before acceptance, kept for the record:

Proposed by the architect while scaffolding the monorepo (TASK-005). Awaiting the owner
(Q-007). The r0 experiments run on it and may overturn it.

## Context

ADR-004 proposes one TypeScript monorepo. SPEC-002 gives its layout but names no package
manager, test runner or linter. TASK-005 needs lint, type check and tests behind one
command, with pinned versions.

## Decision

1. Package manager: pnpm workspaces over `apps/*` and `packages/*`. The lockfile and the
   `packageManager` field pin every version. No second package manager.
2. Type check: one root `tsconfig.json`, `tsc --noEmit`, strict options on, module
   resolution `nodenext`, erasable syntax only. Relative imports carry the `.ts` extension.
3. Tests: Vitest, test files next to the code as `*.test.ts`, no configuration file until
   one is needed.
4. Lint and format: Biome, one tool for both. Project memory (Markdown, `docs/`, `tools/`)
   is excluded; the memory tool owns it.
5. Workspace packages export their TypeScript source directly (`exports` points at
   `src/index.ts`). There is no build step between packages.
6. One command runs everything: `pnpm run check`.
7. Added in TASK-008: the same Vitest run executes the `packages/protocol` tests in
   headless Chromium and WebKit through Playwright (FACT-014), because the core must
   behave identically in every runtime (REQ-011).

## Options considered

- npm or Yarn workspaces: both work. pnpm was already installed, is strict about undeclared
  dependencies, and keeps one content-addressed store.
- ESLint with typescript-eslint and Prettier: the most widely used pair, but several
  packages and two configurations where Biome is one of each.
- The Node.js built-in test runner: no dependency, but EXP-003 must run the same property
  tests in a browser and a web view, which Vitest is built to do.
- Building each package to JavaScript with project references: needed only when something
  consumes the packages outside this workspace.

## Rationale

The fewest tools that satisfy TASK-005, each replaceable without touching product code.
Source exports and erasable syntax keep the protocol core loadable unchanged by a bundler
and by Node.js (REQ-011).

## Consequences

- `apps/web` will need browser and JSX compiler settings that the Keep must not have.
  Split the root configuration per package when TASK-006 hits that, not before.
- Whether the Keep runs TypeScript directly or from a build is undecided; EXP-004 settles
  it.
- Biome and Vitest move fast. Upgrades follow the dependency rule in DOC-001: check the
  documentation, record a fact.

## Validation

TASK-006 and TASK-008 use this toolchain for real code. Revisit if either needs a second
linter, a second test runner or a build step between packages.
