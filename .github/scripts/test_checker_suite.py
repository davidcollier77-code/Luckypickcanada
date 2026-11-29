"""Controlled fixtures for the independent checker suite."""

from __future__ import annotations

import contextlib
import io
import json
import os
import tempfile
import unittest

import checker_suite as suite


def record(path, *lines, start=1, status="added"):
    patch = ["@@ -%d,0 +%d,%d @@" % (start, start, len(lines))]
    patch.extend("+%s" % line for line in lines)
    return {"filename": path, "status": status, "patch": "\n".join(patch)}


class TestQualityTests(unittest.TestCase):
    def test_test_without_assertion_is_confirmed(self):
        findings = suite.review_test_quality(
            [
                record(
                    "__tests__/hero.test.js",
                    "it('renders', () => {",
                    "  render(<Hero />);",
                    "});",
                )
            ]
        )
        self.assertEqual([item["rule"] for item in findings], ["test-without-assertion"])
        self.assertEqual(findings[0]["classification"], "confirmed")
        self.assertIn("expect(", findings[0]["suggestion"])

    def test_test_with_assertion_is_not_reported(self):
        findings = suite.review_test_quality(
            [
                record(
                    "__tests__/hero.test.js",
                    "it('renders', () => {",
                    "  expect(screen.getByText('Hero')).toBeTruthy();",
                    "});",
                )
            ]
        )
        self.assertEqual(findings, [])

    def test_tautological_assertion_is_confirmed(self):
        findings = suite.review_test_quality(
            [record("__tests__/hero.test.js", "expect(true).toBe(true);")]
        )
        self.assertEqual(findings[0]["rule"], "tautological-assertion")
        self.assertEqual(findings[0]["classification"], "confirmed")

    def test_real_comparison_is_not_tautological(self):
        findings = suite.review_test_quality(
            [record("__tests__/hero.test.js", "expect(count).toBe(2);")]
        )
        self.assertEqual(findings, [])

    def test_unnamed_snapshot_is_potential(self):
        findings = suite.review_test_quality(
            [record("__tests__/hero.test.jsx", "expect(tree).toMatchSnapshot();")]
        )
        self.assertEqual(findings[0]["rule"], "unnamed-snapshot")
        self.assertEqual(findings[0]["classification"], "potential")

    def test_named_snapshot_is_not_reported(self):
        findings = suite.review_test_quality(
            [record("__tests__/hero.test.jsx", "expect(tree).toMatchSnapshot('empty');")]
        )
        self.assertEqual(findings, [])

    def test_mock_without_restore_is_potential(self):
        findings = suite.review_test_quality(
            [
                record(
                    "__tests__/api.test.js",
                    "vi.mock('./api');",
                    "it('loads', () => {",
                    "  expect(load()).toBeTruthy();",
                    "});",
                )
            ]
        )
        rules = [item["rule"] for item in findings]
        self.assertIn("mock-without-restore", rules)
        mock = findings[rules.index("mock-without-restore")]
        self.assertEqual(mock["classification"], "potential")

    def test_restored_mock_is_not_reported(self):
        findings = suite.review_test_quality(
            [
                record(
                    "__tests__/api.test.js",
                    "vi.mock('./api');",
                    "afterEach(() => { vi.restoreAllMocks(); });",
                )
            ]
        )
        self.assertEqual(
            [item for item in findings if item["rule"] == "mock-without-restore"], []
        )

    def test_application_files_are_out_of_scope(self):
        findings = suite.review_test_quality(
            [record("app/lib/pick.js", "expect(true).toBe(true);")]
        )
        self.assertEqual(findings, [])

    def test_paginated_pages_are_flattened(self):
        findings = suite.review_test_quality(
            [[record("__tests__/a.test.js", "expect(true).toBe(true);")]]
        )
        self.assertEqual(len(findings), 1)


