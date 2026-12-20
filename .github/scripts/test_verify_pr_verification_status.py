#!/usr/bin/env python3
"""Regression tests for the current-head PR verification auditor.

These tests model the exact false-verification scenario: a head commit that
GitHub skipped because of ``[skip ci]``, while every check of an earlier commit
is green. The auditor must report NOT RUN and must never reuse the earlier
commit's checks.
"""

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))

import verify_pr_verification_status as auditor  # noqa: E402

HEAD = "a" * 40
EARLIER = "b" * 40
REPO_ROOT = Path(__file__).resolve().parents[2]


def pull_request(sha=HEAD, login="davidcollier77-code", actor_type="User"):
    return {
        "number": 42,
        "head": {"sha": sha, "ref": "feature/skip-ci-guard"},
        "user": {"login": login, "type": actor_type},
    }


def commit(sha, message, login="davidcollier77-code", actor_type="User"):
    return {
        "sha": sha,
        "commit": {"message": message},
        "author": {"login": login, "type": actor_type},
    }


def check_run(
    name,
    sha=HEAD,
    status="completed",
    conclusion="success",
    run_id=1,
    completed_at="2026-11-07T12:00:00Z",
):
    return {
        "id": run_id,
        "name": name,
        "head_sha": sha,
        "status": status,
        "conclusion": conclusion,
        "started_at": "2026-11-07T11:55:00Z",
        "completed_at": completed_at,
    }


def green_checks(sha=HEAD):
    return [
        check_run(name, sha=sha, run_id=index)
        for index, name in enumerate(auditor.REQUIRED_CHECKS, start=1)
    ]


def statuses(report):
    return {
        record["name"]: record["status"]
        for record in report["required_checks"] + report["conditional_checks"]
    }


class SkipDirectiveTests(unittest.TestCase):
    def test_detects_every_documented_directive_case_insensitively(self):
        for directive in (
            "[skip ci]",
            "[ci skip]",
            "[no ci]",
            "[skip actions]",
            "[actions skip]",
        ):
            with self.subTest(directive=directive):
                self.assertEqual(
                    auditor.detect_skip_ci_directives("Fix typo %s" % directive.upper()),
                    [directive],
                )

    def test_detects_skip_checks_trailer(self):
        message = "fix: repair finding\n\nskip-checks: true\n"
        self.assertIn(
            "skip-checks: true", auditor.detect_skip_ci_directives(message)
        )

    def test_does_not_flag_unrelated_bracketed_text(self):
        for message in ("[skip city] tour notes", "skip-checks: false", "no ci here"):
            with self.subTest(message=message):
                self.assertEqual(auditor.detect_skip_ci_directives(message), [])


