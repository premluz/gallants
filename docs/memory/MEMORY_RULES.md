---
id: DOC-008
type: rules
status: active
owner: prez
date: 2026-12-05
summary: How project memory is structured, tagged, validated, kept small and auto-archived. The contract gmem.py enforces.
tags: [area/memory, area/process]
related: [DOC-001, DOC-009, DOC-012, ADR-012]
---

# Memory rules

Project memory is the set of Markdown files in the repository root and under `docs/`. It
exists so that any agent can resume work accurately, find the relevant decisions, and leave
useful memory for the next session. The decision to work this way is ADR-012.

## 1. Document types

| Type | Home | Purpose |
|---|---|---|
| `instructions` | `AGENTS.md` | Working rules |
| `constitution` | `docs/constitution.md` | Principles |
| `state` | `PROJECT_STATE.md` | Where we are now |
| `handoff` | `HANDOFF.md` | Next concrete action |
| `tasks` | `TASKS.md` | Task status, dependencies, acceptance criteria |
| `progress` | `PROGRESS.md` | What happened and what was verified |
| `spec` | `docs/specs/` | Requirements |
| `adr` | `docs/adr/` | Decisions |
| `plan` | `docs/plans/` | Work plans and experiments |
| `facts` | `docs/memory/FACTS.md` | Verified findings with provenance |
| `questions` | `docs/memory/QUESTIONS.md` | Open questions |
| `rules`, `reference`, `proposal` | `docs/` | Supporting material |
| `archive`, `index` | `docs/archive/`, `docs/memory/` | Written by the tool only |

## 2. Front matter

Every file except `CLAUDE.md` starts with:

```
---
id: SPEC-004
type: spec
status: proposed
owner: architect
date: 2026-12-05
updated: 2026-12-09
summary: One sentence, at most 200 characters, that lets an agent decide whether to open the file.
tags: [area/identity, phase/r1]
related: [ADR-003, SPEC-003]
---
```

`updated` is optional. Statuses: `draft`, `proposed`, `accepted`, `active`, `superseded`,
`rejected`, `archived`, `generated`. Specs and ADRs start as `proposed` and become
`accepted` when the owner accepts them. Living files (state, tasks, rules) are `active`.

## 3. Stable IDs

| Prefix | Meaning | Defined in |
|---|---|---|
| `PRIN` | Principle | constitution |
| `SPEC` | Specification document | spec front matter |
| `REQ` | Requirement | a heading inside a spec |
| `TEST` | Verification scenario | SPEC-017 |
| `ADR` | Decision record | ADR front matter |
| `PLAN`, `EXP` | Plan, experiment | plan files |
| `TASK` | Task | `TASKS.md` |
| `PROG` | Progress entry | `PROGRESS.md` |
| `FACT` | Verified finding | `FACTS.md` |
| `Q` | Open question | `QUESTIONS.md` |
| `DOC` | Any other document | front matter |

An ID is defined exactly once, either as a front matter `id` or as the first token of a
heading. IDs are never reused, renumbered or deleted. Titles and filenames may change; the
ID does not. Get the next free number with `gmem.py next-id`.

## 4. Entry formats the tool parses

Task, in `TASKS.md`:

```
### TASK-011: Short title
- status: todo            (todo, in_progress, blocked, done, cancelled)
- phase: r0
- owner: unassigned
- depends: TASK-008, TASK-005     (or none)
- implements: REQ-103, ADR-013, EXP-006
- acceptance:
  - [ ] An observable result, with the evidence that will prove it
- evidence: PROG-007       (required when done)
- completed: 2026-12-20    (required when done)
```

Progress entry, appended at the end of `PROGRESS.md`:

```
## PROG-007 (2026-12-20) Short title

Task: TASK-011. What was done. What was verified, with the command and its result.
What was not verified.
```

Question and fact blocks use `### Q-003: ...` and `### FACT-004: ...` headings followed by
`- key: value` lines, as shown in those files.

## 5. Keeping memory small: budgets and automatic archiving

The core every session carries forward is: `AGENTS.md`, `PROJECT_STATE.md`, `HANDOFF.md`,
the open tasks, and the newest progress entries. Everything else is reached by ID, link or
search. The budgets below keep that core small. `gmem.py closeout` applies them at the end
of every session; nobody archives by hand.

| File | Budget | When exceeded |
|---|---|---|
| `AGENTS.md` | 200 lines | Validation error. Move detail to rules or specs. |
| `PROJECT_STATE.md` | 100 lines | Validation error. Move detail to specs, ADRs or tasks. |
| `HANDOFF.md` | 60 lines | Validation error. It is rewritten, not appended to. |
| `PROGRESS.md` | 15 newest entries | Older entries move to `docs/archive/progress/`, one file per month. |
| `TASKS.md` | all open tasks, 10 newest finished | Older finished tasks move to `docs/archive/tasks/`, one file per year. |
| `QUESTIONS.md` | all open, 5 newest answered | Older answered questions move to `docs/archive/questions/`. |
| `FACTS.md` | current facts only | Superseded or retracted facts move to `docs/archive/facts/`. |

Rules that make archiving safe:

1. Before a question is marked `answered`, its answer must live in an ADR, a fact or a spec,
   and the question names that ID. The archive then loses nothing.
2. Before a fact is marked `superseded`, the new fact exists and names the old one.
3. Progress entries are self-contained and refer to other material by ID only, never by
   relative link, so they still read correctly from the archive.
4. Superseded ADRs stay in `docs/adr/` with status `superseded`. They are one small file
   each and are only opened on demand, so they do not bloat the core. The generated index
   lists them with their status.
5. `PROJECT_STATE.md` lists decisions in force by ID only. The one-line text of every
   decision is in the generated decision register in INDEX.md.
6. At a phase change, run `gmem.py closeout --snapshot`. It copies the state file to
   `docs/archive/state/` before the state is rewritten for the new phase.
7. Archive files are append-only and written only by the tool.

## 6. Validation and freshness

`python3 tools/gmem.py validate` checks:

- required files exist and `CLAUDE.md` imports `AGENTS.md`;
- front matter fields, types, statuses, dates and controlled tags;
- every ID is defined once and every referenced ID resolves;
- relative links resolve;
- tasks have a valid status and acceptance criteria, dependencies exist and have no cycles,
  finished tasks have evidence and checked criteria and finished dependencies;
- line and entry budgets;
- freshness: `PROJECT_STATE.md` and `HANDOFF.md` are not older than the newest progress
  entry, and the catalog in `index.json` matches the SHA-256 hash of every file.

`--strict` turns warnings into errors. `closeout` always validates strictly. Eight
behavioral tests in `tools/tests/test_gmem.py` verify this behavior.

## 7. Boundaries

- Project memory describes the project. It never contains content created by users of the
  Gallants product, and it never contains real personal data.
- Memory outside the repository (for example an assistant's own notes) may hold pointers
  and owner preferences only. The repository is authoritative.
- The files work with ordinary filesystem tools. The MCP access layer in DOC-012 is a
  proposal and is not installed.
