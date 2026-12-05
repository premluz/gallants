"""Eight behavioral tests for tools/gmem.py.

Run from the repository root:
    python3 -m unittest discover -s tools/tests -v
"""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import gmem  # noqa: E402


def fm(id_, type_, tags="[area/memory]", related="[]", status="active", date="2026-01-01"):
    return ("---\nid: %s\ntype: %s\nstatus: %s\nowner: test\ndate: %s\n"
            "summary: Fixture document %s.\ntags: %s\nrelated: %s\n---\n\n"
            % (id_, type_, status, date, id_, tags, related))


def task(n, status="todo", depends="none", evidence="", done_checks=False, completed=""):
    box = "x" if done_checks else " "
    out = "### TASK-%03d: Task %d\n- status: %s\n- depends: %s\n" % (n, n, status, depends)
    if evidence:
        out += "- evidence: %s\n" % evidence
    if completed:
        out += "- completed: %s\n" % completed
    return out + "- acceptance:\n  - [%s] Observable result %d\n\n" % (box, n)


def progress(n, day="2026-01-01"):
    return "## PROG-%03d (%s) Entry %d\n\nDid thing %d. Verified by running it.\n\n" % (n, day, n, n)


def make_repo(tmp, tasks=None, progress_entries=None):
    root = Path(tmp)
    (root / "docs/memory").mkdir(parents=True)
    (root / "docs/specs").mkdir(parents=True)
    w = lambda rel, text: (root / rel).write_text(text, encoding="utf-8")
    w("docs/memory/TAGS.md", fm("DOC-002", "reference") +
      "# Tags\n\n- `area/memory`: memory\n- `area/identity`: identity\n- `phase/r1`: beta\n")
    w("AGENTS.md", fm("DOC-001", "instructions") + "# Agents\n\nRead [state](PROJECT_STATE.md).\n")
    w("CLAUDE.md", "@AGENTS.md\n")
    w("PROJECT_STATE.md", fm("DOC-003", "state") + "# State\n")
    w("HANDOFF.md", fm("DOC-004", "handoff") + "# Handoff\n\nNext: TASK-002.\n")
    w("docs/constitution.md", fm("DOC-005", "constitution") + "# Constitution\n\n## PRIN-001: Be kind\n")
    w("docs/specs/SPEC-001-identity.md",
      fm("SPEC-001", "spec", tags="[area/identity, phase/r1]", related="[PRIN-001]") +
      "# SPEC-001: Identity\n\n### REQ-001: Keys stay on the device\n\nThe key never leaves.\n")
    w("TASKS.md", fm("DOC-006", "tasks") + "# Tasks\n\n## Phase r1\n\n" + (tasks or (
        task(1, "done", evidence="PROG-001", done_checks=True, completed="2026-01-01") +
        task(2, depends="TASK-001") +
        "### TASK-003: Implement keys\n- status: todo\n- depends: TASK-002\n"
        "- implements: REQ-001\n- acceptance:\n  - [ ] Key generated on device\n")))
    w("PROGRESS.md", fm("DOC-007", "progress") + "# Progress\n\n" +
      (progress_entries or progress(1)))
    return root


def codes(issues, level="ERROR"):
    return sorted({i.code for i in issues if i.level == level})