class CurrentHeadAuditTests(unittest.TestCase):
    def test_human_head_skip_cannot_borrow_earlier_green_checks(self):
        report = auditor.audit_verification(
            pull_request(),
            [
                commit(EARLIER, "feat: earlier commit"),
                commit(HEAD, "fix: unverified repair [skip ci]"),
            ],
            green_checks(sha=EARLIER),
        )

        self.assertEqual(report["overall_status"], "NOT VERIFIED")
        self.assertEqual(
            statuses(report),
            {
                **{name: "NOT RUN" for name in auditor.REQUIRED_CHECKS},
                **{name: "NOT RUN" for name in auditor.CONDITIONAL_CHECKS},
                # A skipped head cannot produce the cinematic job either, and
                # `unknown` applicability never excuses a missing run.
                auditor.CINEMATIC_CHECK: "NOT RUN",
            },
        )
        self.assertIn("skip ci", " ".join(report["blocking_reasons"]))
        self.assertEqual(len(report["stale_check_runs"]), len(auditor.REQUIRED_CHECKS))

    def test_automated_head_skip_is_detected_and_not_run(self):
        report = auditor.audit_verification(
            pull_request(login="github-actions[bot]", actor_type="Bot"),
            [
                commit(
                    HEAD,
                    "chore: automated report\n\nskip-checks: true",
                    login="github-actions[bot]",
                    actor_type="Bot",
                )
            ],
            green_checks(sha=EARLIER),
        )

        self.assertEqual(report["overall_status"], "NOT VERIFIED")
        self.assertTrue(report["pr"]["author_is_bot"])
        self.assertTrue(report["skipped_commits"][0]["author_is_bot"])
        self.assertTrue(
            all(
                record["status"] == "NOT RUN"
                for record in report["required_checks"]
            )
        )

    def test_clean_head_with_all_required_green_is_verified(self):
        report = auditor.audit_verification(
            pull_request(),
            [
                commit(EARLIER, "feat: earlier commit [skip ci]"),
                commit(HEAD, "fix: current head"),
            ],
            green_checks(),
            visual_cinematic_required="false",
        )

        self.assertEqual(report["overall_status"], "VERIFIED")
        self.assertEqual(report["blocking_reasons"], [])
        self.assertEqual(len(report["skipped_commits"]), 1)

    def test_stale_green_check_is_not_run_even_without_a_skip_directive(self):
        report = auditor.audit_verification(
            pull_request(),
            [
                commit(EARLIER, "feat: earlier"),
                commit(HEAD, "fix: current head"),
            ],
            green_checks(sha=EARLIER),
        )

        self.assertEqual(report["overall_status"], "NOT VERIFIED")
        for record in report["required_checks"]:
            self.assertEqual(record["status"], "NOT RUN")
            self.assertIn("earlier commit", record["detail"])

    def test_missing_required_check_is_not_run(self):
        report = auditor.audit_verification(
            pull_request(),
            [commit(HEAD, "fix: current head")],
            [check_run(auditor.REQUIRED_CHECKS[0], run_id=1)],
        )

        self.assertEqual(
            statuses(report)[auditor.REQUIRED_CHECKS[1]], "NOT RUN"
        )
        self.assertEqual(report["overall_status"], "NOT VERIFIED")

    def test_scope_verification_is_a_required_current_head_check(self):
        runs = [
            check_run(name, run_id=index)
            for index, name in enumerate(auditor.REQUIRED_CHECKS[:-1], start=1)
        ]
        report = auditor.audit_verification(
            pull_request(),
            [commit(HEAD, "fix: current head")],
            runs,
        )
        self.assertEqual(
            statuses(report)["PR Scope Verification"],
            "NOT RUN",
        )
        self.assertEqual(report["overall_status"], "NOT VERIFIED")

    def test_failure_and_pending_are_never_passes(self):
        runs = [
            check_run(auditor.REQUIRED_CHECKS[0], conclusion="failure", run_id=1),
            check_run(
                auditor.REQUIRED_CHECKS[1],
                status="in_progress",
                conclusion=None,
                run_id=2,
            ),
        ]
        report = auditor.audit_verification(
            pull_request(), [commit(HEAD, "fix: current head")], runs
        )

        self.assertEqual(statuses(report)[auditor.REQUIRED_CHECKS[0]], "FAIL")
        self.assertEqual(statuses(report)[auditor.REQUIRED_CHECKS[1]], "PENDING")
        self.assertEqual(report["overall_status"], "NOT VERIFIED")

    def test_skipped_neutral_and_cancelled_conclusions_are_not_run(self):
        for conclusion in ("skipped", "neutral", "cancelled"):
            with self.subTest(conclusion=conclusion):
                runs = [
                    check_run(
                        auditor.REQUIRED_CHECKS[0], conclusion=conclusion, run_id=1
                    )
                ]
                report = auditor.audit_verification(
                    pull_request(), [commit(HEAD, "fix: current head")], runs
                )
                self.assertEqual(
                    statuses(report)[auditor.REQUIRED_CHECKS[0]], "NOT RUN"
                )
                self.assertNotEqual(report["overall_status"], "VERIFIED")

    def test_a_newer_failed_rerun_wins_over_an_older_pass(self):
        runs = [
            check_run(
                auditor.REQUIRED_CHECKS[0],
                run_id=1,
                completed_at="2026-11-07T12:00:00Z",
            ),
            check_run(
                auditor.REQUIRED_CHECKS[0],
                run_id=2,
                conclusion="failure",
                completed_at="2026-11-07T12:30:00Z",
            ),
            check_run(auditor.REQUIRED_CHECKS[1], run_id=3),
        ]
        report = auditor.audit_verification(
            pull_request(), [commit(HEAD, "fix: current head")], runs
        )
        self.assertEqual(statuses(report)[auditor.REQUIRED_CHECKS[0]], "FAIL")

    def test_conditionally_skipped_check_blocks_an_unexplained_head(self):
        runs = green_checks() + [
            check_run(auditor.CONDITIONAL_CHECKS[0], conclusion="skipped", run_id=9)
        ]
        report = auditor.audit_verification(
            pull_request(), [commit(HEAD, "docs: non-visual change")], runs
        )

        # Without a trusted inapplicability proof, an actually skipped
        # conditional run is an unexplained skip and cannot verify the head.
        self.assertEqual(report["overall_status"], "NOT VERIFIED")
        conditional = report["conditional_checks"][0]
        self.assertEqual(conditional["status"], "NOT RUN")
        self.assertTrue(conditional["blocking"])
        self.assertIn("NOT RUN", auditor.render_markdown(report))

    def test_trusted_inapplicability_is_a_labelled_skip_not_a_failure(self):
        report = auditor.audit_verification(
            pull_request(),
            [commit(HEAD, "ci: adjust the visual workflow")],
            green_checks(),
            visual_required="false",
        )

        self.assertEqual(report["overall_status"], "VERIFIED")
        conditional = report["conditional_checks"][0]
        self.assertEqual(conditional["status"], "NOT RUN")
        self.assertEqual(conditional["skip"]["authority"], "trusted-applicability-classifier")
        self.assertIn("SKIPPED — NOT APPLICABLE", auditor.render_markdown(report))

    def test_parallel_visual_qa_shards_must_all_pass(self):
        runs = green_checks() + [
            check_run("Visual QA (shard %d/4)" % shard, run_id=20 + shard)
            for shard in range(1, 5)
        ]
        report = auditor.audit_verification(
            pull_request(), [commit(HEAD, "test: visual change")], runs
        )

        conditional = report["conditional_checks"][0]
        self.assertEqual(conditional["status"], "PASS")
        self.assertEqual(report["other_checks"], [])

    def test_missing_visual_qa_shard_is_not_run_and_not_verified(self):
        runs = green_checks() + [
            check_run("Visual QA (shard %d/4)" % shard, run_id=20 + shard)
            for shard in range(1, 4)
        ]
        report = auditor.audit_verification(
            pull_request(),
            [commit(HEAD, "test: visual change")],
            runs,
            build_required="true",
            visual_required="true",
            visual_cinematic_required="false",
        )

        conditional = report["conditional_checks"][0]
        self.assertEqual(conditional["status"], "NOT RUN")
        self.assertIn("Visual QA (shard 4/4)", conditional["detail"])
        self.assertTrue(conditional["blocking"])
        self.assertEqual(report["overall_status"], "NOT VERIFIED")
        self.assertIn("shard 4/4", " ".join(report["blocking_reasons"]))

    def test_all_four_visual_qa_shards_are_audited_together(self):
        base = green_checks()
        pending = base + [
            check_run("Visual QA (shard 1/4)", run_id=21),
            check_run("Visual QA (shard 2/4)", run_id=22),
            check_run("Visual QA (shard 3/4)", run_id=23),
            check_run(
                "Visual QA (shard 4/4)", status="in_progress", conclusion="", run_id=24
            ),
        ]
        report = auditor.audit_verification(
            pull_request(), [commit(HEAD, "test: visual change")], pending
        )
        self.assertEqual(report["conditional_checks"][0]["status"], "PENDING")

        failed = base + [
            check_run("Visual QA (shard 1/4)", run_id=21),
            check_run("Visual QA (shard 2/4)", run_id=22),
            check_run("Visual QA (shard 3/4)", run_id=23),
            check_run("Visual QA (shard 4/4)", conclusion="failure", run_id=24),
        ]
        report = auditor.audit_verification(
            pull_request(), [commit(HEAD, "test: visual change")], failed
        )
        self.assertEqual(report["conditional_checks"][0]["status"], "FAIL")
        self.assertIn("shard 4/4", report["conditional_checks"][0]["detail"])

        passed = base + [
            check_run("Visual QA (shard 1/4)", run_id=21),
            check_run("Visual QA (shard 2/4)", run_id=22),
            check_run("Visual QA (shard 3/4)", run_id=23),
            check_run("Visual QA (shard 4/4)", run_id=24),
        ]
        report = auditor.audit_verification(
            pull_request(), [commit(HEAD, "test: visual change")], passed
        )
        self.assertEqual(report["conditional_checks"][0]["status"], "PASS")
        self.assertEqual(report["other_checks"], [])

    def test_one_failed_visual_qa_shard_cannot_hide_behind_a_green_sibling(self):
        runs = green_checks() + [
            check_run("Visual QA (shard 1/4)", run_id=21),
            check_run(
                "Visual QA (shard 2/4)", conclusion="failure", run_id=22
            ),
        ]
        report = auditor.audit_verification(
            pull_request(), [commit(HEAD, "test: visual change")], runs
        )

        conditional = report["conditional_checks"][0]
        self.assertEqual(conditional["status"], "FAIL")
        self.assertIn("shard 2/4", conditional["detail"])
        self.assertEqual(report["other_checks"], [])

    def test_a_pending_visual_qa_shard_is_not_reported_as_passed(self):
        runs = green_checks() + [
            check_run("Visual QA (shard 1/4)", run_id=21),
            check_run(
                "Visual QA (shard 2/4)", status="in_progress", conclusion="", run_id=22
            ),
        ]
        report = auditor.audit_verification(
            pull_request(), [commit(HEAD, "test: visual change")], runs
        )

        self.assertEqual(report["conditional_checks"][0]["status"], "PENDING")

    def test_head_absent_from_commit_list_fails_closed(self):
        report = auditor.audit_verification(
            pull_request(),
            [commit(EARLIER, "feat: earlier")],
            green_checks(),
        )
        self.assertEqual(report["overall_status"], "NOT VERIFIED")
        self.assertIn("absent", " ".join(report["blocking_reasons"]))

    def test_markdown_reports_the_head_sha_and_no_false_pass(self):
        report = auditor.audit_verification(
            pull_request(),
            [
                commit(EARLIER, "feat: earlier"),
                commit(HEAD, "fix: repair [skip ci]"),
            ],
            green_checks(sha=EARLIER),
        )
        markdown = auditor.render_markdown(report)

        self.assertIn("NOT VERIFIED", markdown)
        self.assertIn(HEAD, markdown)
        self.assertNotIn("| **PASS**", markdown)
        self.assertIn("**NOT RUN**", markdown)


