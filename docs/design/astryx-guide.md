---
id: DOC-015
type: reference
status: active
owner: architect
date: 2026-12-05
summary: The Astryx agent guide for version 0.7.19, kept here instead of in AGENTS.md as REQ-140 requires, with how it was produced.
tags: [area/design, area/web, phase/r0]
related: [REQ-139, REQ-140, ADR-001, EXP-001, TASK-006]
---

# Astryx guide (0.7.19)

`astryx init` writes the block below into `AGENTS.md` and `CLAUDE.md`. Under REQ-140 it
lives here instead, and `AGENTS.md` stays the single instruction file. Read it before
writing interface code in `apps/web` or `packages/ui`.

How it was produced on 2026-12-05 (TASK-006): `init` was not run. The block was rendered
by calling the CLI's own `renderAgentDocsBlock` from
`@astryxdesign/cli/foundation/agent-docs/agent-docs.mjs` with `apps/web` as the target
folder and printing the result, which writes no file. Regenerate it the same way after an
Astryx upgrade (REQ-139).

How this project applies it:

- Use `pnpm exec astryx` from `apps/web`; it prints "not set up yet" because no agent
  file carries the block. That nudge is expected; do not run `init`.
- The templates `astryx build` suggests use StyleX and `@heroicons/react`, which this
  project has not adopted. Screens are composed from components directly.
- `pnpm exec astryx doctor --built .` in `apps/web` checks the source for raw elements and
  custom styling; `--built dist` checks the build. Both passed for TASK-006.
- The hosted documentation server is `https://astryx.atmeta.com/mcp` (FACT-006).

```text
<!-- ASTRYX:START -->
Astryx v0.7.19 · 174 components
CLI: run every command as `pnpm exec astryx <cmd>` (shown below as `astryx ...`).

SETUP (once, in app entry e.g. main.tsx) — without these, components render unstyled:
  import "@astryxdesign/core/reset.css";
  import "@astryxdesign/core/astryx.css";

WORKFLOW — start every page from a template, never from scratch:
1. `astryx build "<idea>"` — names the template to scaffold from and the parts it lacks.
2. `astryx template <name> <path>` — scaffold it; keep its frame, gap and padding; replace the content.
3. `astryx component <Name>` to read props before using one; `astryx template <Block>` prints a block example to read for a part it lacks. Astryx names differ from other libraries: buttons, badges, tokens and tabs take their text in `label` (Text, Heading and Link take children), booleans start with `is` or `has` (`isOpen`, `isDisabled`), and every input takes `value` and `onChange`.
Changing an existing page? Keep it: skip step 2 and add components inside its sections; read a block example when it helps.
Before you deliver a build, run `astryx doctor --built <dir>`; don't deliver it if it fails.
When asked to share a page as one file, run `astryx experimental export <page.tsx>`: the file opens anywhere and its controls work; `--reverse` gets the source back.

RULES:
- No <div> — components handle all layout and spacing.
- Read `astryx docs layout` before changing a template's frame.
- Dense data = rows (Table, List/Item), not Card-wrapped lists. Badge = counts only.
- Style with component props first, then tokens (var(--color-*|--spacing-*|--radius-*)). No raw hex/px. No StyleX/Tailwind compiler here — don't use xstyle/utility classes directly. Some templates use StyleX and need a compiler plugin; see `astryx docs styling-overview`.
- Palettes and custom colors go through the theme, never :root overrides; so does a denser or roomier app, never gap and padding changes page by page. A change to one kind of part (the sidebar, its selected item, the gaps in a form) is a theme change too, not props on one page. Run `astryx theme add <slug>` to import; in code, extend an imported theme to customize it; `theme eject <slug>` only forks source. See `astryx docs theme`.
- SELF-CHECK: re-read the file; replace any raw <div>/<span>, imported .css/@apply, or hardcoded #hex/px with the component or a token.

`astryx help` lists every command. Key ones beyond the workflow:
  search "<query>"   find any component / hook / doc / template
  discover <words>   integrations you could add
  docs <topic>       getting-started, principles, tokens, theme … (`astryx docs` lists all)
  docs cli           commands and API reference
  docs authoring     build an integration package, and every field it holds
  upgrade --from <old version> --apply   run after a dependency bump
To remove this block, run `astryx init --remove-agents`, which removes it from the agent files at the project root and in the folder you run it in; from any other file it leaves, delete everything from ASTRYX:START to ASTRYX:END.
<!-- ASTRYX:END -->
```
