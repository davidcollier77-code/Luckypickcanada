#!/usr/bin/env python3
"""Regression tests for the digest-bound protected-file authorization gate."""

import io
import json
import os
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout

import protected_file_approval as approval

OWNER = "davidcollier77-code"
HEAD = "64ac50f11d339b714ed10a69459e6a52fc011645"
BODY = "## Purpose\n\nA governance change.\n"
PATHS = ["AGENTS.md", "__tests__/agent-governance-single-source.test.js"]


def owner_comment(digest):
    return {"user": {"login": OWNER}, "body": approval.approval_command(digest)}


class DigestTests(unittest.TestCase):
    def setUp(self):
        self.digest = approval.authorization_digest(HEAD, BODY, PATHS)

    def test_digest_binds_head_body_and_files(self):
        self.assertEqual(
            self.digest, approval.authorization_digest(HEAD, BODY, list(reversed(PATHS)))
        )
        self.assertNotEqual(
            self.digest, approval.authorization_digest("a" * 40, BODY, PATHS)
        )
        self.assertNotEqual(
            self.digest, approval.authorization_digest(HEAD, BODY + " ", PATHS)
        )
        self.assertNotEqual(
            self.digest, approval.authorization_digest(HEAD, BODY, PATHS[:1])
        )
        self.assertNotEqual(
            self.digest, approval.authorization_digest(HEAD, BODY, PATHS + ["package.json"])
        )

    def test_command_is_the_exact_single_line(self):
        command = approval.approval_command(self.digest)
        self.assertEqual(command, "/approve-protected-files " + self.digest)
        self.assertEqual(len(command.splitlines()), 1)

    def test_protected_file_set_is_sorted_and_deduplicated(self):
        self.assertEqual(
            approval.protected_file_set(["b.md", "a.md", "a.md", "  "]),
            ["a.md", "b.md"],
        )
        self.assertEqual(approval.protected_file_set(None), [])


class ApprovalTests(unittest.TestCase):
    def setUp(self):
        self.digest = approval.authorization_digest(HEAD, BODY, PATHS)

    def test_owner_comment_authorizes(self):
        self.assertTrue(approval.owner_approved([owner_comment(self.digest)], OWNER, self.digest))

    def test_command_inside_a_larger_comment_still_authorizes(self):
        comment = {
            "user": {"login": OWNER},
            "body": "Approved.\n\n  /approve-protected-files %s  \n" % self.digest,
        }
        self.assertTrue(approval.owner_approved([comment], OWNER, self.digest))

    def test_non_owner_comment_never_authorizes(self):
        comment = {
            "user": {"login": "someone-else"},
            "body": approval.approval_command(self.digest),
        }
        self.assertFalse(approval.owner_approved([comment], OWNER, self.digest))

    def test_a_stale_digest_never_authorizes_the_new_state(self):
        stale = approval.authorization_digest(HEAD, BODY, PATHS)
        moved_head = approval.authorization_digest("b" * 40, BODY, PATHS)
        edited_body = approval.authorization_digest(HEAD, BODY + "\nMore.\n", PATHS)
        wider = approval.authorization_digest(HEAD, BODY, PATHS + ["package.json"])
        comments = [{"user": {"login": OWNER}, "body": "/approve-protected-files " + stale}]
        for current in (moved_head, edited_body, wider):
            self.assertFalse(approval.owner_approved(comments, OWNER, current))

    def test_the_description_declaration_is_never_authorization(self):
        comment = {
            "user": {"login": OWNER},
            "body": (
                "Human Authorization: APPROVED — Protected-file changes are explicitly "
                "authorized by the user as part of the assigned task."
            ),
        }
        self.assertFalse(approval.owner_approved([comment], OWNER, self.digest))

    def test_a_partial_command_never_authorizes(self):
        for body in (
            "/approve-protected-files",
            "/approve-protected-files " + self.digest[:12],
            "/approve-protected-files " + self.digest.upper(),
            "/approve-scope " + self.digest,
        ):
            comments = [{"user": {"login": OWNER}, "body": body}]
            self.assertFalse(approval.owner_approved(comments, OWNER, self.digest), body)

    def test_malformed_comment_evidence_fails_closed(self):
        with self.assertRaises(approval.ApprovalError):
            approval.owner_approved({"not": "a list"}, OWNER, self.digest)


class CommandLineTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.mkdtemp()
        self.pull_request = os.path.join(self.directory, "pr.json")
        self.paths = os.path.join(self.directory, "protected.txt")
        self.comments = os.path.join(self.directory, "comments.json")
        self.summary = os.path.join(self.directory, "summary.md")
        self.output = os.path.join(self.directory, "output.txt")
        with open(self.pull_request, "w", encoding="utf-8") as handle:
            json.dump({"head": {"sha": HEAD}, "body": BODY}, handle)
        with open(self.paths, "w", encoding="utf-8") as handle:
            handle.write("\n".join(PATHS) + "\n")
        self.digest = approval.authorization_digest(HEAD, BODY, PATHS)

    def _run(self, argv):
        stdout, stderr = io.StringIO(), io.StringIO()
        with redirect_stdout(stdout), redirect_stderr(stderr):
            status = approval.main(argv)
        return status, stdout.getvalue(), stderr.getvalue()

    def _write_comments(self, comments):
        with open(self.comments, "w", encoding="utf-8") as handle:
            json.dump(comments, handle)

    def test_digest_mode_prints_the_outputs_and_the_command(self):
        status, stdout, _ = self._run(
            [
                "digest",
                "--pull-request",
                self.pull_request,
                "--protected-files",
                self.paths,
                "--summary",
                self.summary,
                "--github-output",
                self.output,
            ]
        )
        self.assertEqual(status, 0)
        self.assertIn("authorization_digest=%s" % self.digest, stdout)
        with open(self.output, encoding="utf-8") as handle:
            outputs = handle.read()
        self.assertIn("authorization_digest=%s" % self.digest, outputs)
        self.assertIn("approval_command=/approve-protected-files %s" % self.digest, outputs)
        with open(self.summary, encoding="utf-8") as handle:
            summary = handle.read()
        self.assertIn("/approve-protected-files %s" % self.digest, summary)

    def test_verify_mode_passes_only_with_the_owner_command(self):
        self._write_comments([owner_comment(self.digest)])
        status, _, _ = self._run(
            [
                "verify",
                "--pull-request",
                self.pull_request,
                "--protected-files",
                self.paths,
                "--comments",
                self.comments,
                "--owner",
                OWNER,
                "--expected-digest",
                self.digest,
                "--summary",
                self.summary,
            ]
        )
        self.assertEqual(status, 0)

    def test_verify_mode_fails_without_approval_and_shows_the_command(self):
        self._write_comments([])
        status, _, stderr = self._run(
            [
                "verify",
                "--pull-request",
                self.pull_request,
                "--protected-files",
                self.paths,
                "--comments",
                self.comments,
                "--owner",
                OWNER,
                "--expected-digest",
                self.digest,
                "--summary",
                self.summary,
            ]
        )
        self.assertEqual(status, approval.OWNER_APPROVAL_EXIT)
        self.assertIn("/approve-protected-files %s" % self.digest, stderr)
        with open(self.summary, encoding="utf-8") as handle:
            summary = handle.read()
        self.assertIn("Protected File Authorization Required", summary)

    def test_verify_mode_fails_closed_when_the_state_changed(self):
        self._write_comments([owner_comment(self.digest)])
        status, _, stderr = self._run(
            [
                "verify",
                "--pull-request",
                self.pull_request,
                "--protected-files",
                self.paths,
                "--comments",
                self.comments,
                "--owner",
                OWNER,
                "--expected-digest",
                "0" * 64,
            ]
        )
        self.assertEqual(status, approval.OWNER_APPROVAL_EXIT)
        self.assertIn("changed between detection and authorization", stderr)

    def test_missing_evidence_is_a_tool_error_not_a_pass(self):
        status, _, stderr = self._run(
            [
                "verify",
                "--pull-request",
                os.path.join(self.directory, "missing.json"),
                "--protected-files",
                self.paths,
                "--comments",
                self.comments,
                "--owner",
                OWNER,
            ]
        )
        self.assertEqual(status, 2)
        self.assertIn("could not read", stderr)


if __name__ == "__main__":
    unittest.main()