class ApplicabilityAuditTests(unittest.TestCase):
    def _green_without_build(self):
        return [
            check_run(name, run_id=index)
            for index, name in enumerate(auditor.REQUIRED_CHECKS, start=1)
            if name != auditor.BUILD_CHECK
        ]

    def test_inapplicable_build_is_not_run_and_not_blocking(self):
        report = auditor.audit_verification(
            pull_request(),
            [commit(HEAD, "docs: readme")],
            self._green_without_build(),
            build_required="false",
            visual_required="false",
        )

        build = next(
            record
            for record in report["required_checks"]
            if record["name"] == auditor.BUILD_CHECK
        )
        self.assertEqual(build["status"], "NOT RUN")
        self.assertFalse(build["applicable"])
        self.assertFalse(build["blocking"])
        self.assertEqual(report["conditional_checks"][0]["status"], "NOT RUN")
        self.assertEqual(report["overall_status"], "VERIFIED")

    def test_an_observed_failure_outranks_the_inapplicability_proof(self):
        runs = [
            check_run(
                name,
                conclusion="failure" if name == auditor.BUILD_CHECK else "success",
                run_id=index,
            )
            for index, name in enumerate(auditor.REQUIRED_CHECKS, start=1)
        ]
        runs.append(check_run("Visual QA (shard 1/4)", conclusion="failure", run_id=20))
        report = auditor.audit_verification(
            pull_request(),
            [commit(HEAD, "docs: readme")],
            runs,
            build_required="false",
            visual_required="false",
        )

        build = next(
            record
            for record in report["required_checks"]
            if record["name"] == auditor.BUILD_CHECK
        )
        self.assertEqual(build["status"], "FAIL")
        self.assertNotIn("skip", build)
        self.assertEqual(report["conditional_checks"][0]["status"], "FAIL")
        self.assertEqual(report["overall_status"], "NOT VERIFIED")

    def test_required_build_that_did_not_run_still_blocks(self):
        report = auditor.audit_verification(
            pull_request(),
            [commit(HEAD, "fix: app")],
            self._green_without_build(),
            build_required="true",
            visual_required="true",
            # This test is about the shard group; the cinematic suite is proven
            # inapplicable so its absence cannot mask the shard decision.
            visual_cinematic_required="false",
        )

        build = next(
            record
            for record in report["required_checks"]
            if record["name"] == auditor.BUILD_CHECK
        )
        self.assertTrue(build["blocking"])
        self.assertEqual(report["overall_status"], "NOT VERIFIED")
        self.assertIn(auditor.BUILD_CHECK, " ".join(report["blocking_reasons"]))
        self.assertIn("Visual QA", " ".join(report["blocking_reasons"]))

    def test_applicable_visual_qa_shards_must_all_pass(self):
        runs = green_checks() + [
            check_run("Visual QA (shard %d/4)" % shard, run_id=20 + shard)
            for shard in range(1, 5)
        ]
        report = auditor.audit_verification(
            pull_request(),
            [commit(HEAD, "fix: render")],
            runs,
            build_required="true",
            visual_required="true",
            # This test is about the shard group; the cinematic suite is proven
            # inapplicable so its absence cannot mask the shard decision.
            visual_cinematic_required="false",
        )

        self.assertEqual(report["conditional_checks"][0]["status"], "PASS")
        self.assertEqual(report["overall_status"], "VERIFIED")
        runs[-1] = check_run("Visual QA (shard 4/4)", conclusion="failure", run_id=24)
        report = auditor.audit_verification(
            pull_request(),
            [commit(HEAD, "fix: render")],
            runs,
            build_required="true",
            visual_required="true",
            # This test is about the shard group; the cinematic suite is proven
            # inapplicable so its absence cannot mask the shard decision.
            visual_cinematic_required="false",
        )
        self.assertEqual(report["conditional_checks"][0]["status"], "FAIL")
        self.assertEqual(report["overall_status"], "NOT VERIFIED")


