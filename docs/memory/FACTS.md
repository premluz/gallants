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

### FACT-006: Astryx is reported to offer an MCP endpoint for agents
- status: current
- source: https://infoq.com/news/2026/09/meta-astryx-design-system
- retrieved: 2026-12-05
- confidence: low
- note: Secondary source. The README mentions the CLI and `astryx docs` but not MCP. Verify
  in TASK-006 before relying on it.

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

### FACT-010: The Astryx repository is linked from its site as github.com/meta/astryx
- status: current
- source: https://astryx.atmeta.com/
- retrieved: 2026-12-05
- confidence: medium
- note: Search results also show the path facebook/astryx. Confirm the canonical location
  and package scope in TASK-006.

### FACT-011: The project is a local Git repository in the project folder, with no remote
- status: current
- source: Owner instruction of 2026-12-05 to set up Git; `git log --oneline` and
  `git remote -v` run in the project root
- retrieved: 2026-12-05
- confidence: high
- note: Supersedes FACT-009. Branch `main`. The first commit holds the structure of
  TASK-001 and TASK-002 unchanged. No remote is configured; hosting is still Q-010. The
  check in `.githooks/pre-commit` runs only in a clone where `core.hooksPath` is set.
