#!/usr/bin/env python3
"""Audit whether a pull request's CURRENT head has real verification evidence.

The audit exists because a commit message containing a CI-skip directive (for
example ``[skip ci]``) makes GitHub skip the ``push``/``pull_request``
workflows for that commit. The pull request then shows the green checks of an
EARLIER commit, which can look like the latest commit passed verification when
in fact nothing ran against it.

Rules enforced here (fail closed):

* verification always describes ``pull_request.head.sha`` at audit time;
* check runs are matched to that exact head SHA, never to an earlier commit;
* a required check with no run on the current head is reported ``NOT RUN``;
* a check GitHub reports as ``skipped``/``neutral``/``cancelled`` is ``NOT RUN``,
  never ``PASS``;
* a CI-skip directive on the head commit fails the audit even if some check
  happens to be green;
* checks that legitimately do not apply to every pull request are audited and
  reported as ``NOT RUN`` but never counted as passed verification, and their
  existing workflow behaviour is unchanged;
* the bounded wait never returns while a blocking check is still missing or
  running, including an applicable browser group whose shards have not been
  created yet.

Only read-only GitHub REST calls are made. The token is read from the
environment and is never printed.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

import qa_skip

# Directives GitHub documents as skipping push/pull_request workflow runs.
SKIP_CI_DIRECTIVES = (
    "[skip ci]",
    "[ci skip]",
    "[no ci]",
    "[skip actions]",
    "[actions skip]",
)

PASS_CONCLUSIONS = frozenset({"success"})
FAIL_CONCLUSIONS = frozenset(
    {"failure", "timed_out", "action_required", "startup_failure"}
)
NOT_RUN_CONCLUSIONS = frozenset({"skipped", "neutral", "cancelled", "stale"})

# Checks that must run and pass on the current head. These correspond to the
# workflows that run for every pull request in this repository.
REQUIRED_CHECKS = (
    "Application Verification",
    "Validate OpenNext build artifacts",
    "PR Scope Verification",
)

# The build check is required unless the trusted classifier proves that no
# changed path can affect the build. ``unknown`` keeps today's required result.
BUILD_CHECK = "Validate OpenNext build artifacts"
VISUAL_CHECK = "Visual QA"
# Four regular Playwright shards report under the Visual QA prefix. Every shard
# is part of the verification evidence: a missing or renamed shard must never
# look complete just because the shards that did report passed.
VISUAL_SHARD_CHECKS = tuple(
    "%s (shard %d/4)" % (VISUAL_CHECK, shard) for shard in range(1, 5)
)
# The cinematic Lucky Meter suite reports as its own job inside the browser
# group. It can be proven inapplicable on its own, so it is audited separately
# from the shards: a genuinely not-applicable skip is an authorized skip, while
# a required, failed or unclassifiable one still blocks.
CINEMATIC_CHECK = "Visual QA (cinematic)"
CINEMATIC_SKIP_REASON = (
    "no changed path can affect the cinematic Lucky Meter experience"
)

# Checks that legitimately do not run for every pull request (for example
# Visual QA, whose own workflow classifies documentation-only changes). They are
# always audited and reported as NOT RUN when they did not run, but they never
# count as a passed verification or silently satisfy a requirement.
#
# Visual QA runs Playwright in parallel shards. Each shard is a separate check
# named after the group, so every shard is audited and any failed shard is
# reported as FAIL instead of hiding behind a green sibling.
CONDITIONAL_CHECKS = ("Visual QA",)
CONDITIONAL_CHECK_PREFIXES = ("Visual QA",)

REPO_PATTERN = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")
SKIP_CHECKS_TRAILER = re.compile(r"^\s*skip-checks:\s*true\s*$", re.IGNORECASE)


def detect_skip_ci_directives(message):
    """Return the CI-skip directives present in a commit message.

    Matching is case-insensitive and literal, so ``[skip city]`` is not a skip
    directive. All documented GitHub spellings are recognised, including the
    ``skip-checks: true`` trailer and commits authored by automation.
    """
    if not isinstance(message, str):
        return []
    lowered = message.lower()
    directives = [item for item in SKIP_CI_DIRECTIVES if item in lowered]
    if any(SKIP_CHECKS_TRAILER.match(line) for line in message.splitlines()):
        directives.append("skip-checks: true")
    return directives


def actor_is_bot(actor):
    """Recognise automated GitHub actors without trusting a display name."""
    if not isinstance(actor, dict):
        return False
    actor_type = (actor.get("type") or "").lower()
    login = (actor.get("login") or "").lower()
    return actor_type == "bot" or login.endswith("[bot]")


def _commit_record(commit):
    inner = commit.get("commit") if isinstance(commit.get("commit"), dict) else {}
    author = commit.get("author") if isinstance(commit.get("author"), dict) else {}
    message = inner.get("message") or ""
    return {
        "sha": commit.get("sha") or "",
        "message": message,
        "author": author.get("login") or "",
        "author_is_bot": actor_is_bot(author),
        "skip_directives": detect_skip_ci_directives(message),
    }


def check_status(check_run):
    """Classify one GitHub check run as PASS, FAIL, PENDING or NOT RUN."""
    status = (check_run.get("status") or "").lower()
    conclusion = (check_run.get("conclusion") or "").lower()
    if status != "completed":
        return "PENDING", "the run is %s, not completed" % (status or "unknown")
    if conclusion in PASS_CONCLUSIONS:
        return "PASS", "conclusion success on the current head"
    if conclusion in FAIL_CONCLUSIONS:
        return "FAIL", "conclusion %s" % conclusion
    if conclusion in NOT_RUN_CONCLUSIONS:
        return "NOT RUN", "conclusion %s is not verification" % conclusion
    return "NOT RUN", "conclusion %s is not verification" % (conclusion or "missing")


def _latest_run(runs):
    """Pick the newest run, so a failed re-run cannot hide behind an old pass."""
    return max(
        runs,
        key=lambda run: (
            run.get("completed_at") or run.get("started_at") or "",
            int(run.get("id") or 0),
        ),
    )


def is_conditional_check_name(name):
    """Match a conditional check or one of its parallel shards by prefix."""
    if name in CONDITIONAL_CHECKS:
        return True
    return any(name.startswith(prefix) for prefix in CONDITIONAL_CHECK_PREFIXES)


def is_audited_check_name(name):
    return name in REQUIRED_CHECKS or is_conditional_check_name(name)


def applicability(value):
    """Read a tri-state applicability value; anything unrecognised is unknown."""
    text = (value or "unknown").strip().lower()
    if text == "true":
        return True
    if text == "false":
        return False
    return None


def _audit_conditional(name, head_runs, stale_runs, head_directives, required_names=()):
    """Audit a conditional check and every shard that reports under its name.

    A single green shard must never stand in for the whole group: one failed or
    still-running shard makes the group FAIL or PENDING, and any required shard
    that never reported leaves the group NOT RUN instead of passing on a
    partial set.
    """
    required = tuple(required_names)
    if not head_runs:
        record = _audit_check(name, head_runs, stale_runs, head_directives)
        if required:
            record["detail"] = "%s; missing required check(s): %s" % (
                record["detail"],
                ", ".join(required),
            )
        return record

    evaluated = [(run, check_status(run)) for run in head_runs]
    failures = [
        (run, detail)
        for run, (status, detail) in evaluated
        if status == "FAIL"
    ]
    pending = [
        (run, detail)
        for run, (status, detail) in evaluated
        if status == "PENDING"
    ]
    observed_names = {(run.get("name") or "") for run in head_runs}
    missing = [expected for expected in required if expected not in observed_names]
    if failures:
        status = "FAIL"
        detail = "matching check(s) failed: %s" % "; ".join(
            "%s (%s)" % (run.get("name") or name, why) for run, why in failures
        )
        if missing:
            detail = "%s; missing required check(s): %s" % (
                detail,
                ", ".join(missing),
            )
    elif pending:
        status = "PENDING"
        detail = "matching check(s) still running: %s" % "; ".join(
            "%s (%s)" % (run.get("name") or name, why) for run, why in pending
        )
        if missing:
            detail = "%s; missing required check(s): %s" % (
                detail,
                ", ".join(missing),
            )
    elif missing:
        status = "NOT RUN"
        detail = "missing required check(s): %s; %d matching check(s) succeeded" % (
            ", ".join(missing),
            len(evaluated),
        )
    elif all(why == "PASS" for _, (why, _detail) in evaluated):
        status = "PASS"
        detail = "all %d matching check(s) succeeded" % len(evaluated)
    else:
        status = "NOT RUN"
        detail = "matching check(s) did not produce verification: %s" % "; ".join(
            "%s (%s)" % (run.get("name") or name, why) for run, (why, _detail) in evaluated
        )

    latest = _latest_run(head_runs)
    conclusions = sorted(
        {(run.get("conclusion") or "").lower() for run in head_runs if run.get("conclusion")}
    )
    return {
        "name": name,
        "status": status,
        "conclusion": ",".join(conclusions),
        "head_sha": latest.get("head_sha") or "",
        "detail": detail,
    }


def _cinematic_record(runs, head_directives):
    """Audit the cinematic job as a separate conditionally required check.

    Only called when the trusted classifier proved the suite inapplicable. An
    observed failure still fails and an observed pass is a pass; a missing run,
    or one GitHub reports as skipped, is recorded as an authorized
    inapplicability skip and is never a pass.
    """
    if runs:
        record = _audit_conditional(CINEMATIC_CHECK, runs, [], head_directives)
        record["requirement"] = "conditional"
        if record["status"] in ("PASS", "PENDING"):
            record["applicable"] = True
            record["blocking"] = False
        elif record["status"] == "FAIL":
            record["applicable"] = True
            record["blocking"] = True
        else:
            record["skip"] = qa_skip.record(
                qa_skip.TRUSTED_CLASSIFIER, CINEMATIC_SKIP_REASON
            )
            record["applicable"] = False
            record["blocking"] = False
        return record
    return {
        "name": CINEMATIC_CHECK,
        "status": "NOT RUN",
        "conclusion": "",
        "head_sha": "",
        "detail": CINEMATIC_SKIP_REASON,
        "skip": qa_skip.record(qa_skip.TRUSTED_CLASSIFIER, CINEMATIC_SKIP_REASON),
        "requirement": "conditional",
        "applicable": False,
        "blocking": False,
    }


def _audit_check(name, head_runs, stale_runs, head_directives):
    if head_runs:
        latest = _latest_run(head_runs)
        status, detail = check_status(latest)
        return {
            "name": name,
            "status": status,
            "conclusion": (latest.get("conclusion") or "").lower(),
            "head_sha": latest.get("head_sha") or "",
            "detail": detail,
        }

    if head_directives:
        detail = (
            "no run on the current head; the head commit message contains %s, "
            "so GitHub skipped the workflow" % ", ".join(head_directives)
        )
    elif stale_runs:
        earlier = _latest_run(stale_runs)
        detail = (
            "no run on the current head; only a run for earlier commit %s exists, "
            "which is not evidence for this head"
            % (earlier.get("head_sha") or "unknown")
        )
    else:
        detail = "no check run was recorded on the current head"
    return {
        "name": name,
        "status": "NOT RUN",
        "conclusion": "",
        "head_sha": "",
        "detail": detail,
    }


def audit_verification(
    pr,
    commits,
    check_runs,
    build_required="unknown",
    visual_required="unknown",
    visual_cinematic_required="unknown",
):
    """Build an evidence report for the pull request's current head.

    ``pr``, ``commits`` and ``check_runs`` use the GitHub REST response shapes.
    ``check_runs`` may be either a list or a ``{"check_runs": [...]}`` payload.

    ``build_required`` and ``visual_required`` are the trusted applicability
    decisions. ``false`` records the check as NOT RUN and not applicable, so it
    neither counts as a pass nor blocks. ``true`` makes a conditional check
    blocking. ``unknown`` preserves the documented default: the build is
    required (fail-closed) and the conditional browser group is audited but not
    blocking.

    ``visual_cinematic_required`` is the same tri-state for the cinematic Lucky
    Meter job alone. Only ``false`` accepts that job's skip as an authorized
    inapplicability; ``true`` and ``unknown`` keep it inside the audited browser
    group, so a required or unclassifiable cinematic suite that did not run
    remains a failure.
    """
    build_applicable = applicability(build_required)
    visual_applicable = applicability(visual_required)
    if isinstance(check_runs, dict):
        check_runs = check_runs.get("check_runs") or []
    if not isinstance(check_runs, list):
        check_runs = []
    if not isinstance(commits, list):
        commits = []

    head = pr.get("head") if isinstance(pr.get("head"), dict) else {}
    head_sha = head.get("sha") or ""
    author = pr.get("user") if isinstance(pr.get("user"), dict) else {}

    commit_records = [_commit_record(commit) for commit in commits]
    head_commit = next(
        (record for record in commit_records if record["sha"] == head_sha), None
    )
    head_directives = head_commit["skip_directives"] if head_commit else []

    # Only runs attached to the exact current head SHA can count as evidence.
    # Without a head SHA there is no current head to match, so nothing can
    # qualify: treating orphaned runs with a null SHA as head evidence would
    # corrupt the per-check records even though the overall result is blocked.
    if head_sha:
        on_head = [
            run for run in check_runs if (run.get("head_sha") or "") == head_sha
        ]
        stale = [
            run for run in check_runs if (run.get("head_sha") or "") != head_sha
        ]
    else:
        on_head = []
        stale = list(check_runs)

    def runs_named(name, collection):
        return [run for run in collection if (run.get("name") or "") == name]

    def runs_in_group(name, collection):
        return [run for run in collection if (run.get("name") or "").startswith(name)]

    required = []
    for name in REQUIRED_CHECKS:
        if name == BUILD_CHECK and build_applicable is False:
            observed = runs_named(name, on_head)
            if any(check_status(run)[0] == "FAIL" for run in observed):
                # An observed failure outranks the inapplicability proof.
                record = _audit_check(name, observed, [], head_directives)
                record["requirement"] = "conditional"
                record["applicable"] = True
                record["blocking"] = True
                required.append(record)
                continue
            record = {
                "name": name,
                "status": "NOT RUN",
                "conclusion": "",
                "head_sha": "",
                "detail": (
                    "the trusted classifier proved that no changed path can affect "
                    "the production build"
                ),
                "skip": qa_skip.record(
                    qa_skip.TRUSTED_CLASSIFIER,
                    "no changed path can affect the production build",
                ),
            }
            record["requirement"] = "conditional"
            record["applicable"] = False
            record["blocking"] = False
            required.append(record)
            continue
        record = _audit_check(
            name,
            runs_named(name, on_head),
            runs_named(name, stale),
            head_directives,
        )
        record["requirement"] = "always" if name != BUILD_CHECK else "required"
        record["applicable"] = True
        record["blocking"] = True
        required.append(record)

    conditional = []
    for name in CONDITIONAL_CHECKS:
        if visual_applicable is False:
            # A trusted inapplicability proof is an authorized skip of the
            # individual check. It is never recorded as a pass, but a run that
            # did execute and fail still wins.
            observed = runs_in_group(name, on_head)
            if any(check_status(run)[0] == "FAIL" for run in observed):
                record = _audit_conditional(name, observed, [], head_directives)
                record["requirement"] = "conditional"
                record["applicable"] = True
                record["blocking"] = True
                conditional.append(record)
                continue
            record = {
                "name": name,
                "status": "NOT RUN",
                "conclusion": "",
                "head_sha": "",
                "detail": (
                    "the trusted classifier proved that no changed path can affect "
                    "rendered output"
                ),
                "skip": qa_skip.record(
                    qa_skip.TRUSTED_CLASSIFIER,
                    "no changed path can affect rendered output",
                ),
            }
            record["requirement"] = "conditional"
            record["applicable"] = False
            record["blocking"] = False
            conditional.append(record)
            continue
        group_on_head = runs_in_group(name, on_head)
        cinematic_applicable = applicability(visual_cinematic_required)
        # Split the cinematic job out of the group only when it is proven
        # inapplicable; otherwise it stays a member of the group exactly as
        # before, so a required run that was skipped still fails the audit.
        cinematic_runs = [
            run for run in group_on_head if (run.get("name") or "") == CINEMATIC_CHECK
        ]
        audited_runs = (
            [
                run
                for run in group_on_head
                if (run.get("name") or "") != CINEMATIC_CHECK
            ]
            if cinematic_applicable is False
            else group_on_head
        )
        record = _audit_conditional(
            name,
            audited_runs,
            runs_in_group(name, stale),
            head_directives,
            required_names=VISUAL_SHARD_CHECKS if name == VISUAL_CHECK else (),
        )
        record["requirement"] = "conditional"
        record["applicable"] = True
        # A declared-required (or explicitly required) browser run is a real
        # requirement: if it did not run, the audit must fail rather than warn.
        # A run that did exist and was skipped, cancelled or neutral is also a
        # real unexplained skip: without a trusted inapplicability proof it can
        # never make the current head verified.
        unexplained_skip = bool(audited_runs) and record["status"] == "NOT RUN"
        record["blocking"] = visual_applicable is True or unexplained_skip
        conditional.append(record)
        if cinematic_applicable is False:
            conditional.append(_cinematic_record(cinematic_runs, head_directives))
        elif not cinematic_runs:
            # A required (or unclassifiable) job that never reported on this
            # head is a missing requirement, not a pass for the shards that did
            # run. Only a positive inapplicability proof may excuse it, which is
            # why ``unknown`` is blocking here exactly as it is for a skip.
            conditional.append(
                {
                    "name": CINEMATIC_CHECK,
                    "status": "NOT RUN",
                    "conclusion": "",
                    "head_sha": "",
                    "detail": (
                        "the trusted classifier did not prove the cinematic Lucky "
                        "Meter suite inapplicable for this change set, but no run "
                        "was recorded on the current head"
                    ),
                    "requirement": "conditional",
                    "applicable": True,
                    "blocking": True,
                }
            )

    other_checks = []
    for run in on_head:
        name = run.get("name") or ""
        if is_audited_check_name(name):
            continue
        status, detail = check_status(run)
        other_checks.append(
            {
                "name": name,
                "status": status,
                "conclusion": (run.get("conclusion") or "").lower(),
                "head_sha": run.get("head_sha") or "",
                "detail": detail,
            }
        )

    blocking_reasons = []
    if not head_sha:
        blocking_reasons.append("the pull request has no current head SHA")
    if head_sha and head_commit is None:
        blocking_reasons.append(
            "the current head %s is absent from the pull request commit list" % head_sha
        )
    if head_directives:
        blocking_reasons.append(
            "the head commit %s contains %s, so CI did not run for the current head"
            % (head_sha[:12] or "unknown", ", ".join(head_directives))
        )
    for record in required + conditional:
        if record.get("blocking") and record["status"] != "PASS":
            blocking_reasons.append(
                "%s: %s — %s"
                % (record["name"], record["status"], record["detail"])
            )

    skipped_commits = [
        record for record in commit_records if record["skip_directives"]
    ]

    return {
        "pr": {
            "number": pr.get("number"),
            "head_sha": head_sha,
            "head_ref": head.get("ref") or "",
            "author": author.get("login") or "",
            "author_is_bot": actor_is_bot(author),
        },
        "head_commit": head_commit,
        "skipped_commits": skipped_commits,
        "required_checks": required,
        "conditional_checks": conditional,
        "other_checks": other_checks,
        "stale_check_runs": [
            {
                "name": run.get("name") or "",
                "head_sha": run.get("head_sha") or "",
                "status": run.get("status") or "",
                "conclusion": run.get("conclusion") or "",
            }
            for run in stale
        ],
        "overall_status": "NOT VERIFIED" if blocking_reasons else "VERIFIED",
        "blocking_reasons": blocking_reasons,
    }


def render_markdown(report):
    """Render the report so every unrun check is visibly NOT RUN."""
    pr = report["pr"]
    lines = [
        "## Verification status: %s" % report["overall_status"],
        "",
        "- Pull request: #%s" % pr["number"],
        "- Current head: `%s`" % (pr["head_sha"] or "unknown"),
        "- Head author: `%s`%s"
        % (pr["author"] or "unknown", " (automation)" if pr["author_is_bot"] else ""),
        "",
    ]

    if report["head_commit"] and report["head_commit"]["skip_directives"]:
        lines.extend(
            [
                "> [!WARNING]",
                "> The head commit contains %s. GitHub skipped the "
                "`push`/`pull_request` workflows for this commit; checks shown "
                "for earlier commits are **not** evidence for the current head."
                % ", ".join("`%s`" % item for item in report["head_commit"]["skip_directives"]),
                "",
            ]
        )

    lines.append("| Check | Status | Evidence |")
    lines.append("| --- | --- | --- |")
    for record in report["required_checks"] + report["conditional_checks"]:
        if qa_skip.is_authorized_record(record.get("skip")):
            label = "authorized skip"
            shown = qa_skip.LABEL
        elif record.get("applicable") is False:
            label = "unverified applicability"
            shown = record["status"]
        elif record.get("requirement") == "conditional":
            label = "required when applicable" if record.get("blocking") else "conditional"
            shown = record["status"]
        else:
            label = "required"
            shown = record["status"]
        lines.append(
            "| %s (%s) | **%s** | %s |"
            % (record["name"], label, shown, record["detail"])
        )
    lines.append("")

    if report["skipped_commits"]:
        lines.append("Commits carrying a CI-skip directive:")
        lines.append("")
        for commit in report["skipped_commits"]:
            lines.append(
                "- `%s` by `%s`%s — %s"
                % (
                    commit["sha"][:12] or "unknown",
                    commit["author"] or "unknown",
                    " (automation)" if commit["author_is_bot"] else "",
                    ", ".join("`%s`" % item for item in commit["skip_directives"]),
                )
            )
        lines.append("")

    if report["stale_check_runs"]:
        lines.append(
            "Check runs attached to earlier commits were ignored and are not "
            "evidence for `%s`:" % (pr["head_sha"] or "the current head")
        )
        lines.append("")
        for run in report["stale_check_runs"]:
            lines.append(
                "- %s on `%s` (%s/%s)"
                % (
                    run["name"] or "unnamed",
                    (run["head_sha"] or "unknown")[:12],
                    run["status"] or "unknown",
                    run["conclusion"] or "none",
                )
            )
        lines.append("")

    if report["blocking_reasons"]:
        lines.append("Blocking reasons:")
        lines.append("")
        for reason in report["blocking_reasons"]:
            lines.append("- %s" % reason)
        lines.append("")

    lines.append(
        "A check is only `PASS` when GitHub reports a completed `success` run "
        "attached to the current head SHA. `NOT RUN` means the check did not "
        "run for the current head and must not be read as a pass. "
        "`SKIPPED — NOT APPLICABLE` is shown only for a trusted, reasoned "
        "inapplicability proof; it is never a pass, and the overall result stays "
        "verified when every other applicable check passed."
    )
    return "\n".join(lines) + "\n"


class TransientApiError(RuntimeError):
    """A GitHub API failure that may succeed if retried (5xx, network, bad JSON)."""


def _api_get(url, token):
    request = urllib.request.Request(
        url,
        headers={
            "Accept": "application/vnd.github+json",
            "Authorization": "Bearer %s" % token,
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "luckypickcanada-verification-audit",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        message = "GitHub API request failed with HTTP %s for %s" % (
            error.code,
            url.split("?")[0],
        )
        if error.code >= 500:
            raise TransientApiError(message) from None
        raise RuntimeError(message) from None
    except urllib.error.URLError as error:
        raise TransientApiError(
            "GitHub API request could not reach %s: %s"
            % (url.split("?")[0], error.reason)
        ) from None
    except json.JSONDecodeError:
        raise TransientApiError(
            "GitHub API returned invalid JSON for %s" % url.split("?")[0]
        ) from None


def _paginate(url, token, key=None, limit=10):
    items = []
    for page in range(1, limit + 1):
        separator = "&" if "?" in url else "?"
        payload = _api_get("%s%sper_page=100&page=%d" % (url, separator, page), token)
        if isinstance(payload, dict) and key:
            chunk = payload.get(key) or []
        elif isinstance(payload, list):
            chunk = payload
        else:
            chunk = []
        items.extend(chunk)
        if len(chunk) < 100:
            break
    return items



def _run_identity(run):
    """Identify a check run even when GitHub omits its numeric id.

    Deduplication must never silently drop a run just because its id is
    missing, and it must not re-append the same id-less run either. A stable
    field tuple is used only when no id is available.
    """
    run = run if isinstance(run, dict) else {}
    run_id = run.get("id")
    if run_id is not None:
        return ("id", run_id)
    return (
        "fields",
        run.get("name") or "",
        run.get("head_sha") or "",
        run.get("status") or "",
        run.get("conclusion") or "",
        run.get("started_at") or "",
        run.get("completed_at") or "",
    )


def load_live(repo, pr_number, token):
    base = "https://api.github.com/repos/%s" % repo
    pr = _api_get("%s/pulls/%d" % (base, pr_number), token)
    head_sha = (pr.get("head") or {}).get("sha") or ""
    # A missing head SHA cannot be audited and would build a malformed
    # /commits//check-runs path, so fail closed before requesting check runs.
    if not head_sha:
        raise RuntimeError(
            "pull request %d has no current head SHA; refusing to fetch check runs"
            % pr_number
        )
    commits = _paginate(
        "%s/pulls/%d/commits" % (base, pr_number), token
    )

    # Fetch check runs for the head commit and for every earlier commit in the
    # PR, so that stale runs (attached to earlier SHAs) can be reported as
    # audit evidence, matching fixture-mode behavior.
    shas = [head_sha]
    for commit in commits:
        sha = (commit or {}).get("sha")
        if sha and sha not in shas:
            shas.append(sha)

    check_runs = []
    seen = set()
    for sha in shas:
        runs = _paginate(
            "%s/commits/%s/check-runs" % (base, sha), token, key="check_runs"
        )
        for run in runs:
            identity = _run_identity(run)
            if identity in seen:
                continue
            seen.add(identity)
            check_runs.append(run)
    return pr, commits, check_runs


def load_fixture(directory):
    def read(name):
        with open(os.path.join(directory, name), encoding="utf-8") as handle:
            return json.load(handle)

    return read("pr.json"), read("commits.json"), read("check-runs.json")


def expected_required_checks(build_required="unknown"):
    """Required checks that must actually appear for this change set.

    A build proven inapplicable never runs, so waiting for it would only burn
    the whole deadline. ``unknown`` keeps the build expected, matching the
    audit's fail-closed default.
    """
    if applicability(build_required) is False:
        return tuple(name for name in REQUIRED_CHECKS if name != BUILD_CHECK)
    return REQUIRED_CHECKS


def expected_blocking_checks(
    build_required="unknown",
    visual_required="unknown",
    visual_cinematic_required="unknown",
):
    """Checks that must be observed and settled before the wait may return.

    The browser group is blocking only when the trusted classifier proves the
    change set can affect rendered output. A shard that was never created is
    indistinguishable from a shard that has not started, so an applicable group
    is waited for even before GitHub reports its first run. ``unknown`` keeps
    the historical behaviour: a missing group does not hold the wait, while any
    run that does exist is still waited for.
    """
    names = list(expected_required_checks(build_required))
    if applicability(visual_required) is True:
        names.append(VISUAL_CHECK)
        # A cinematic job that was never created is indistinguishable from one
        # that has not started, so a cinematic suite that is not proven
        # inapplicable is waited for. An inapplicable one is never waited for:
        # GitHub reports its skipped run almost immediately, and treating it as
        # expected would only hold the audit open.
        if applicability(visual_cinematic_required) is not False:
            names.append(CINEMATIC_CHECK)
    return tuple(names)


def expected_check_observed(name, on_head):
    """Whether the current head carries every run an expected check needs.

    The regular browser group reports under four per-shard names such as
    ``Visual QA (shard 1/4)``. All four distinct shard runs must exist before
    the group is settled; an earlier partial set is still missing work. The
    cinematic job is a separate exact name, so it is matched directly.
    """
    observed_names = {(run.get("name") or "") for run in on_head}
    if name == VISUAL_CHECK:
        return all(shard in observed_names for shard in VISUAL_SHARD_CHECKS)
    if name == CINEMATIC_CHECK:
        return name in observed_names
    if is_conditional_check_name(name):
        return any(
            observed_name == name or observed_name.startswith(name)
            for observed_name in observed_names
        )
    return name in observed_names


def wait_for_current_head(
    repo,
    pr_number,
    token,
    timeout_seconds,
    poll_seconds,
    *,
    build_required="unknown",
    visual_required="unknown",
    visual_cinematic_required="unknown",
    loader=None,
    clock=None,
    sleep=None,
):
    """Wait, bounded, for the current head's audited checks to settle.

    The pull request is re-read on every poll, so if a new commit lands while
    waiting the audit follows the new head instead of the stale one. Transient
    GitHub API errors are retried inside the same deadline; the final attempt's
    error is raised only once the deadline has passed. Sleeps are capped to the
    remaining time so the wait cannot overshoot its deadline.

    A check that is expected but not yet reported counts as unsettled. That
    covers the window before GitHub creates an applicable browser shard's check
    run, when nothing is pending but the group has clearly not finished. The
    caller's deadline must still outlast the longest expected job, because the
    wait returns at the deadline with honest evidence rather than hanging.
    """
    loader = loader or load_live
    clock = clock or time.monotonic
    sleep = sleep or time.sleep

    deadline = clock() + max(0, timeout_seconds)
    expected = expected_blocking_checks(
        build_required, visual_required, visual_cinematic_required
    )
    while True:
        try:
            pr, commits, check_runs = loader(repo, pr_number, token)
        except TransientApiError:
            remaining = deadline - clock()
            if remaining <= 0:
                raise
            sleep(min(max(1, poll_seconds), remaining))
            continue

        head_sha = (pr.get("head") or {}).get("sha") or ""
        head_commit = next(
            (item for item in commits if (item.get("sha") or "") == head_sha), None
        )
        head_message = ((head_commit or {}).get("commit") or {}).get("message") or ""
        # A skipped head cannot produce the required runs, so waiting is pointless.
        if detect_skip_ci_directives(head_message):
            return
        if isinstance(check_runs, dict):
            check_runs = check_runs.get("check_runs") or []
        on_head = [
            run for run in check_runs if (run.get("head_sha") or "") == head_sha
        ]
        unsettled = [
            run
            for run in on_head
            if is_audited_check_name(run.get("name") or "")
            and (run.get("status") or "").lower() != "completed"
        ]
        missing = [
            name for name in expected if not expected_check_observed(name, on_head)
        ]
        remaining = deadline - clock()
        if not unsettled and not missing:
            return
        if remaining <= 0:
            return
        sleep(min(max(1, poll_seconds), remaining))


def build_parser():
    parser = argparse.ArgumentParser(
        description=(
            "Report whether the pull request's current head has real, "
            "current-head verification evidence."
        )
    )
    parser.add_argument("--repo", help="owner/name of the repository")
    parser.add_argument("--pr", type=int, help="pull request number")
    parser.add_argument(
        "--fixture-dir",
        help="offline directory holding pr.json, commits.json and check-runs.json",
    )
    parser.add_argument("--summary", help="append the Markdown report to this file")
    parser.add_argument("--json", help="write the machine-readable report here")
    parser.add_argument(
        "--wait-seconds",
        type=int,
        default=0,
        help="bounded wait for the current head's checks to settle",
    )
    parser.add_argument(
        "--poll-interval", type=int, default=10, help="seconds between polls"
    )
    parser.add_argument(
        "--build-required",
        choices=("true", "false", "unknown"),
        default="unknown",
        help="trusted build applicability; unknown keeps the build required",
    )
    parser.add_argument(
        "--visual-required",
        choices=("true", "false", "unknown"),
        default="unknown",
        help="trusted visual applicability; true makes the browser group blocking",
    )
    parser.add_argument(
        "--visual-cinematic-required",
        choices=("true", "false", "unknown"),
        default="unknown",
        help=(
            "trusted cinematic Lucky Meter applicability; only false accepts "
            "its skip as an authorized inapplicability"
        ),
    )
    return parser


def main(argv=None):
    args = build_parser().parse_args(argv)

    try:
        if args.fixture_dir:
            pr, commits, check_runs = load_fixture(args.fixture_dir)
        else:
            if not args.repo or not REPO_PATTERN.match(args.repo):
                raise RuntimeError(
                    "a GitHub owner/name repository is required (--repo or --fixture-dir)"
                )
            if not args.pr or args.pr <= 0:
                raise RuntimeError("a positive pull request number is required")
            token = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
            if not token:
                raise RuntimeError(
                    "GH_TOKEN or GITHUB_TOKEN is required for a live audit"
                )
            if args.wait_seconds > 0:
                wait_for_current_head(
                    args.repo,
                    args.pr,
                    token,
                    args.wait_seconds,
                    args.poll_interval,
                    build_required=args.build_required,
                    visual_required=args.visual_required,
                    visual_cinematic_required=args.visual_cinematic_required,
                )
            pr, commits, check_runs = load_live(args.repo, args.pr, token)
    except RuntimeError as error:
        print("VERIFICATION AUDIT ERROR: %s" % error, file=sys.stderr)
        return 2

    report = audit_verification(
        pr,
        commits,
        check_runs,
        build_required=args.build_required,
        visual_required=args.visual_required,
        visual_cinematic_required=args.visual_cinematic_required,
    )
    markdown = render_markdown(report)
    print(markdown)

    if args.json:
        with open(args.json, "w", encoding="utf-8") as handle:
            json.dump(report, handle, indent=2, sort_keys=True)
            handle.write("\n")
    if args.summary:
        with open(args.summary, "a", encoding="utf-8") as handle:
            handle.write(markdown)

    return 0 if report["overall_status"] == "VERIFIED" else 1


if __name__ == "__main__":
    sys.exit(main())