class CinematicApplicabilityTests(unittest.TestCase):
    """The cinematic Lucky Meter job is conditionally required on its own."""

    def _shards(self):
        return [
            check_run("Visual QA (shard %d/4)" % shard, run_id=20 + shard)
            for shard in range(1, 5)
        ]

    def _audit(self, runs, **applicability):
        options = {"build_required": "true", "visual_required": "true"}
        options.update(applicability)
        return auditor.audit_verification(
            pull_request(),
            [commit(HEAD, "fix: crystal ball copy")],
            green_checks() + runs,
            **options,
        )

    def _record(self, report, name):
        return next(
            record
            for record in report["conditional_checks"]
            if record["name"] == name
        )

    def test_a_proven_inapplicable_cinematic_suite_is_a_labelled_skip(self):
        report = self._audit(self._shards(), visual_cinematic_required="false")

        group = self._record(report, auditor.VISUAL_CHECK)
        cinematic = self._record(report, auditor.CINEMATIC_CHECK)
        # The shards still decide the group; the absent cinematic job cannot
        # turn a green group into NOT RUN.
        self.assertEqual(group["status"], "PASS")
        self.assertEqual(cinematic["status"], "NOT RUN")
        self.assertEqual(cinematic["skip"]["label"], auditor.qa_skip.LABEL)
        self.assertFalse(cinematic["applicable"])
        self.assertFalse(cinematic["blocking"])
        self.assertEqual(report["overall_status"], "VERIFIED")
        self.assertNotEqual(cinematic["status"], "PASS")

    def test_a_skipped_cinematic_run_is_accepted_only_when_proven_inapplicable(self):
        runs = self._shards() + [
            check_run(auditor.CINEMATIC_CHECK, conclusion="skipped", run_id=23)
        ]
        report = self._audit(runs, visual_cinematic_required="false")

        cinematic = self._record(report, auditor.CINEMATIC_CHECK)
        self.assertEqual(cinematic["status"], "NOT RUN")
        self.assertEqual(cinematic["skip"]["label"], auditor.qa_skip.LABEL)
        self.assertFalse(cinematic["blocking"])
        self.assertEqual(report["overall_status"], "VERIFIED")
        self.assertIn("SKIPPED — NOT APPLICABLE", auditor.render_markdown(report))

    def test_a_required_cinematic_suite_that_was_skipped_still_blocks(self):
        runs = self._shards() + [
            check_run(auditor.CINEMATIC_CHECK, conclusion="skipped", run_id=23)
        ]
        for required in ("true", "unknown"):
            report = self._audit(runs, visual_cinematic_required=required)
            group = self._record(report, auditor.VISUAL_CHECK)
            self.assertEqual(group["status"], "NOT RUN", required)
            self.assertNotIn("skip", group)
            self.assertTrue(group["blocking"])
            self.assertEqual(report["overall_status"], "NOT VERIFIED", required)
            self.assertIn("Visual QA", " ".join(report["blocking_reasons"]))

    def test_a_required_cinematic_job_that_never_ran_blocks(self):
        report = self._audit(self._shards(), visual_cinematic_required="true")

        group = self._record(report, auditor.VISUAL_CHECK)
        self.assertEqual(group["status"], "PASS")
        cinematic = self._record(report, auditor.CINEMATIC_CHECK)
        self.assertEqual(cinematic["status"], "NOT RUN")
        self.assertTrue(cinematic["blocking"])
        self.assertNotIn("skip", cinematic)
        self.assertEqual(report["overall_status"], "NOT VERIFIED")
        self.assertIn(auditor.CINEMATIC_CHECK, " ".join(report["blocking_reasons"]))

    def test_unknown_cinematic_applicability_still_requires_a_run(self):
        # `unknown` is not an inapplicability proof: Spec 263 US3 scenario 2
        # keeps a missing or skipped cinematic run blocking for `true` and
        # `unknown` alike. Only a positive `false` may excuse it.
        report = self._audit(self._shards(), visual_cinematic_required="unknown")

        cinematic = self._record(report, auditor.CINEMATIC_CHECK)
        self.assertEqual(cinematic["status"], "NOT RUN")
        self.assertTrue(cinematic["blocking"])
        self.assertNotIn("skip", cinematic)
        self.assertEqual(report["overall_status"], "NOT VERIFIED")
        self.assertIn(auditor.CINEMATIC_CHECK, " ".join(report["blocking_reasons"]))

    def test_an_observed_cinematic_failure_outranks_the_inapplicability_proof(self):
        runs = self._shards() + [
            check_run(auditor.CINEMATIC_CHECK, conclusion="failure", run_id=23)
        ]
        report = self._audit(runs, visual_cinematic_required="false")

        cinematic = self._record(report, auditor.CINEMATIC_CHECK)
        self.assertEqual(cinematic["status"], "FAIL")
        self.assertTrue(cinematic["blocking"])
        self.assertNotIn("skip", cinematic)
        self.assertEqual(report["overall_status"], "NOT VERIFIED")

    def test_a_passing_cinematic_run_is_reported_as_a_pass(self):
        runs = self._shards() + [check_run(auditor.CINEMATIC_CHECK, run_id=23)]
        report = self._audit(runs, visual_cinematic_required="false")

        cinematic = self._record(report, auditor.CINEMATIC_CHECK)
        self.assertEqual(cinematic["status"], "PASS")
        self.assertNotIn("skip", cinematic)
        self.assertFalse(cinematic["blocking"])
        self.assertEqual(report["overall_status"], "VERIFIED")

    def test_the_wait_expects_a_required_cinematic_job_and_not_an_inapplicable_one(self):
        self.assertIn(
            auditor.CINEMATIC_CHECK,
            auditor.expected_blocking_checks("true", "true", "true"),
        )
        # Only a positive inapplicability proof removes it from the wait. An
        # unknown classification can still be required, so it is waited for
        # too; otherwise the audit could publish NOT VERIFIED before the job
        # GitHub is about to create has had a chance to register.
        self.assertIn(
            auditor.CINEMATIC_CHECK,
            auditor.expected_blocking_checks("true", "true", "unknown"),
        )
        self.assertNotIn(
            auditor.CINEMATIC_CHECK,
            auditor.expected_blocking_checks("true", "true", "false"),
        )
        # An inapplicable browser group is never waited for at all.
        self.assertNotIn(
            auditor.CINEMATIC_CHECK,
            auditor.expected_blocking_checks("true", "false", "false"),
        )


