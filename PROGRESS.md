---
id: DOC-004
type: progress
status: active
owner: prez
date: 2026-12-05
summary: Append-only log of what was done and what was verified. Newest last. Older entries are archived automatically.
tags: [area/process]
related: [DOC-003, DOC-008]
---

# Progress

Append one entry per piece of meaningful work. Say what was verified and how, and what was
not. Refer to other material by ID only.

## PROG-001 (2026-12-05) Memory structure and tooling created

Task: TASK-001. Agent: Fable 5.2 (architect).

Done: created the instruction, state, handoff, task, progress, constitution, glossary,
rules, tags, facts, questions and MCP proposal files, and the memory tool with validate,
index, search, task, next-id, archive and closeout commands.

Verified: `python3 -m unittest discover -s tools/tests` ran 8 tests, all passed.
`python3 tools/gmem.py closeout` reported 0 errors and 0 warnings on this repository.
`python3 tools/gmem.py task TASK-008` printed the task with its dependencies and the
requirements and decisions to read, with file and line references.

Not verified: behavior on Windows; behavior inside a Git repository with continuous
checks (TASK-004). No MCP server exists; DOC-012 is a proposal only.

## PROG-002 (2026-12-05) Specification, decisions and first plan written

Task: TASK-002. Agent: Fable 5.2 (architect).

Done: 17 specifications (SPEC-001 to SPEC-017) with 143 requirements and 29 verification
scenarios; 14 decision records (ADR-001 to ADR-014); PLAN-001 with six experiments; 24
tasks; 11 open questions; 10 facts.

Verified: Astryx license, React and StyleX requirements, beta status and absence of
stated React Native support were read from its site and repository README on 2026-12-05
and recorded as FACT-001 to FACT-004. Strict validation passes: every referenced ID
resolves, every link resolves, tags are controlled, task dependencies are acyclic.

Not verified: nothing in the specification is built or tested. Every ADR except ADR-001
and ADR-012 is a proposal. The comparison of existing networks in ADR-010 is the
architect's understanding and is marked as unverified there. Two Astryx facts rest on a
secondary source (FACT-006, FACT-007).

## PROG-003 (2026-12-05) Local Git repository and pre-commit check created

Task: TASK-004. Agent: Fable 5.2 (architect).

Done: on the owner's instruction, initialised a Git repository in the project folder on
branch `main`. First commit 5de32d4 holds the 51 files of TASK-001 and TASK-002 unchanged.
Added `.gitignore`, and `.githooks/pre-commit`, which runs
`python3 tools/gmem.py validate --strict` and `python3 -m unittest discover -s tools/tests`.
Set `core.hooksPath` to `.githooks` in this clone. FACT-009 superseded by FACT-011.

Verified: the hook run by hand printed "0 error(s), 0 warning(s)" and "Ran 8 tests ... OK",
exit 0. A commit that staged a Markdown file without front matter under `docs/` was
rejected: the hook printed 2 errors (front-matter, stale-index), `git commit` exited 1 and
the history stayed at one commit. The probe file was then removed.

Not verified: no remote exists, so nothing checks changes on a server (Q-010). The hook
can be skipped with `--no-verify` and is inactive in a clone until `core.hooksPath` is set.
It checks the working tree, not the staged content.

## PROG-004 (2026-12-05) Monorepo scaffolded

Task: TASK-005. Agent: Fable 5.2 (architect).

Done: pnpm workspace with the SPEC-002 layout (`apps/web`, `apps/mobile`, `apps/keep`,
`packages/protocol`, `packages/store`, `packages/ui`, `packages/i18n`, `infra/`). Root
`tsconfig.json` and `biome.json`. One placeholder function in `packages/protocol`, imported
and tested from `apps/web` and `apps/keep`. Toolchain choices proposed as ADR-015; versions
recorded as FACT-012.

Verified: `pnpm run check` ran Biome (14 files, no findings), `tsc --noEmit` (no errors)
and Vitest ("Test Files 2 passed (2)", "Tests 2 passed (2)"), exit 0. With a probe test
holding a type error and a failing assertion, the type check exited 1 (TS2322), the tests
exited 1 (1 failed, 2 passed) and `pnpm run check` exited 1. With a badly formatted probe
file the lint step exited 1. Both probes were removed and the check passed again.

Not verified: the tools' documentation sites were not read (see FACT-012). Nothing runs
in a browser or on a Keep yet; `apps/mobile`, `packages/store`, `packages/ui` and
`packages/i18n` are manifests only and `infra/` is empty. The pre-commit hook does not run
`pnpm run check`.
