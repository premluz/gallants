---
id: DOC-001
type: instructions
status: active
owner: prez
date: 2026-12-05
summary: Working rules for every agent (Anthropic and OpenAI) on Gallants. Read first, then PROJECT_STATE.md.
tags: [area/process, area/memory]
related: [DOC-002, DOC-005, DOC-006, DOC-008]
---

# Gallants: agent instructions

Gallants is a social network for helping. Members ("Gallants") register with skills, join
local Circles, and are dispatched to people who need help. It must work offline and must be
able to grow into a decentralized network that cannot be shut down.

This file is the single instruction set. `CLAUDE.md` only imports it. Never add rules to
`CLAUDE.md`; change this file.

## 1. Start of every session

Load context progressively. Do not read the whole specification.

1. Read [PROJECT_STATE.md](PROJECT_STATE.md): where the project is now.
2. Read [HANDOFF.md](HANDOFF.md): the next concrete action.
3. Run `python3 tools/gmem.py task <TASK-ID>` for the task you are taking. It prints the
   task, its dependencies, and the exact requirements and decisions to read, with file and
   line references.
4. Follow those references. For anything else, search instead of browsing:
   `python3 tools/gmem.py search --tag area/identity --type spec` or
   `python3 tools/gmem.py search --id <ID>`.
5. Mark the task `in_progress` in [TASKS.md](TASKS.md) before changing anything.

## 2. One authoritative home per kind of information

| Information | Home | Never duplicate it in |
|---|---|---|
| Principles | [docs/constitution.md](docs/constitution.md) | specs, ADRs |
| Intended behavior (requirements) | `docs/specs/` | tasks, state |
| Decisions and rationale | `docs/adr/` | specs (specs link to the ADR) |
| Task status and acceptance criteria | [TASKS.md](TASKS.md) | state, handoff, progress |
| Where we are now | [PROJECT_STATE.md](PROJECT_STATE.md) | progress |
| What happened and what was verified | [PROGRESS.md](PROGRESS.md) | state |
| The next concrete action | [HANDOFF.md](HANDOFF.md) | state |
| Verified facts with provenance | [docs/memory/FACTS.md](docs/memory/FACTS.md) | anywhere |
| Open questions | [docs/memory/QUESTIONS.md](docs/memory/QUESTIONS.md) | anywhere |
| Vocabulary (knightly convention) | [docs/glossary.md](docs/glossary.md) | specs |
| Memory rules, budgets, archiving | [docs/memory/MEMORY_RULES.md](docs/memory/MEMORY_RULES.md) | here |

If two files disagree, the home wins and the other file is a bug: fix it in the same change.
Reference other material by stable ID, not by copying it.

## 3. Requirements, proposals and facts are different things

- A requirement says what the product must do. It does not say the product does it.
- An ADR with status `proposed` is not a decision. Only `accepted` ADRs bind implementation.
  The owner (Prez) accepts ADRs. Agents may propose and may run spike tasks under a proposed
  ADR; feature work in phase r1 and later needs the ADR accepted.
- A fact needs provenance: a source, a retrieval date and a confidence. No source, no fact:
  write it as a question instead.
- Never describe a capability as existing unless a progress entry shows it was demonstrated.
- Decisions are never edited away. Supersede an ADR with a new ADR and link both ways.

## 4. Done means demonstrated

A task is `done` only when every acceptance criterion is checked and a progress entry records
the evidence: the command run, the test output, the screenshot or the measured value. "The
code is written" is not evidence. If a criterion cannot be met, leave the task open and say
why in the handoff.

## 5. End of every session (the maintenance habit)

After meaningful work, in this order:

1. Update the task in `TASKS.md` (status, checked criteria, evidence ID).
2. Append one entry to `PROGRESS.md`: what was done, what was verified and how.
3. If the next action changed, rewrite `HANDOFF.md`. If the phase, risks or active work
   changed, edit `PROJECT_STATE.md`. Bump their `updated` dates.
4. Run `python3 tools/gmem.py closeout`. It archives old material, rebuilds the index and
   validates strictly. Fix every error before you stop.

Persistence comes from these updates. A session that skips them did not happen as far as
the next agent can tell.

## 6. Writing memory

- Every Markdown file under the root and `docs/` starts with front matter: `id`, `type`,
  `status`, `owner`, `date`, `summary`, `tags`, `related`. Tags come only from
  [docs/memory/TAGS.md](docs/memory/TAGS.md).
- Get new IDs with `python3 tools/gmem.py next-id REQ` (or another prefix). IDs are never
  reused or renumbered. Gaps are normal.
- An ID inside backticks or a code block is an example and is ignored by the tools. Write
  real references as plain text.
- Keep `PROJECT_STATE.md`, `HANDOFF.md` and this file inside their line budgets. Detail
  belongs in specs and ADRs. The tool rejects files over budget.
- Do not hand-edit `docs/memory/INDEX.md`, `docs/memory/index.json` or anything in
  `docs/archive/`.

## 7. Product and engineering rules

- Vocabulary: use the knightly terms from the glossary in the interface and in documents.
  Use the plain code names from the same glossary in identifiers, schemas and APIs.
- Interface: Astryx components and tokens only (ADR-001). No second component library. No
  hand-rolled component where Astryx has one.
- Security: no custom cryptographic primitives. Use audited libraries and record the choice
  in an ADR.
- Privacy: no real personal data in the repository, tests, fixtures, logs or memory files.
  Project memory is about the project, never about users of the product.
- Libraries move fast. Before adopting or upgrading a dependency, check its current
  documentation and record what you verified as a fact with a date.
- Every user-facing flow must state what happens offline (PRIN-002).

## 8. Who does what

- Architecture work (specs, ADRs, protocol, security and privacy review, decision gates) is
  done by Fable 5.2, as instructed by the owner on 2026-12-05 (FACT-008).
- Implementation tasks are done by Opus or Fable agents. Any agent that follows this file
  may take a task.
- The owner decides scope, accepts ADRs and answers questions in `QUESTIONS.md`.

## 9. When you are stuck

Do not guess silently. Add a question to `QUESTIONS.md`, state the default you are taking,
continue with work that does not depend on the answer, and name the question in the handoff.