class EmptyHeadShaTests(unittest.TestCase):
    def test_empty_head_sha_never_matches_runs_without_a_sha(self):
        runs = [
            check_run(name, sha="", run_id=index)
            for index, name in enumerate(auditor.REQUIRED_CHECKS, start=1)
        ]
        runs.append(
            check_run(auditor.CONDITIONAL_CHECKS[0], sha=EARLIER, run_id=99)
        )
        report = auditor.audit_verification(
            pull_request(sha=""), [commit(HEAD, "fix: current head")], runs
        )

        self.assertEqual(report["overall_status"], "NOT VERIFIED")
        for record in report["required_checks"]:
            self.assertEqual(record["status"], "NOT RUN")
            self.assertEqual(record["head_sha"], "")
        self.assertIn("no current head SHA", " ".join(report["blocking_reasons"]))

    def test_load_live_refuses_missing_head_sha_before_check_run_request(self):
        requested = []

        def fake_api_get(url, token):
            requested.append(url)
            return {"number": 42, "head": {"sha": ""}}

        def fake_paginate(url, token, key=None, limit=10):
            requested.append(url)
            return []

        with mock.patch.object(auditor, "_api_get", fake_api_get), mock.patch.object(
            auditor, "_paginate", fake_paginate
        ):
            with self.assertRaises(RuntimeError):
                auditor.load_live("owner/repo", 42, "token")

        self.assertFalse(any("/commits//" in url for url in requested))
        self.assertFalse(any("/check-runs" in url for url in requested))


class LiveLoadDeduplicationTests(unittest.TestCase):
    def test_runs_without_ids_are_deduplicated_safely(self):
        pr = pull_request()
        commits = [commit(HEAD, "fix: current head"), commit(EARLIER, "feat: earlier")]
        idless = {
            "name": "Visual QA",
            "head_sha": HEAD,
            "status": "completed",
            "conclusion": "success",
        }
        idless_duplicate = dict(idless)
        identified = check_run(
            "PR Scope Verification", sha=HEAD, run_id=7
        )
        identified_duplicate = dict(identified)
        runs_by_sha = {
            HEAD: [idless, identified],
            EARLIER: [idless_duplicate, identified_duplicate],
        }

        def fake_api_get(url, token):
            return pr

        def fake_paginate(url, token, key=None, limit=10):
            if "/check-runs" not in url:
                return commits
            sha = url.split("/commits/")[1].split("/check-runs")[0]
            return list(runs_by_sha.get(sha, []))

        with mock.patch.object(auditor, "_api_get", fake_api_get), mock.patch.object(
            auditor, "_paginate", fake_paginate
        ):
            loaded_pr, loaded_commits, loaded_runs = auditor.load_live(
                "owner/repo", 42, "token"
            )

        self.assertEqual(loaded_pr, pr)
        self.assertEqual(len(loaded_commits), 2)
        self.assertEqual(len(loaded_runs), 2)


class PollingDeadlineTests(unittest.TestCase):
    def _settled(self):
        return (pull_request(), [commit(HEAD, "fix: current head")], green_checks())

    def test_transient_error_is_retried_within_the_deadline(self):
        state = {"now": 0.0}
        calls = {"count": 0}
        sleeps = []

        def clock():
            return state["now"]

        def sleep(seconds):
            sleeps.append(seconds)
            state["now"] += seconds

        def loader(repo, pr_number, token):
            calls["count"] += 1
            if calls["count"] == 1:
                raise auditor.TransientApiError("GitHub API returned HTTP 502")
            return self._settled()

        auditor.wait_for_current_head(
            "owner/repo",
            42,
            "token",
            100,
            15,
            loader=loader,
            clock=clock,
            sleep=sleep,
        )

        self.assertEqual(calls["count"], 2)
        self.assertEqual(len(sleeps), 1)

    def test_persistent_errors_raise_after_the_deadline(self):
        state = {"now": 0.0}

        def clock():
            return state["now"]

        def sleep(seconds):
            state["now"] += seconds

        def loader(repo, pr_number, token):
            raise auditor.TransientApiError("GitHub API unavailable")

        with self.assertRaises(auditor.TransientApiError):
            auditor.wait_for_current_head(
                "owner/repo",
                42,
                "token",
                30,
                15,
                loader=loader,
                clock=clock,
                sleep=sleep,
            )

        self.assertLessEqual(state["now"], 30)

    def test_permanent_errors_are_not_retried(self):
        calls = {"count": 0}
        sleeps = []

        def loader(repo, pr_number, token):
            calls["count"] += 1
            raise RuntimeError("GitHub API request failed with HTTP 404")

        with self.assertRaises(RuntimeError):
            auditor.wait_for_current_head(
                "owner/repo",
                42,
                "token",
                100,
                15,
                loader=loader,
                clock=lambda: 0.0,
                sleep=sleeps.append,
            )

        self.assertEqual(calls["count"], 1)
        self.assertEqual(sleeps, [])

    def test_poll_sleep_never_overshoots_the_deadline(self):
        state = {"now": 0.0}
        sleeps = []

        def clock():
            return state["now"]

        def sleep(seconds):
            sleeps.append(seconds)
            state["now"] += seconds

        def loader(repo, pr_number, token):
            return (pull_request(), [commit(HEAD, "fix: current head")], [])

        auditor.wait_for_current_head(
            "owner/repo",
            42,
            "token",
            10,
            60,
            loader=loader,
            clock=clock,
            sleep=sleep,
        )

        self.assertTrue(sleeps)
        self.assertLessEqual(sum(sleeps), 10)
        self.assertLessEqual(max(sleeps), 10)


