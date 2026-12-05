#!/usr/bin/env python3
"""gmem: the Gallants project-memory utility.

Works on plain Markdown with ordinary filesystem access. No dependencies
beyond the Python standard library.

Commands:
  validate   check front matter, tags, IDs, links, tasks, budgets, freshness
  index      build docs/memory/index.json and docs/memory/INDEX.md
  search     filter by tag/type/status/id and search text, with source refs
  task       print the working context for one task
  next-id    print the next free ID for a prefix
  archive    move old progress, finished tasks, answered questions and
             superseded facts into docs/archive/
  closeout   archive + index + strict validate (run at the end of a session)

Rules this tool enforces are described in docs/memory/MEMORY_RULES.md.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
from datetime import date
from pathlib import Path

PREFIXES = ("REQ", "TASK", "ADR", "FACT", "Q", "SPEC", "TEST", "EXP",
            "PLAN", "PROG", "DOC", "PRIN")
_P = "|".join(PREFIXES)
ID_RE = re.compile(r"(?<![A-Za-z0-9-])(?:%s)-\d{3,}(?![A-Za-z0-9])" % _P)
HEADING_DEF_RE = re.compile(r"^#{1,6}\s+((?:%s)-\d{3,})(?=[:\s(]|$)" % _P)
LINK_RE = re.compile(r"\[[^\]]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")

REQUIRED_FIELDS = ("id", "type", "status", "owner", "date", "summary",
                   "tags", "related")
TYPES = {"instructions", "state", "tasks", "progress", "handoff",
         "constitution", "spec", "adr", "plan", "facts", "questions",
         "rules", "reference", "proposal", "archive", "index"}
STATUSES = {"draft", "proposed", "accepted", "active", "superseded",
            "rejected", "archived", "generated"}
TASK_STATUSES = {"todo", "in_progress", "blocked", "done", "cancelled"}
REQUIRED_FILES = ("AGENTS.md", "CLAUDE.md", "PROJECT_STATE.md", "TASKS.md",
                  "PROGRESS.md", "HANDOFF.md", "docs/constitution.md",
                  "docs/memory/TAGS.md")
NO_FRONT_MATTER = {"CLAUDE.md"}
INDEX_JSON = "docs/memory/index.json"
INDEX_MD = "docs/memory/INDEX.md"
ARCHIVE_DIR = "docs/archive/"

# Budgets: the "small core" that every session carries forward.
BUDGET_LINES = {"PROJECT_STATE.md": 100, "HANDOFF.md": 60, "AGENTS.md": 200}
KEEP_PROGRESS = 15      # newest progress entries kept in PROGRESS.md
KEEP_DONE_TASKS = 10    # newest done/cancelled tasks kept in TASKS.md
KEEP_ANSWERED = 5       # newest answered/dropped questions kept in QUESTIONS.md
SUMMARY_MAX = 200

TASK_HEAD = re.compile(r"^### (TASK-\d{3,}): (.+)$")
PROG_HEAD = re.compile(r"^## (PROG-\d{3,}) \((\d{4}-\d{2}-\d{2})\) (.+)$")
Q_HEAD = re.compile(r"^### (Q-\d{3,}): (.+)$")
FACT_HEAD = re.compile(r"^### (FACT-\d{3,}): (.+)$")
FIELD_RE = re.compile(r"^- ([a-z_]+):\s*(.*)$")
CHECK_RE = re.compile(r"^\s+- \[([ xX])\] (.+)$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


# ---------------------------------------------------------------- parsing

def parse_front_matter(text):
    """Return (dict, lines_consumed) or (None, 0). Supports `k: v` and `k: [a, b]`."""
    lines = text.split("\n")
    if not lines or lines[0].strip() != "---":
        return None, 0
    fm = {}
    for i in range(1, len(lines)):
        line = lines[i]
        if line.strip() == "---":
            return fm, i + 1
        m = re.match(r"^([A-Za-z_]+):\s*(.*)$", line)
        if m:
            key, val = m.group(1), m.group(2).strip()
            if val.startswith("[") and val.endswith("]"):
                fm[key] = [x.strip().strip("'\"") for x in val[1:-1].split(",")
                           if x.strip()]
            else:
                fm[key] = val.strip("'\"")
    return None, 0


def strip_code(text):
    """Blank out fenced blocks and inline code, keeping line numbers stable.

    IDs and links inside code are examples, not references."""
    out, fence = [], False
    for line in text.split("\n"):
        s = line.lstrip()
        if s.startswith("```") or s.startswith("~~~"):
            fence = not fence
            out.append("")
        elif fence:
            out.append("")
        else:
            out.append(re.sub(r"`[^`\n]*`", lambda m: " " * len(m.group()), line))
    return "\n".join(out)


class Doc:
    def __init__(self, root, path):
        self.path = path
        self.rel = path.relative_to(root).as_posix()
        self.text = path.read_text(encoding="utf-8")
        self.fm, self.fm_end = parse_front_matter(self.text)
        self.clean = strip_code(self.text)
        self.sha = hashlib.sha256(self.text.encode("utf-8")).hexdigest()
        self.archived = self.rel.startswith(ARCHIVE_DIR)

    def line_text(self, line):
        """Text shown for a source reference; front matter resolves to the summary."""
        if line == 1 and self.fm:
            return self.fm.get("summary", "")
        return self.text.split("\n")[line - 1].strip()

    def definitions(self):
        """[(id, line)] for IDs this document defines."""
        defs = []
        if self.fm and ID_RE.fullmatch(str(self.fm.get("id", ""))):
            defs.append((self.fm["id"], 1))
        for n, line in enumerate(self.clean.split("\n"), 1):
            m = HEADING_DEF_RE.match(line)
            if m:
                defs.append((m.group(1), n))
        return defs

    def references(self):
        refs = []
        for n, line in enumerate(self.clean.split("\n"), 1):
            for m in ID_RE.finditer(line):
                refs.append((m.group(), n))
        return refs


def load_docs(root, include_archive=True):
    root = Path(root)
    files = sorted(root.glob("*.md"))
    if (root / "docs").is_dir():
        files += sorted((root / "docs").rglob("*.md"))
    docs = []
    for p in files:
        rel = p.relative_to(root).as_posix()
        if rel == INDEX_MD:
            continue
        if not include_archive and rel.startswith(ARCHIVE_DIR):
            continue
        docs.append(Doc(root, p))
    return docs


def load_tags(root):
    p = Path(root) / "docs/memory/TAGS.md"
    if not p.exists():
        return set()
    return set(re.findall(r"^- `([a-z0-9]+/[a-z0-9-]+)`", p.read_text(encoding="utf-8"),
                          flags=re.M))


def parse_blocks(text, head_re, level):
    """Split text into heading-led blocks. A block ends at the next heading of
    the same or a higher level."""
    lines = text.split("\n")
    boundary = re.compile(r"^#{1,%d} " % level)
    blocks, cur = [], None
    for i, line in enumerate(lines):
        m = head_re.match(line)
        if m:
            if cur:
                cur["end"] = i
                blocks.append(cur)
            cur = {"id": m.group(1), "groups": m.groups(), "start": i}
        elif cur and boundary.match(line):
            cur["end"] = i
            blocks.append(cur)
            cur = None
    if cur:
        cur["end"] = len(lines)
        blocks.append(cur)
    for b in blocks:
        body = lines[b["start"]:b["end"]]
        b["lines"] = body
        b["fields"] = {}
        b["checks"] = []
        for line in body:
            f = FIELD_RE.match(line)
            if f:
                b["fields"][f.group(1)] = f.group(2).strip()
            c = CHECK_RE.match(line)
            if c:
                b["checks"].append((c.group(1).lower() == "x", c.group(2)))
    return blocks


def load_tasks(root):
    """All tasks, live and archived: {id: block}. Each block gets 'file'."""
    root = Path(root)
    files = [root / "TASKS.md"] + sorted((root / "docs/archive/tasks").glob("*.md"))
    tasks, dupes = {}, []
    for p in files:
        if not p.exists():
            continue
        for b in parse_blocks(p.read_text(encoding="utf-8"), TASK_HEAD, 3):
            b["file"] = p.relative_to(root).as_posix()
            b["title"] = b["groups"][1].strip()
            if b["id"] in tasks:
                dupes.append(b["id"])
            tasks[b["id"]] = b
    return tasks, dupes


def task_deps(block):
    return ID_RE.findall(block["fields"].get("depends", ""))


# ------------------------------------------------------------- validation

class Issue:
    def __init__(self, level, path, line, code, msg):
        self.level, self.path, self.line, self.code, self.msg = level, path, line, code, msg

    def __str__(self):
        return "%s %s:%s [%s] %s" % (self.level, self.path, self.line, self.code, self.msg)


def check_index(root, docs):
    """Compare content hashes with the stored catalog. Returns stale messages."""
    p = Path(root) / INDEX_JSON
    if not p.exists():
        return ["catalog missing: run `gmem.py index`"]
    try:
        entries = {e["path"]: e for e in json.loads(p.read_text(encoding="utf-8"))["documents"]}
    except (ValueError, KeyError):
        return ["catalog unreadable: run `gmem.py index`"]
    stale = []
    current = {d.rel: d for d in docs}
    for rel, d in current.items():
        if rel not in entries:
            stale.append("%s is not in the catalog" % rel)
        elif entries[rel]["sha256"] != d.sha:
            stale.append("%s changed since the catalog was built" % rel)
    for rel in entries:
        if rel not in current:
            stale.append("%s is in the catalog but no longer exists" % rel)
    return stale


def validate(root, strict=False):
    root = Path(root)
    issues = []

    def err(path, line, code, msg):
        issues.append(Issue("ERROR", path, line, code, msg))

    def warn(path, line, code, msg):
        issues.append(Issue("ERROR" if strict else "WARN", path, line, code, msg))

    for rel in REQUIRED_FILES:
        if not (root / rel).exists():
            err(rel, 0, "missing-file", "required memory file is missing")
    claude = root / "CLAUDE.md"
    if claude.exists() and "@AGENTS.md" not in claude.read_text(encoding="utf-8"):
        err("CLAUDE.md", 1, "claude-import", "CLAUDE.md must import AGENTS.md with @AGENTS.md")

    docs = load_docs(root)
    tags = load_tags(root)

    # Front matter, types, statuses, tags.
    for d in docs:
        if d.rel in NO_FRONT_MATTER:
            continue
        if d.fm is None:
            err(d.rel, 1, "front-matter", "missing or unterminated front matter")
            continue
        for f in REQUIRED_FIELDS:
            if f not in d.fm or d.fm[f] == "":
                err(d.rel, 1, "front-matter", "missing field `%s`" % f)
        if d.fm.get("type") and d.fm["type"] not in TYPES:
            err(d.rel, 1, "type", "unknown type `%s`" % d.fm["type"])
        if d.fm.get("status") and d.fm["status"] not in STATUSES:
            err(d.rel, 1, "status", "unknown status `%s`" % d.fm["status"])
        for f in ("date", "updated"):
            if d.fm.get(f) and not DATE_RE.match(str(d.fm[f])):
                err(d.rel, 1, "date", "`%s` must be YYYY-MM-DD" % f)
        if len(str(d.fm.get("summary", ""))) > SUMMARY_MAX:
            err(d.rel, 1, "summary", "summary longer than %d characters" % SUMMARY_MAX)
        for f in ("tags", "related"):
            if f in d.fm and not isinstance(d.fm[f], list):
                err(d.rel, 1, "front-matter", "`%s` must be a list like [a, b]" % f)
        for t in d.fm.get("tags", []) if isinstance(d.fm.get("tags"), list) else []:
            if t not in tags:
                err(d.rel, 1, "tag", "tag `%s` is not in docs/memory/TAGS.md" % t)

    # IDs: unique definitions, every reference resolves.
    defined = {}
    for d in docs:
        for ident, line in d.definitions():
            if ident in defined and defined[ident][0] != d.rel:
                err(d.rel, line, "duplicate-id",
                    "%s is also defined in %s" % (ident, defined[ident][0]))
            elif ident in defined and defined[ident][1] != line and line != 1 \
                    and defined[ident][1] != 1:
                err(d.rel, line, "duplicate-id", "%s is defined twice in this file" % ident)
            else:
                defined.setdefault(ident, (d.rel, line))
    for d in docs:
        seen = set()
        for ident, line in d.references():
            if ident not in defined and ident not in seen:
                seen.add(ident)
                err(d.rel, line, "unresolved-id", "%s is referenced but never defined" % ident)

    # Relative links (live documents only; archives reference by ID).
    for d in docs:
        if d.archived:
            continue
        for n, line in enumerate(d.clean.split("\n"), 1):
            for m in LINK_RE.finditer(line):
                target = m.group(1)
                if re.match(r"^[a-z][a-z0-9+.-]*:", target) or target.startswith("#"):
                    continue
                target = target.split("#")[0]
                if not (d.path.parent / target).exists():
                    err(d.rel, n, "broken-link", "link target `%s` does not exist" % target)

    # Tasks.
    tasks, dupes = load_tasks(root)
    for t in dupes:
        err("TASKS.md", 0, "duplicate-id", "%s appears in more than one task file" % t)
    for tid, b in tasks.items():
        line = b["start"] + 1
        status = b["fields"].get("status", "")
        if status not in TASK_STATUSES:
            err(b["file"], line, "task-status", "%s has status `%s`" % (tid, status))
        if not b["checks"]:
            err(b["file"], line, "task-acceptance", "%s has no acceptance criteria" % tid)
        for dep in task_deps(b):
            if dep not in tasks:
                err(b["file"], line, "task-dependency",
                    "%s depends on %s, which does not exist" % (tid, dep))
            elif status == "done" and tasks[dep]["fields"].get("status") not in ("done", "cancelled"):
                err(b["file"], line, "task-dependency",
                    "%s is done but its dependency %s is not" % (tid, dep))
        if status == "done":
            if not re.search(r"PROG-\d{3,}", b["fields"].get("evidence", "")):
                err(b["file"], line, "task-evidence",
                    "%s is done without evidence (a PROG entry)" % tid)
            if not all(c[0] for c in b["checks"]):
                err(b["file"], line, "task-acceptance",
                    "%s is done with unchecked acceptance criteria" % tid)
    state = {}

    def visit(tid, stack):
        if state.get(tid) == 2:
            return
        if state.get(tid) == 1:
            cyc = stack[stack.index(tid):] + [tid]
            err(tasks[tid]["file"], tasks[tid]["start"] + 1, "task-cycle",
                "dependency cycle: " + " -> ".join(cyc))
            return
        state[tid] = 1
        for dep in task_deps(tasks[tid]):
            if dep in tasks:
                visit(dep, stack + [tid])
        state[tid] = 2

    for tid in sorted(tasks):
        visit(tid, [])

    # Budgets: keep the carried-forward core small.
    for rel, limit in BUDGET_LINES.items():
        p = root / rel
        if p.exists():
            n = len(p.read_text(encoding="utf-8").rstrip("\n").split("\n"))
            if n > limit:
                err(rel, n, "budget", "%d lines, budget is %d: move detail into specs or ADRs"
                    % (n, limit))
    prog = root / "PROGRESS.md"
    entries = parse_blocks(prog.read_text(encoding="utf-8"), PROG_HEAD, 2) if prog.exists() else []
    if len(entries) > KEEP_PROGRESS:
        warn("PROGRESS.md", 0, "budget", "%d entries, keep %d: run `gmem.py archive`"
             % (len(entries), KEEP_PROGRESS))
    live_done = [b for b in tasks.values() if b["file"] == "TASKS.md"
                 and b["fields"].get("status") in ("done", "cancelled")]
    if len(live_done) > KEEP_DONE_TASKS:
        warn("TASKS.md", 0, "budget", "%d finished tasks, keep %d: run `gmem.py archive`"
             % (len(live_done), KEEP_DONE_TASKS))

    # Freshness: state and handoff must not be older than the latest progress.
    if entries:
        latest = max(b["groups"][1] for b in entries)
        by_rel = {d.rel: d for d in docs}
        for rel in ("PROJECT_STATE.md", "HANDOFF.md"):
            d = by_rel.get(rel)
            if d and d.fm:
                stamp = d.fm.get("updated") or d.fm.get("date") or ""
                if stamp and stamp < latest:
                    warn(rel, 1, "stale-state",
                         "last updated %s but progress was logged on %s" % (stamp, latest))
    for msg in check_index(root, docs):
        warn(INDEX_JSON, 0, "stale-index", msg)
    return issues


# ------------------------------------------------------------------ index

def build_index(root):
    root = Path(root)
    docs = load_docs(root)
    records = []
    for d in docs:
        fm = d.fm or {}
        title = ""
        for line in d.text.split("\n")[d.fm_end:]:
            if line.startswith("# "):
                title = line[2:].strip()
                break
        records.append({
            "path": d.rel, "id": fm.get("id", ""), "title": title,
            "type": fm.get("type", ""), "status": fm.get("status", ""),
            "owner": fm.get("owner", ""), "date": fm.get("date", ""),
            "updated": fm.get("updated", ""), "tags": fm.get("tags", []),
            "related": fm.get("related", []), "summary": fm.get("summary", ""),
            "sha256": d.sha, "defines": sorted({i for i, _ in d.definitions()}),
        })
    out = root / INDEX_JSON
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"version": 1, "documents": records}, indent=1) + "\n",
                   encoding="utf-8")

    def link(rel):
        return os.path.relpath(root / rel, out.parent).replace(os.sep, "/")

    md = ["---", "id: memory-index", "type: index", "status: generated", "owner: gmem",
          "date: %s" % date.today().isoformat(),
          "summary: Generated catalog of all memory documents. Do not edit by hand.",
          "tags: [area/memory]", "related: []", "---", "",
          "# Memory index", "",
          "Generated by `tools/gmem.py index`. Do not edit. Archived files are listed last.",
          ""]
    live = [r for r in records if not r["path"].startswith(ARCHIVE_DIR)]
    arch = [r for r in records if r["path"].startswith(ARCHIVE_DIR)]
    adrs = [r for r in live if r["type"] == "adr"]
    if adrs:
        md += ["## Decision register", "", "| ADR | Status | Decision |", "|---|---|---|"]
        md += ["| [%s](%s) | %s | %s |" % (r["id"], link(r["path"]), r["status"], r["summary"])
               for r in adrs]
        md.append("")
    md += ["## Documents", "", "| ID | Type | Status | Summary | Tags |", "|---|---|---|---|---|"]
    for r in live:
        md.append("| [%s](%s) | %s | %s | %s | %s |" % (
            r["id"] or r["path"], link(r["path"]), r["type"], r["status"],
            r["summary"], " ".join(r["tags"])))
    if arch:
        md += ["", "## Archive", ""]
        md += ["- [%s](%s): %s" % (r["path"], link(r["path"]), r["summary"]) for r in arch]
    (root / INDEX_MD).write_text("\n".join(md) + "\n", encoding="utf-8")
    return records


# ----------------------------------------------------------------- search

def search(root, query=None, tags=(), type_=None, status=None, ident=None,
           include_archive=False):
    """Return a list of hits: {path, line, text, id, kind}."""
    docs = load_docs(root, include_archive=include_archive)
    hits = []
    if ident:
        for d in docs:
            for i, line in d.definitions():
                if i == ident:
                    hits.append({"path": d.rel, "line": line, "kind": "definition",
                                 "text": d.line_text(line)})
        for d in docs:
            defs = {(i, l) for i, l in d.definitions()}
            for i, line in d.references():
                if i == ident and (i, line) not in defs:
                    hits.append({"path": d.rel, "line": line, "kind": "reference",
                                 "text": d.line_text(line)})
        return hits
    terms = [t.lower() for t in (query or "").split()]
    for d in docs:
        fm = d.fm or {}
        if tags and not all(t in fm.get("tags", []) for t in tags):
            continue
        if type_ and fm.get("type") != type_:
            continue
        if status and fm.get("status") != status:
            continue
        if not terms:
            hits.append({"path": d.rel, "line": 1, "kind": "document",
                         "id": fm.get("id", ""), "text": fm.get("summary", "")})
            continue
        for n, line in enumerate(d.text.split("\n"), 1):
            low = line.lower()
            if all(t in low for t in terms):
                hits.append({"path": d.rel, "line": n, "kind": "match",
                             "id": fm.get("id", ""), "text": line.strip()})
    return hits


def task_context(root, tid):
    """Everything an agent needs to start a task, with source references."""
    tasks, _ = load_tasks(root)
    if tid not in tasks:
        return None
    b = tasks[tid]
    docs = load_docs(root)
    where = {}
    for d in docs:
        for i, line in d.definitions():
            where.setdefault(i, {"path": d.rel, "line": line,
                                 "text": d.line_text(line),
                                 "summary": (d.fm or {}).get("summary", "")})
    deps = [{"id": x, "status": tasks[x]["fields"].get("status", "?") if x in tasks else "missing",
             "title": tasks[x]["title"] if x in tasks else ""} for x in task_deps(b)]
    related = []
    for i in dict.fromkeys(ID_RE.findall("\n".join(b["lines"]))):
        if i != tid and i not in [d["id"] for d in deps] and i in where:
            related.append(dict(id=i, **where[i]))
    blocked_by = [d["id"] for d in deps if d["status"] not in ("done", "cancelled")]
    return {"id": tid, "title": b["title"], "source": "%s:%d" % (b["file"], b["start"] + 1),
            "status": b["fields"].get("status", ""), "fields": b["fields"],
            "acceptance": [{"done": c[0], "text": c[1]} for c in b["checks"]],
            "depends": deps, "blocked_by": blocked_by, "related": related,
            "text": "\n".join(b["lines"]).rstrip()}


def next_id(root, prefix):
    nums = [int(i.split("-")[1]) for d in load_docs(root) for i, _ in d.definitions()
            if i.startswith(prefix + "-")]
    return "%s-%03d" % (prefix, (max(nums) if nums else 0) + 1)


# ---------------------------------------------------------------- archive

def _append_archive(root, rel, kind, period, block_text):
    p = Path(root) / rel
    if not p.exists():
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text("\n".join([
            "---", "id: ARC-%s-%s" % (kind.upper(), period), "type: archive",
            "status: archived", "owner: gmem", "date: %s" % date.today().isoformat(),
            "summary: Archived %s for %s. Not loaded by default; search with --include-archive."
            % (kind, period),
            "tags: [area/memory]", "related: []", "---", "",
            "# Archived %s, %s" % (kind, period), "",
            "Moved here by `tools/gmem.py archive`. IDs stay valid. Do not edit.", "", ""]),
            encoding="utf-8")
    with p.open("a", encoding="utf-8") as f:
        f.write(block_text.rstrip("\n") + "\n\n")


def _move_blocks(root, src_rel, head_re, level, pick, dest_for, kind):
    src = Path(root) / src_rel
    if not src.exists():
        return []
    text = src.read_text(encoding="utf-8")
    blocks = parse_blocks(text, head_re, level)
    chosen = pick(blocks)
    if not chosen:
        return []
    lines = text.split("\n")
    for b in chosen:
        rel, period = dest_for(b)
        _append_archive(root, rel, kind, period, "\n".join(b["lines"]))
    for b in sorted(chosen, key=lambda x: -x["start"]):
        del lines[b["start"]:b["end"]]
    new = re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).rstrip("\n") + "\n"
    src.write_text(new, encoding="utf-8")
    return [b["id"] for b in chosen]


def archive(root, snapshot=False):
    """Move old material out of the always-read files. Returns {kind: [ids]}."""
    today = date.today().isoformat()
    moved = {}

    moved["progress"] = _move_blocks(
        root, "PROGRESS.md", PROG_HEAD, 2,
        lambda bs: bs[:-KEEP_PROGRESS] if len(bs) > KEEP_PROGRESS else [],
        lambda b: ("docs/archive/progress/PROGRESS-%s.md" % b["groups"][1][:7], b["groups"][1][:7]),
        "progress")

    def old_finished(blocks, statuses, keep, datefield):
        fin = [b for b in blocks if b["fields"].get("status") in statuses]
        fin.sort(key=lambda b: (b["fields"].get(datefield, ""), b["start"]))
        return fin[:-keep] if keep and len(fin) > keep else ([] if keep else fin)

    def by_year(prefix, folder, datefield):
        def dest(b):
            year = (b["fields"].get(datefield) or today)[:4]
            return ("docs/archive/%s/%s-%s.md" % (folder, prefix, year), year)
        return dest

    moved["tasks"] = _move_blocks(
        root, "TASKS.md", TASK_HEAD, 3,
        lambda bs: old_finished(bs, ("done", "cancelled"), KEEP_DONE_TASKS, "completed"),
        by_year("TASKS", "tasks", "completed"), "tasks")
    moved["questions"] = _move_blocks(
        root, "docs/memory/QUESTIONS.md", Q_HEAD, 3,
        lambda bs: old_finished(bs, ("answered", "dropped"), KEEP_ANSWERED, "answered"),
        by_year("QUESTIONS", "questions", "answered"), "questions")
    moved["facts"] = _move_blocks(
        root, "docs/memory/FACTS.md", FACT_HEAD, 3,
        lambda bs: old_finished(bs, ("superseded", "retracted"), 0, "superseded"),
        by_year("FACTS", "facts", "superseded"), "facts")

    if snapshot:
        src = Path(root) / "PROJECT_STATE.md"
        if src.exists():
            text = src.read_text(encoding="utf-8")
            _, end = parse_front_matter(text)
            body = "\n".join(text.split("\n")[end:]).strip("\n")
            body = re.sub(r"^# ", "## ", body, flags=re.M)
            rel = "docs/archive/state/STATE-%s.md" % today
            if not (Path(root) / rel).exists():
                _append_archive(root, rel, "state", today, body)
                moved["state"] = [rel]
    return moved


# -------------------------------------------------------------------- cli

def _print_issues(issues):
    for i in issues:
        print(i)
    errors = sum(1 for i in issues if i.level == "ERROR")
    print("%d error(s), %d warning(s)" % (errors, len(issues) - errors))
    return 1 if errors else 0


def main(argv=None):
    ap = argparse.ArgumentParser(prog="gmem", description=__doc__.split("\n")[0])
    ap.add_argument("--root", default=str(Path(__file__).resolve().parent.parent))
    sub = ap.add_subparsers(dest="cmd", required=True)
    v = sub.add_parser("validate")
    v.add_argument("--strict", action="store_true", help="treat warnings as errors")
    sub.add_parser("index")
    s = sub.add_parser("search")
    s.add_argument("query", nargs="*")
    s.add_argument("--tag", action="append", default=[])
    s.add_argument("--type")
    s.add_argument("--status")
    s.add_argument("--id")
    s.add_argument("--include-archive", action="store_true")
    s.add_argument("--json", action="store_true")
    t = sub.add_parser("task")
    t.add_argument("task_id")
    t.add_argument("--json", action="store_true")
    n = sub.add_parser("next-id")
    n.add_argument("prefix", choices=PREFIXES)
    a = sub.add_parser("archive")
    a.add_argument("--snapshot", action="store_true",
                   help="also snapshot PROJECT_STATE.md (use at a phase change)")
    c = sub.add_parser("closeout")
    c.add_argument("--snapshot", action="store_true")
    args = ap.parse_args(argv)
    root = Path(args.root)

    if args.cmd == "validate":
        return _print_issues(validate(root, strict=args.strict))
    if args.cmd == "index":
        print("indexed %d documents" % len(build_index(root)))
        return 0
    if args.cmd == "search":
        hits = search(root, " ".join(args.query), args.tag, args.type, args.status,
                      args.id, args.include_archive)
        if args.json:
            print(json.dumps(hits, indent=1))
        else:
            for h in hits:
                print("%s:%d: [%s] %s" % (h["path"], h["line"], h["kind"], h["text"]))
            print("%d result(s)" % len(hits))
        return 0
    if args.cmd == "task":
        ctx = task_context(root, args.task_id)
        if ctx is None:
            print("unknown task %s" % args.task_id)
            return 1
        if args.json:
            print(json.dumps(ctx, indent=1))
            return 0
        print("%s  (source %s)\n" % (ctx["id"], ctx["source"]))
        print(ctx["text"])
        print("\nDependencies:")
        for d in ctx["depends"] or [{"id": "none", "status": "", "title": ""}]:
            print("  %s %s %s" % (d["id"], d["status"], d["title"]))
        if ctx["blocked_by"]:
            print("BLOCKED BY: " + ", ".join(ctx["blocked_by"]))
        print("\nRelated (read these first):")
        for r in ctx["related"]:
            print("  %s  %s:%d  %s" % (r["id"], r["path"], r["line"], r["text"]))
        return 0
    if args.cmd == "next-id":
        print(next_id(root, args.prefix))
        return 0
    if args.cmd in ("archive", "closeout"):
        moved = archive(root, snapshot=args.snapshot)
        for kind, ids in moved.items():
            if ids:
                print("archived %s: %s" % (kind, ", ".join(ids)))
        if args.cmd == "archive":
            return 0
        print("indexed %d documents" % len(build_index(root)))
        return _print_issues(validate(root, strict=True))
    return 2


if __name__ == "__main__":
    sys.exit(main())
