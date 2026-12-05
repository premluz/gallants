---
id: DOC-012
type: proposal
status: proposed
owner: architect
date: 2026-12-05
summary: Proposed read-only MCP server exposing memory search, reads and task context with source references. Not installed.
tags: [area/memory, area/process]
related: [DOC-008, ADR-012]
---

# Proposed MCP access layer for project memory

Status: proposal. No MCP server is installed or required. The Markdown files and
`tools/gmem.py` are the complete, working interface today.

## Why

Agents on different platforms would get the same search, read and task-context operations
without shelling out, and every answer would carry a source reference that can be checked.

## Shape

A local, read-only MCP server that wraps the functions already in `tools/gmem.py`. It holds
no state of its own: every call reads the files in the working tree.

| Tool | Input | Output |
|---|---|---|
| `memory_state` | none | `PROJECT_STATE.md` and `HANDOFF.md` bodies, with path and hash |
| `memory_search` | `query`, `tags`, `type`, `status`, `include_archive` | hits with `path`, `line`, `text`, `id` |
| `memory_lookup` | `id` | the definition and all references, each with `path` and `line` |
| `memory_read` | `path` or `id`, optional line range | text, `sha256`, front matter |
| `memory_task_context` | `task_id` | task block, dependencies with status, related requirements and decisions with `path:line` |
| `memory_validate` | `strict` | the issue list |

## Constraints

1. Read-only. Writes go through normal file edits and review, so history stays in Git.
2. Every result includes `path`, `line` where applicable, and the file `sha256`, so an agent
   can cite its source and detect a stale read.
3. Scope is the repository memory only. The server must not read product databases, user
   content, or any assistant's chat history. Project memory stays separate from users' chat
   content.
4. No network access and no credentials.

## Adoption test

Adopt only if a spike shows an agent completing a task-context lookup with fewer tool calls
than the command line, with identical results. Until then this stays a proposal.