class SettlingWaitTests(unittest.TestCase):
    """The bounded wait the report workflow uses before it reads evidence.

    The workflow is triggered when the pull request is opened or edited and
    whenever one checker finishes, so the first run for a head normally sees its
    sibling checks queued, running or not yet created. These tests pin the
    behaviour the report now relies on: wait for the current head, follow a new
    head, and return at the deadline with honest evidence instead of a pass.
    """

    NEW = "c" * 40

    def _harness(self, responses, timeout=600, poll=15, **wait_options):
        state = {"now": 0.0}
        polls = []
        sleeps = []

        def clock():
            return state["now"]

        def sleep(seconds):
            sleeps.append(seconds)
            state["now"] += seconds

        def loader(repo, pr_number, token):
            index = len(polls)
            polls.append(index)
            if index >= len(responses):
                return responses[-1]
            return responses[index]

        auditor.wait_for_current_head(
            "owner/repo",
            42,
            "token",
            timeout,
            poll,
            loader=loader,
            clock=clock,
            sleep=sleep,
            **wait_options,
        )
        return {"polls": polls, "sleeps": sleeps, "now": state["now"]}

    def _pending_required(self, sha=HEAD):
        return [
            check_run(
                name,
                sha=sha,
                status="in_progress",
                conclusion=None,
                run_id=index,
            )
            for index, name in enumerate(auditor.REQUIRED_CHECKS, start=1)
        ]

    def test_pending_required_check_is_waited_for_until_it_completes(self):
        pending = self._pending_required()
        pending[0] = check_run(auditor.REQUIRED_CHECKS[0], run_id=1)
        settled = green_checks()
        run = self._harness(
            [
                (pull_request(), [commit(HEAD, "fix: head")], pending),
                (pull_request(), [commit(HEAD, "fix: head")], settled),
            ],
            visual_cinematic_required="false",
        )

        self.assertEqual(len(run["polls"]), 2)
        self.assertEqual(len(run["sleeps"]), 1)
        self.assertEqual(
            auditor.audit_verification(
                pull_request(),
                [commit(HEAD, "fix: head")],
                settled,
                visual_cinematic_required="false",
            )["overall_status"],
            "VERIFIED",
        )

    def test_early_snapshot_without_check_runs_is_not_verified_and_the_wait_polls_again(
        self,
    ):
        empty = (pull_request(), [commit(HEAD, "fix: head")], [])
        settled = (pull_request(), [commit(HEAD, "fix: head")], green_checks())

        # The trigger fires before GitHub has created the checks: publishing
        # that snapshot would report every required check NOT RUN.
        self.assertEqual(auditor.audit_verification(*empty)["overall_status"], "NOT VERIFIED")

        run = self._harness(
            [empty, empty, settled], visual_cinematic_required="false"
        )
        self.assertEqual(len(run["polls"]), 3)
        self.assertEqual(
            auditor.audit_verification(
                *settled, visual_cinematic_required="false"
            )["overall_status"],
            "VERIFIED",
        )

    def test_wait_continues_until_every_required_check_has_been_created(self):
        partial = [check_run(auditor.REQUIRED_CHECKS[0], run_id=1)]
        settled = green_checks()
        run = self._harness(
            [
                (pull_request(), [commit(HEAD, "fix: head")], partial),
                (pull_request(), [commit(HEAD, "fix: head")], partial),
                (pull_request(), [commit(HEAD, "fix: head")], settled),
            ]
        )

        self.assertEqual(len(run["polls"]), 3)

    def test_a_new_head_landing_during_the_wait_is_followed(self):
        commits = [commit(HEAD, "fix: head"), commit(self.NEW, "fix: follow-up")]
        old_head = (
            pull_request(),
            commits,
            self._pending_required(sha=HEAD),
        )
        new_head_pending = (
            pull_request(sha=self.NEW),
            commits,
            self._pending_required(sha=self.NEW),
        )
        new_head_settled = (
            pull_request(sha=self.NEW),
            commits,
            green_checks(sha=self.NEW),
        )

        run = self._harness([old_head, new_head_pending, new_head_settled])

        self.assertEqual(len(run["polls"]), 3)
        self.assertEqual(
            auditor.audit_verification(*new_head_settled)["pr"]["head_sha"], self.NEW
        )

    def test_a_required_visual_group_is_waited_for_until_it_is_created(self):
        # The audit starts before GitHub has created the matrix check runs. An
        # applicable browser group must be waited for even though nothing is
        # pending yet, or the audit reports a green application as NOT RUN.
        green_required = green_checks()
        with_shards = green_required + [
            check_run("Visual QA (shard %d/4)" % shard, run_id=20 + shard)
            for shard in range(1, 5)
        ]
        snapshot = (pull_request(), [commit(HEAD, "test: visual")], green_required)
        settled = (pull_request(), [commit(HEAD, "test: visual")], with_shards)

        self.assertEqual(
            auditor.audit_verification(
                *snapshot,
                visual_required="true",
                visual_cinematic_required="false",
            )["overall_status"],
            "NOT VERIFIED",
        )

        run = self._harness(
            [snapshot, settled],
            visual_required="true",
            visual_cinematic_required="false",
        )

        self.assertEqual(len(run["polls"]), 2)
        self.assertEqual(
            auditor.audit_verification(
                *settled,
                visual_required="true",
                visual_cinematic_required="false",
            )["overall_status"],
            "VERIFIED",
        )

    def test_a_required_visual_group_holds_the_wait_until_its_deadline(self):
        # A group that never appears must be reported honestly, not treated as
        # settled because every always-required check is already green.
        snapshot = (pull_request(), [commit(HEAD, "test: visual")], green_checks())

        run = self._harness([snapshot], timeout=60, poll=15, visual_required="true")

        self.assertLessEqual(run["now"], 60)
        self.assertGreater(len(run["polls"]), 1)
        report = auditor.audit_verification(*snapshot, visual_required="true")
        self.assertEqual(report["overall_status"], "NOT VERIFIED")
        self.assertIn("Visual QA", " ".join(report["blocking_reasons"]))

    def test_an_inapplicable_visual_group_does_not_hold_the_wait(self):
        run = self._harness(
            [(pull_request(), [commit(HEAD, "docs: readme")], green_checks())],
            timeout=600,
            visual_required="false",
        )

        self.assertEqual(len(run["polls"]), 1)
        self.assertEqual(run["sleeps"], [])

    def test_unknown_visual_applicability_does_not_hold_the_wait_for_a_missing_group(
        self,
    ):
        # Rollout: a trusted base without the classifier must not turn every
        # pull request into a thirty-minute wait for a conditional group.
        run = self._harness(
            [(pull_request(), [commit(HEAD, "fix: head")], green_checks())]
        )

        self.assertEqual(len(run["polls"]), 1)
        self.assertEqual(run["sleeps"], [])

    def test_a_pending_visual_qa_shard_keeps_the_wait_alive(self):
        pending = (
            green_checks()
            + [
                check_run(
                    "Visual QA (shard 1/4)",
                    status="in_progress",
                    conclusion=None,
                    run_id=21,
                )
            ]
            + [
                check_run("Visual QA (shard %d/4)" % shard, run_id=20 + shard)
                for shard in range(2, 5)
            ]
        )
        settled = green_checks() + [
            check_run("Visual QA (shard %d/4)" % shard, run_id=20 + shard)
            for shard in range(1, 5)
        ]
        run = self._harness(
            [
                (pull_request(), [commit(HEAD, "test: visual")], pending),
                (pull_request(), [commit(HEAD, "test: visual")], settled),
            ],
            visual_required="true",
            visual_cinematic_required="false",
        )

        self.assertEqual(len(run["polls"]), 2)

    def test_a_required_visual_group_waits_until_all_four_shards_exist(self):
        partial = green_checks() + [
            check_run("Visual QA (shard %d/4)" % shard, run_id=20 + shard)
            for shard in range(1, 3)
        ]
        settled = green_checks() + [
            check_run("Visual QA (shard %d/4)" % shard, run_id=20 + shard)
            for shard in range(1, 5)
        ]
        run = self._harness(
            [
                (pull_request(), [commit(HEAD, "test: visual")], partial),
                (pull_request(), [commit(HEAD, "test: visual")], settled),
            ],
            timeout=600,
            visual_required="true",
            visual_cinematic_required="false",
        )

        self.assertEqual(len(run["polls"]), 2)
        self.assertEqual(len(run["sleeps"]), 1)
        self.assertEqual(
            auditor.audit_verification(
                pull_request(),
                [commit(HEAD, "test: visual")],
                settled,
                build_required="true",
                visual_required="true",
                visual_cinematic_required="false",
            )["overall_status"],
            "VERIFIED",
        )
    def test_deadline_returns_pending_evidence_instead_of_hanging(self):
        pending = (pull_request(), [commit(HEAD, "fix: head")], self._pending_required())

        run = self._harness([pending], timeout=30, poll=15)

        self.assertLessEqual(run["now"], 30)
        report = auditor.audit_verification(*pending)
        self.assertEqual(report["overall_status"], "NOT VERIFIED")
        self.assertTrue(
            all(record["status"] == "PENDING" for record in report["required_checks"])
        )

    def test_docs_only_head_returns_as_soon_as_required_checks_are_settled(self):
        run = self._harness(
            [(pull_request(), [commit(HEAD, "docs: readme")], green_checks())]
        )

        self.assertEqual(len(run["polls"]), 1)
        self.assertEqual(run["sleeps"], [])

    def test_inapplicable_build_does_not_hold_the_wait_for_its_deadline(self):
        runs = [
            check_run(name, run_id=index)
            for index, name in enumerate(auditor.REQUIRED_CHECKS, start=1)
            if name != auditor.BUILD_CHECK
        ]
        run = self._harness(
            [(pull_request(), [commit(HEAD, "docs: readme")], runs)],
            timeout=600,
            build_required="false",
        )

        self.assertEqual(len(run["polls"]), 1)
        self.assertEqual(run["sleeps"], [])

    def test_cancelled_required_check_settles_the_wait_and_is_never_a_pass(self):
        runs = green_checks()
        runs[0] = check_run(
            auditor.REQUIRED_CHECKS[0], conclusion="cancelled", run_id=99
        )
        snapshot = (pull_request(), [commit(HEAD, "fix: head")], runs)

        run = self._harness([snapshot])

        self.assertEqual(len(run["polls"]), 1)
        self.assertEqual(
            statuses(auditor.audit_verification(*snapshot))[
                auditor.REQUIRED_CHECKS[0]
            ],
            "NOT RUN",
        )