class PerformanceTests(unittest.TestCase):
    def test_interval_without_clear_is_potential(self):
        findings = suite.review_performance(
            [record("app/lib/tick.js", "const id = setInterval(tick, 1000);")]
        )
        self.assertEqual(findings[0]["rule"], "interval-without-clear")
        self.assertEqual(findings[0]["classification"], "potential")
        self.assertIn("clearInterval", findings[0]["suggestion"])

    def test_cleared_interval_is_not_reported(self):
        findings = suite.review_performance(
            [
                record(
                    "app/lib/tick.js",
                    "const id = setInterval(tick, 1000);",
                    "clearInterval(id);",
                )
            ]
        )
        self.assertEqual(findings, [])

    def test_listener_without_cleanup_is_potential(self):
        findings = suite.review_performance(
            [record("components/Rotate.tsx", "window.addEventListener('resize', onResize);")]
        )
        self.assertEqual(findings[0]["rule"], "listener-without-cleanup")

    def test_removed_listener_is_not_reported(self):
        findings = suite.review_performance(
            [
                record(
                    "components/Rotate.tsx",
                    "window.addEventListener('resize', onResize);",
                    "return () => window.removeEventListener('resize', onResize);",
                )
            ]
        )
        self.assertEqual(findings, [])

    def test_animation_frame_without_cancel_is_potential(self):
        findings = suite.review_performance(
            [record("app/lib/loop.js", "requestAnimationFrame(tick);")]
        )
        self.assertEqual(findings[0]["rule"], "animation-frame-without-cancel")

    def test_documentation_is_out_of_scope(self):
        findings = suite.review_performance(
            [record("specs/171/notes.md", "setInterval(tick, 1000);")]
        )
        self.assertEqual(findings, [])


class ResponsibilitySeparationTests(unittest.TestCase):
    """The consolidated report is the only owner of alerts and browser results."""

    def test_only_the_two_changed_code_modes_remain(self):
        self.assertEqual(sorted(suite.MARKERS), ["performance", "test-quality"])

    def test_retired_duplicate_summaries_are_gone(self):
        for retired in ("security-summary", "browser-summary"):
            self.assertNotIn(retired, suite.MARKERS)
            self.assertNotIn(retired, suite._TITLES)
        for removed in ("render_security_summary", "render_browser_summary"):
            self.assertFalse(hasattr(suite, removed))

    def test_cli_rejects_a_retired_mode(self):
        with self.assertRaises(SystemExit):
            suite.main(["security-summary", "--files", "unused.json"])

    def test_cli_requires_the_files_argument(self):
        # Without it the file open raised TypeError; argparse now reports a
        # usage error instead of a traceback.
        with contextlib.redirect_stderr(io.StringIO()):
            with self.assertRaises(SystemExit):
                suite.main(["test-quality"])


class RenderTests(unittest.TestCase):
    def test_marker_is_the_first_line(self):
        body = suite.render_comment("performance", "**WARN** — 1", ["- block"])
        self.assertEqual(body.splitlines()[0], suite.MARKERS["performance"])

    def test_cap_drops_whole_findings_and_says_so(self):
        blocks = ["- finding %02d\n  - Suggested fix: do the thing" % index for index in range(200)]
        body = suite.render_comment("test-quality", "**WARN**", blocks, limit=2000)
        self.assertLessEqual(len(body.encode()), 2000 + 200)
        self.assertIn("more finding(s) omitted", body)
        self.assertIn("Suggested fix:", body)

    def test_every_mode_has_a_unique_marker(self):
        self.assertEqual(len(set(suite.MARKERS.values())), 2)

    def test_cli_writes_the_comment_file(self):
        files = [record("__tests__/a.test.js", "expect(true).toBe(true);")]
        with tempfile.TemporaryDirectory() as folder:
            source = os.path.join(folder, "files.json")
            target = os.path.join(folder, "comment.md")
            with open(source, "w", encoding="utf-8") as handle:
                json.dump(files, handle)
            self.assertEqual(
                suite.main(["test-quality", "--files", source, "--comment", target]), 0
            )
            with open(target, encoding="utf-8") as handle:
                body = handle.read()
        self.assertTrue(body.startswith(suite.MARKERS["test-quality"]))


if __name__ == "__main__":
    unittest.main()
