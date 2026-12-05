---
id: DOC-013
type: reference
status: active
owner: prez
date: 2026-12-05
summary: Entry point for humans. Explains what Gallants is and how the repository memory is laid out.
tags: [area/product, area/memory]
related: [DOC-001, DOC-002, SPEC-001]
---

# Gallants

A social network for helping, built on a knightly convention: Gallants (members) join
Circles, answer Calls for Aid, and take on Quests. Offline-first, and designed to become a
decentralized network that cannot be shut down.

Status: specification written, no product code yet. See [PROJECT_STATE.md](PROJECT_STATE.md).

## Layout

| Path | What it holds |
|---|---|
| [AGENTS.md](AGENTS.md) | Working rules for all agents. `CLAUDE.md` imports it. |
| [PROJECT_STATE.md](PROJECT_STATE.md) | Where the project is now (short). |
| [HANDOFF.md](HANDOFF.md) | The next concrete action. |
| [TASKS.md](TASKS.md) | Tasks, dependencies, acceptance criteria, status. |
| [PROGRESS.md](PROGRESS.md) | What happened and what was verified. |
| [docs/constitution.md](docs/constitution.md) | Principles. |
| [docs/glossary.md](docs/glossary.md) | The knightly vocabulary and its code names. |
| `docs/specs/` | Intended behavior, as numbered requirements. |
| `docs/adr/` | Decisions with rationale. |
| [docs/plans/PLAN-001-first-implementation-plan.md](docs/plans/PLAN-001-first-implementation-plan.md) | The first work plan and its experiments. |
| `docs/memory/` | Memory rules, tags, facts, questions, generated index. |
| `docs/archive/` | Old material moved out by the tool. Searchable, not loaded by default. |
| `tools/gmem.py` | Search, index, validate and archive the memory. |

## Commands

```
python3 tools/gmem.py validate            # check the memory
python3 tools/gmem.py search --tag area/dispatch
python3 tools/gmem.py search --id REQ-085
python3 tools/gmem.py task TASK-008       # context for one task
python3 tools/gmem.py closeout            # archive + index + strict validate
python3 -m unittest discover -s tools/tests -v
git config core.hooksPath .githooks       # once per clone: check every commit
pnpm install                              # once per clone: install the toolchain
pnpm exec playwright install chromium webkit   # once per machine: test browsers
pnpm run check                            # lint, type check and tests
```