class CommandLineTests(unittest.TestCase):

    def _fixture(self, pr, commits, check_runs):
        directory = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, directory, ignore_errors=True)
        for name, payload in (
            ("pr.json", pr),
            ("commits.json", commits),
            ("check-runs.json", check_runs),
        ):
            with open(os.path.join(directory, name), "w", encoding="utf-8") as handle:
                json.dump(payload, handle)
        return directory

    def _run(self, fixture_dir, summary_path, *extra):
        return subprocess.run(
            [
                sys.executable,
                str(Path(__file__).resolve().parent / "verify_pr_verification_status.py"),
                "--fixture-dir",
                fixture_dir,
                "--summary",
                summary_path,
                *extra,
            ],
            capture_output=True,
            text=True,
            check=False,
        )

    def test_skipped_head_exits_non_zero_and_writes_not_run_summary(self):
        fixture = self._fixture(
            pull_request(),
            [commit(HEAD, "fix: repair [skip ci]")],
            green_checks(sha=EARLIER),
        )
        summary = os.path.join(fixture, "summary.md")
        result = self._run(fixture, summary)

        self.assertEqual(result.returncode, 1, result.stderr)
        with open(summary, encoding="utf-8") as handle:
            self.assertIn("NOT RUN", handle.read())

    def test_verified_head_exits_zero(self):
        fixture = self._fixture(
            pull_request(),
            [commit(HEAD, "fix: verified current head")],
            green_checks(),
        )
        summary = os.path.join(fixture, "summary.md")
        result = self._run(
            fixture, summary, "--visual-cinematic-required", "false"
        )

        self.assertEqual(result.returncode, 0, result.stderr)
        with open(summary, encoding="utf-8") as handle:
            self.assertIn("VERIFIED", handle.read())

    def test_missing_token_and_repository_fails_closed(self):
        result = subprocess.run(
            [
                sys.executable,
                str(Path(__file__).resolve().parent / "verify_pr_verification_status.py"),
            ],
            capture_output=True,
            text=True,
            check=False,
            env={key: value for key, value in os.environ.items()
                 if key not in ("GH_TOKEN", "GITHUB_TOKEN")},
        )
        self.assertEqual(result.returncode, 2)
        self.assertIn("VERIFICATION AUDIT ERROR", result.stderr)


