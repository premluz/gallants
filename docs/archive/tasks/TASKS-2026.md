---
id: ARC-TASKS-2026
type: archive
status: archived
owner: gmem
date: 2026-12-07
summary: Archived tasks for 2026. Not loaded by default; search with --include-archive.
tags: [area/memory]
related: []
---

# Archived tasks, 2026

Moved here by `tools/gmem.py archive`. IDs stay valid. Do not edit.

### TASK-027: Placeholder "Answer the Call" kept on the device
- status: done
- phase: r0
- owner: agent (Opus 5.5), by owner decision of 2026-12-06 (a clickable placeholder before the TASK-012 gate)
- depends: TASK-005 (it changes the existing Calls screen)
- implements: none; a throwaway that TASK-018 replaces with Summons (REQ-088, REQ-089)
- acceptance:
  - [x] Answering a Call records an offer on the device only, with no contact details and nothing sent (PROG-031)
  - [x] The offer can be withdrawn and survives a reload with the network off (PROG-031)
  - [x] The offered state passes the WCAG 2.2 AA scan and `astryx doctor` (PROG-031)
- evidence: PROG-031