class GmemBehavior(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)

    def repo(self, **kw):
        return make_repo(self._tmp.name, **kw)

    def test_1_valid_memory_passes_strict_validation(self):
        root = self.repo()
        gmem.build_index(root)
        self.assertEqual([str(i) for i in gmem.validate(root, strict=True)], [])

    def test_2_front_matter_and_controlled_tags_are_enforced(self):
        root = self.repo()
        (root / "docs/specs/SPEC-001-identity.md").write_text(
            "---\nid: SPEC-001\ntype: spec\nstatus: active\ndate: 2026-01-01\n"
            "summary: No owner.\ntags: [area/made-up]\nrelated: []\n---\n# SPEC-001\n"
            "### REQ-001: x\n", encoding="utf-8")
        (root / "docs/specs/loose.md").write_text("# No front matter\n", encoding="utf-8")
        msgs = [str(i) for i in gmem.validate(root)]
        self.assertTrue(any("missing field `owner`" in m for m in msgs))
        self.assertTrue(any("area/made-up" in m for m in msgs))
        self.assertTrue(any("loose.md" in m and "front-matter" in m for m in msgs))

    def test_3_ids_must_be_unique_and_resolve(self):
        root = self.repo()
        (root / "docs/specs/SPEC-002-other.md").write_text(
            fm("SPEC-002", "spec") + "# SPEC-002: Other\n\n### REQ-001: Duplicate\n\n"
            "Depends on REQ-999. An example like `REQ-888` in code is ignored.\n",
            encoding="utf-8")
        issues = gmem.validate(root)
        self.assertIn("duplicate-id", codes(issues))
        unresolved = [i.msg for i in issues if i.code == "unresolved-id"]
        self.assertEqual(len(unresolved), 1)
        self.assertIn("REQ-999", unresolved[0])

    def test_4_broken_relative_links_are_reported(self):
        root = self.repo()
        p = root / "AGENTS.md"
        p.write_text(p.read_text() + "See [missing](docs/nope.md) and "
                     "[web](https://example.org) and [ok](docs/constitution.md#top).\n")
        broken = [i for i in gmem.validate(root) if i.code == "broken-link"]
        self.assertEqual(len(broken), 1)
        self.assertIn("docs/nope.md", broken[0].msg)

    def test_5_task_dependencies_acceptance_and_evidence(self):
        bad = (task(1, "done", done_checks=True) +             # done, no evidence
               task(2, depends="TASK-003") + task(3, depends="TASK-002") +  # cycle
               task(4, depends="TASK-404") +                    # missing dependency
               "### TASK-005: No criteria\n- status: todo\n- depends: none\n\n")
        root = self.repo(tasks=bad)
        got = codes(gmem.validate(root))
        for code in ("task-evidence", "task-cycle", "task-dependency", "task-acceptance"):
            self.assertIn(code, got)

    def test_6_content_hashes_detect_a_stale_catalog(self):
        root = self.repo()
        gmem.build_index(root)
        self.assertNotIn("stale-index", codes(gmem.validate(root), "WARN"))
        spec = root / "docs/specs/SPEC-001-identity.md"
        spec.write_text(spec.read_text() + "\nA new sentence.\n")
        stale = [i for i in gmem.validate(root) if i.code == "stale-index"]
        self.assertEqual(len(stale), 1)
        self.assertIn("SPEC-001-identity.md", stale[0].msg)
        self.assertIn("stale-index", codes(gmem.validate(root, strict=True)))
        gmem.build_index(root)
        self.assertEqual([i for i in gmem.validate(root) if i.code == "stale-index"], [])

    def test_7_search_and_task_context_return_source_references(self):
        root = self.repo()
        by_tag = gmem.search(root, tags=["area/identity"], type_="spec")
        self.assertEqual([h["path"] for h in by_tag], ["docs/specs/SPEC-001-identity.md"])
        text = gmem.search(root, "key never")
        self.assertEqual((text[0]["path"], text[0]["line"]),
                         ("docs/specs/SPEC-001-identity.md", 16))
        by_id = gmem.search(root, ident="REQ-001")
        self.assertEqual(by_id[0]["kind"], "definition")
        self.assertTrue(any(h["kind"] == "reference" and h["path"] == "TASKS.md" for h in by_id))
        ctx = gmem.task_context(root, "TASK-003")
        self.assertEqual(ctx["blocked_by"], ["TASK-002"])
        self.assertEqual(ctx["related"][0]["id"], "REQ-001")
        self.assertEqual(ctx["related"][0]["path"], "docs/specs/SPEC-001-identity.md")
        self.assertEqual(gmem.next_id(root, "REQ"), "REQ-002")

    def test_8_archive_keeps_the_core_and_ids_stay_valid(self):
        n_prog, n_done = gmem.KEEP_PROGRESS + 5, gmem.KEEP_DONE_TASKS + 3
        tasks = "".join(task(i, "done", evidence="PROG-%03d" % i, done_checks=True,
                             completed="2026-01-%02d" % i) for i in range(1, n_done + 1))
        tasks += task(50, depends="TASK-001")   # live task depending on an old one
        entries = "".join(progress(i, "2026-01-%02d" % i) for i in range(1, n_prog + 1))
        root = self.repo(tasks=tasks, progress_entries=entries)
        for rel in ("PROJECT_STATE.md", "HANDOFF.md"):
            p = root / rel
            p.write_text(p.read_text().replace("date: 2026-01-01", "date: 2026-12-31"))
        self.assertIn("budget", codes(gmem.validate(root), "WARN"))

        moved = gmem.archive(root)
        self.assertEqual(moved["progress"], ["PROG-%03d" % i for i in range(1, 6)])
        self.assertEqual(sorted(moved["tasks"]), ["TASK-001", "TASK-002", "TASK-003"])
        live = (root / "PROGRESS.md").read_text()
        self.assertNotIn("PROG-001 ", live)
        self.assertIn("PROG-%03d " % n_prog, live)
        self.assertIn("### TASK-001:", (root / "docs/archive/tasks/TASKS-2026.md").read_text())
        self.assertIn("## PROG-001 ",
                      (root / "docs/archive/progress/PROGRESS-2026-01.md").read_text())
        gmem.build_index(root)
        self.assertEqual([str(i) for i in gmem.validate(root, strict=True)], [])
        self.assertEqual(gmem.task_context(root, "TASK-050")["depends"][0]["status"], "done")
        self.assertEqual(gmem.search(root, "PROG-001 entry"), [])
        self.assertEqual(len(gmem.search(root, "PROG-001 entry", include_archive=True)), 1)
        self.assertEqual(gmem.archive(root), {"progress": [], "tasks": [], "questions": [], "facts": []})


if __name__ == "__main__":
    unittest.main()