class WorkflowGuardTests(unittest.TestCase):
    def test_audit_wait_is_bounded_to_the_fifteen_minute_deadline(self):
        """The audit must produce a truthful result within 15 minutes.

        The wait is bounded to 810 s with 10-second polling inside a 15-minute
        job budget, while the browser and application jobs keep generous own
        timeouts so valid work is not killed. If a check has not settled at the
        deadline the audit reports NOT VERIFIED with honest PENDING/NOT RUN
        evidence instead of holding the PR for 30 minutes.
        """
        integrity = (
            REPO_ROOT / ".github" / "workflows" / "verification-integrity.yml"
        ).read_text(encoding="utf-8")
        visual_workflow = (
            REPO_ROOT / ".github" / "workflows" / "visual-qa.yml"
        ).read_text(encoding="utf-8")

        wait_seconds = int(re.search(r"--wait-seconds\s+(\d+)", integrity).group(1))
        poll_seconds = int(re.search(r"--poll-interval\s+(\d+)", integrity).group(1))
        job_timeout_minutes = int(
            re.search(r"timeout-minutes:\s*(\d+)", integrity).group(1)
        )
        verify_job = visual_workflow.split("\n  verify:\n", 1)[1].split(
            "\n  visual:\n", 1
        )[0]
        visual_job = visual_workflow.split("\n  visual:\n", 1)[1].split(
            "\n  visual-cinematic:\n", 1
        )[0]
        cinematic_job = visual_workflow.split("\n  visual-cinematic:\n", 1)[1]
        verify_timeout_minutes = int(
            re.search(r"timeout-minutes:\s*(\d+)", verify_job).group(1)
        )
        shard_timeout_minutes = int(
            re.search(r"timeout-minutes:\s*(\d+)", visual_job).group(1)
        )
        cinematic_timeout_minutes = int(
            re.search(r"timeout-minutes:\s*(\d+)", cinematic_job).group(1)
        )

        self.assertEqual(wait_seconds, 810)
        self.assertEqual(poll_seconds, 10)
        self.assertEqual(job_timeout_minutes, 15)
        self.assertGreater(job_timeout_minutes * 60, wait_seconds + 60)
        # Check jobs keep their own generous bounds: the shorter audit wait must
        # never kill valid browser/application work.
        self.assertEqual(verify_timeout_minutes, 25)
        self.assertEqual(shard_timeout_minutes, 25)
        self.assertEqual(cinematic_timeout_minutes, 20)
        self.assertNotIn("--wait-seconds 1800", integrity)

    def test_audit_workflow_cannot_be_silenced_by_skip_ci(self):
        workflow = (
            REPO_ROOT / ".github" / "workflows" / "verification-integrity.yml"
        ).read_text(encoding="utf-8")

        self.assertIn("pull_request_target:", workflow)
        self.assertNotIn("paths-ignore:", workflow)
        self.assertIn("--summary", workflow)
        self.assertIn("pull-requests: read", workflow)
        self.assertIn("checks: read", workflow)

    def test_a_late_successful_check_workflow_reruns_the_head_bound_audit(self):
        workflow = (
            REPO_ROOT / ".github" / "workflows" / "verification-integrity.yml"
        ).read_text(encoding="utf-8")

        self.assertIn("workflow_run:", workflow)
        workflow_run_section = workflow.split("workflow_run:", 1)[1].split(
            "permissions:", 1
        )[0]
        for upstream in (
            "Visual QA",
            "Validate OpenNext Repair",
            "PR Scope Verification",
            "Protected File Changes",
        ):
            self.assertIn("- %s" % upstream, workflow_run_section)
        self.assertIn("types: [completed]", workflow_run_section)
        # Never listen to its own completion, which would recurse.
        self.assertNotIn("- Verification Integrity", workflow_run_section)
        self.assertIn(
            "github.event.workflow_run.conclusion == 'success'", workflow
        )
        # A workflow_run event has no pull request number of its own; resolve
        # the open PR, then bind the fresh audit to that live PR and its head.
        self.assertIn("Resolve the pull request", workflow)
        self.assertIn("WORKFLOW_PR:", workflow)
        self.assertIn("WORKFLOW_BRANCH:", workflow)
        self.assertIn("steps.pr.outputs.number != ''", workflow)
        self.assertIn("ref: main", workflow)
        concurrency = workflow.split("concurrency:", 1)[1].split("jobs:", 1)[0]
        self.assertIn("github.event.workflow_run.pull_requests[0].number", concurrency)
        self.assertIn("github.event.workflow_run.head_branch", concurrency)
        self.assertIn("format('pr-{0}'", concurrency)

if __name__ == "__main__":
    unittest.main()
