---
id: DOC-014
type: reference
status: active
owner: gmem
date: 2026-12-05
summary: Explains the archive folder. Files here are written by gmem and are not loaded by default.
tags: [area/memory]
related: [DOC-008]
---

# Archive

`tools/gmem.py archive` moves old material here so the files every session reads stay small.
Nothing is deleted. IDs defined here still resolve, and
`python3 tools/gmem.py search --include-archive` searches these files.

| Folder | Content | File per |
|---|---|---|
| `progress/` | Old progress entries | month |
| `tasks/` | Finished and cancelled tasks | year |
| `questions/` | Answered and dropped questions | year |
| `facts/` | Superseded and retracted facts | year |
| `state/` | Snapshots of the project state at phase changes | day |

Rules are in DOC-008. Do not edit these files by hand.
