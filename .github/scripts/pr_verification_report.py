#!/usr/bin/env python3
"""One consolidated six-category verification report for a pull request.

The six categories are fixed. Every category is always rendered with exactly
one of the four report statuses: ``PASSED``, ``FAILED``, ``WARNING`` or
``NOT RUN``. No extra top-level category exists; the detailed findings of the
existing checkers (changed-code review, test quality, performance, Visual QA,
Code-scanning and dependency advisories) are kept as evidence inside the
category that owns them.

The PR description is the submitter's task summary and handoff: it carries the
declarations and documentation. This report publishes the checker results that
belong to the current PR HEAD. A declaration is reported as an attestation, not
as independent proof that the declared work happened.

Dependency-free and read-only: the workflow supplies GitHub evidence as JSON.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import PurePosixPath

import check_qa_pr_scope as scope
import checker_suite
import protected_file_approval as protected_approval
import qa_skip
import review_pr_changes

REPORT_MARKER = "<!-- qa-verification-report -->"
REPORT_TITLE = "PR verification report — six checker categories"
LIMIT = 60000

PASSED = "PASSED"
FAILED = "FAILED"
WARNING = "WARNING"
NOT_RUN = "NOT RUN"
STATUSES = (PASSED, FAILED, WARNING, NOT_RUN)

# The exact declarations the PR description must carry. Matching is exact: a
# close approximation (a hyphen instead of the em dash, different casing or a
# missing sentence) is not the required declaration.
QA_DECLARATION = (
    "Pre-Submission Code Quality Review: VERIFIED — Pre-check completed before PR submission."
)
PROTECTED_DECLARATION = (
    "Human Authorization: APPROVED — Protected-file changes are explicitly authorized "
    "by the user as part of the assigned task."
)
SCOPE_CHANGE_PHRASE = "Scope changed"

CATEGORIES = (
    ("qa-checker", "QA Checker"),
    ("pr-scope", "PR Scope Verification"),
    ("protected-files", "Protected File Changes"),
    ("verification-integrity", "Verification Integrity"),
    ("governance", "Governance and Workflow Verification"),
    ("dependency-health", "Dependency Health & Vulnerability Review"),
)
CATEGORY_NAMES = {key: name for key, name in CATEGORIES}

# Supporting results that belong to the QA Checker category. They are always
# rendered, so a missing or skipped result is visible instead of disappearing.
QA_SUPPORTING_CHECKS = (
    (
        "Application Verification",
        "full unit test suite and standalone TypeScript check",
    ),
    (
        "Visual QA (shard 1/6)",
        "Playwright visual regression shard 1 of 6",
    ),
    (
        "Visual QA (shard 2/6)",
        "Playwright visual regression shard 2 of 6",
    ),
    (
        "Visual QA (shard 3/6)",
        "Playwright visual regression shard 3 of 6",
    ),
    (
        "Visual QA (shard 4/6)",
        "Playwright visual regression shard 4 of 6",
    ),
    (
        "Visual QA (shard 5/6)",
        "Playwright visual regression shard 5 of 6",
    ),
    (
        "Visual QA (shard 6/6)",
        "Playwright visual regression shard 6 of 6",
    ),
    (
        "Visual QA (cinematic)",
        "Playwright cinematic suite on a dedicated single-worker runner",
    ),
    (
        "Validate OpenNext build artifacts",
        "production build, compiled CSS and the 495 MiB build-size gate",
    ),
)

PROTECTED_AUTHORIZATION_CHECK = "Protected File Authorization"

# Manifest and lockfile names that make a pull request a dependency change.
DEPENDENCY_MANIFEST = re.compile(
    r"(^|/)(package\.json|pnpm-lock\.yaml|package-lock\.json|yarn\.lock)$"
)
DEPENDENCY_CONFIG = ".github/dependabot.yml"
SEVERITY_ORDER = {"critical": 4, "high": 3, "medium": 2, "moderate": 2, "low": 1}

# Kept identical to .github/workflows/protected-files.yml. A regression test
# compares both lists so the two cannot drift apart silently.
PROTECTED_FILES = (
    "AGENTS.md",
    "next.config.mjs",
    "package.json",
    "pnpm-lock.yaml",
    "wrangler.jsonc",
    "tailwind.config.js",
    "postcss.config.cjs",
    "app/globals.css",
    "middleware.ts",
    ".github/workflows/deploy-open-next.yml",
    ".github/workflows/validate-open-next-repair.yml",
    ".github/workflows/refresh-docs.yml",
    "scripts/refresh-docs.js",
    ".github/workflows/protected-files.yml",
    ".github/scripts/agents_md_protection.py",
    ".github/scripts/test_agents_md_protection.py",
    ".github/scripts/protected_file_approval.py",
    ".github/scripts/test_protected_file_approval.py",
    "__tests__/agent-governance-single-source.test.js",
)

PLACEHOLDER = re.compile(
    r"\b(todo|tbd|fill this in|name each|describe the|replace with|list the completed|select the applicable)\b"
    r"|<[^>]+>",
    re.I,
)
# ``placeholder`` is legitimate prose in a filled declaration (for example,
# "the marker-first placeholder fallback is preserved"), so it is rejected only
# when the whole value is that marker rather than a sentence that uses it.
PLACEHOLDER_ONLY = re.compile(
    r"^[\W_]*placeholder(?:\s+(?:text|value|here|goes here))?[\W_]*$",
    re.I,
)
GOVERNANCE_LABELS = {
    "stages": "Spec Kit stages completed",
    "artifacts": "Spec Kit artifact paths",
    "task_groups": "Task groups selected",
    "library": "Library documents consulted",
    "memory": "Memory Bank",
}
GOVERNANCE_STAGE_WORDS = ("specify", "plan", "tasks", "implement")


class ReportError(ValueError):
    """The supplied evidence cannot be evaluated safely."""


def _plain_text(body):
    """Remove HTML comments so template guidance is not read as a declaration."""
    if not isinstance(body, str):
        return ""
    return re.sub(r"<!--.*?-->", "", body, flags=re.DOTALL)


def _label_line_value(line, label):
    """Return the inline value for an exact Markdown governance label, or None."""
    candidate = line.strip()
    while candidate:
        if candidate.startswith(">"):
            candidate = candidate[1:].lstrip()
        elif len(candidate) > 1 and candidate[0] in "-+*" and candidate[1].isspace():
            candidate = candidate[1:].lstrip()
        else:
            break

    # The colon is part of the label boundary. Do not accept explanatory text
    # such as "**Task groups selected** (.freebuff/):" as a declaration.
    prefixes = (
        f"**{label}:**",
        f"**{label}**:",
        f"__{label}:__",
        f"__{label}__:",
        f"{label}:",
    )
    for prefix in prefixes:
        if candidate[: len(prefix)].casefold() == prefix.casefold():
            return candidate[len(prefix):].strip()
    return None


def _label_value(body, label):
    """Return an exact governance declaration, including a following Markdown block."""
    lines = (body or "").splitlines()
    for index, line in enumerate(lines):
        inline = _label_line_value(line, label)
        if inline is None:
            continue
        if inline:
            return inline

        # Some template fields (notably Library documents consulted) use a
        # table or list below the label instead of a same-line value.
        block = []
        for following in lines[index + 1 :]:
            if any(
                _label_line_value(following, other_label) is not None
                for other_label in GOVERNANCE_LABELS.values()
            ):
                break
            value = following.strip()
            if not value:
                if block:
                    block.append("")
                continue
            if re.match(r"^#{1,6}(?:\s|$)", value) or value in {"---", "***", "___"}:
                break
            block.append(value)
        return "\n".join(block).strip()
    return ""


def _placeholder(value):
    text = (value or "").strip()
    if not text:
        return True
    return bool(PLACEHOLDER.search(text) or PLACEHOLDER_ONLY.match(text))


def _category(key, status, summary, details=None, attention=None, skipped=None):
    return {
        "id": key,
        "name": CATEGORY_NAMES[key],
        "status": status,
        "summary": summary,
        "details": list(details or []),
        "attention": list(attention or []),
        "skipped": list(skipped or []),
    }


def _flatten(records):
    flat = []
    for item in records if isinstance(records, list) else [records]:
        if isinstance(item, list):
            flat.extend(_flatten(item))
        else:
            flat.append(item)
    return flat


def _check_runs(evidence):
    records = evidence.get("check_runs")
    if isinstance(records, dict):
        records = records.get("check_runs")
    return [run for run in _flatten(records or []) if isinstance(run, dict)]


def _latest(runs):
    return max(
        runs,
        key=lambda run: (
            run.get("completed_at") or run.get("started_at") or "",
            int(run.get("id") or 0),
        ),
    )


def _run_status(run):
    """Classify one GitHub check run into the report vocabulary."""
    status = (run.get("status") or "").lower()
    conclusion = (run.get("conclusion") or "").lower()
    if status != "completed":
        return WARNING, "the run is %s, not completed" % (status or "unknown")
    if conclusion == "success":
        return PASSED, "conclusion success"
    if conclusion in {"failure", "timed_out", "action_required", "startup_failure"}:
        return FAILED, "conclusion %s" % conclusion
    return NOT_RUN, "conclusion %s is not verification" % (conclusion or "missing")


def _named_runs(evidence, name):
    head = _head_sha(evidence)
    if not head:
        return []
    runs = [
        run
        for run in _check_runs(evidence)
        if (run.get("name") or "") == name
        and (run.get("head_sha") or "") == head
    ]
    return runs


def _check_state(evidence, name):
    """Return (status, detail, latest_run) for one exact check name."""
    runs = _named_runs(evidence, name)
    if not runs:
        return NOT_RUN, "no run is attached to the current head", None
    latest = _latest(runs)
    status, detail = _run_status(latest)
    return status, detail, latest


def _head_sha(evidence):
    pr = evidence.get("pull_request") or {}
    head = pr.get("head") if isinstance(pr.get("head"), dict) else {}
    return head.get("sha") or ""


def _audit_records(evidence):
    """Index the current-head audit records by check name."""
    verification = evidence.get("verification")
    records = {}
    if not isinstance(verification, dict):
        return records
    for key in ("required_checks", "conditional_checks"):
        for record in verification.get(key) or []:
            if isinstance(record, dict) and record.get("name"):
                records[record["name"]] = record
    return records


def _supporting_rows(evidence):
    rows = []
    audited = _audit_records(evidence)
    for name, purpose in QA_SUPPORTING_CHECKS:
        status, detail, run = _check_state(evidence, name)
        # The audit records the browser group once as "Visual QA"; its shard
        # rows inherit that applicability so a docs-only change does not warn
        # merely because every shard is absent.
        record = audited.get(name) or (
            audited.get("Visual QA") if name.startswith("Visual QA") else None
        ) or {}
        applicable = record.get("applicable") is not False
        skip = record.get("skip")
        row = {
            "name": name,
            "purpose": purpose,
            "status": status,
            "detail": detail,
            "applicable": applicable,
            "requirement": record.get("requirement") or "",
            "head_sha": (run or {}).get("head_sha") or "",
            "url": (run or {}).get("html_url") or (run or {}).get("details_url") or "",
        }
        if not applicable:
            row["reason"] = record.get("detail") or "not applicable for this change set"
            if qa_skip.is_authorized_record(skip):
                # Authorized skip: the individual item keeps its own label. It is
                # never presented as a pass, and it is excluded from the
                # "incomplete coverage" warning because it cannot apply.
                row["skip"] = skip
                row["status"] = qa_skip.LABEL
            else:
                row["status"] = NOT_RUN
            if status == FAILED:
                # An observed failure outranks any claimed inapplicability.
                row["status"] = FAILED
                row["failure_overrides_skip"] = True
        rows.append(row)
    return rows


def _render_finding(item):
    path = item.get("path") or "unknown"
    line = item.get("line") or 1
    # ``review_pr_changes`` emits the matched source line as ``excerpt`` and a
    # short ``recommendation``; older evidence bundles used ``evidence`` and
    # ``suggestion``. Read both so a finding never renders an empty excerpt.
    evidence = item.get("excerpt") or item.get("evidence") or ""
    fix = (
        item.get("suggestion")
        or item.get("recommendation")
        or "Review the finding."
    )
    return "\n".join(
        [
            "- **%s · %s · %s** `%s:%s`"
            % (
                item.get("severity") or "warning",
                item.get("classification") or "potential",
                item.get("rule") or "finding",
                path,
                line,
            ),
            "  - What happened: %s" % (item.get("message") or ""),
            "  - Evidence: `%s`"
            % " ".join(str(evidence).split())[:200].replace("`", "'"),
            "  - Suggested fix: %s" % fix,
        ]
    )


def _finding_blocks(findings, limit=15):
    blocks = [_render_finding(item) for item in findings[:limit]]
    if len(findings) > limit:
        blocks.append(
            "_%d more finding(s) are recorded in the checker report and the job summary._"
            % (len(findings) - limit)
        )
    return blocks


def _findings_summary(findings):
    hard = sum(1 for item in findings if item.get("severity") in {"error", "hard"})
    confirmed = sum(1 for item in findings if item.get("classification") == "confirmed")
    return "%d finding(s), %d hard, %d confirmed" % (len(findings), hard, confirmed)


# ---------------------------------------------------------------------------
# 1. QA Checker
# ---------------------------------------------------------------------------


# ---------------------------------------------------------------------------
# CodeQL security evidence, reported inside the QA Checker category
# ---------------------------------------------------------------------------

# GitHub's code-scanning default setup has no workflow file in this repository.
# On each pull request it publishes a check run named exactly `CodeQL`, owned by
# the `github-advanced-security` app, against the pull request head SHA (verified
# on this repository: completed success "No new alerts in code changed by this
# pull request" and, on an earlier head, failure "N new alerts including ...").
# The per-alert detail comes from the open code-scanning alert list for the pull
# request, where each alert's SARIF `tool.name` is the only attribution between
# CodeQL and any other scanner. Both are needed: the check run proves the analysis
# ran for this head, the alert list proves what it found. Neither is a category of
# its own, and no check name here is invented or required.
CODEQL_CHECK = "CodeQL"
CODEQL_SCANNER = "CodeQL"
CODEQL_APP_SLUG = "github-advanced-security"


def _alert_scanner(alert):
    """Return the SARIF tool that produced a code-scanning alert."""
    tool = alert.get("tool") or {}
    return (tool.get("name") or "").strip() or "unknown"


def _codeql_alert_severity(alert):
    rule = alert.get("rule") or {}
    return (rule.get("security_severity_level") or rule.get("severity") or "unknown").casefold()


def _codeql_check_runs(evidence):
    """Return CodeQL default-setup runs attached to the exact current head."""
    runs = evidence.get("check_runs")
    if not isinstance(runs, list):
        return []
    head = _head_sha(evidence)
    selected = []
    for run in runs:
        if not isinstance(run, dict) or (run.get("name") or "").strip() != CODEQL_CHECK:
            continue
        if (run.get("head_sha") or "") != head:
            continue
        app = run.get("app") if isinstance(run.get("app"), dict) else {}
        slug = (app.get("slug") or "").strip()
        if slug and slug != CODEQL_APP_SLUG:
            continue
        selected.append(run)
    return selected


def codeql_security_evidence(evidence):
    """Summarize CodeQL's pull request evidence for the QA Checker category.

    Returns (outcome, details, attention). The outcome is one of:

    * ``unavailable`` - the analysis or the alert list cannot be read yet;
    * ``failed``      - a high/critical alert is open, or CodeQL itself failed;
    * ``warn``        - open alerts need triage;
    * ``clean``       - completed analysis and no open CodeQL alert.

    ``clean`` is impossible until a CodeQL check run for the exact current head
    has completed, so the report cannot publish a clean security result before
    the evidence exists. Unreadable evidence never becomes a pass.
    """
    details = []
    attention = []
    runs = _codeql_check_runs(evidence)
    completed = [run for run in runs if (run.get("status") or "") == "completed"]
    if not completed:
        if runs:
            states = ", ".join(sorted({(run.get("status") or "unknown") for run in runs}))
            details.append(
                "CodeQL evidence: the `%s` check run for this head has not completed (%s), so "
                "no CodeQL security result is available yet." % (CODEQL_CHECK, states)
            )
        else:
            details.append(
                "CodeQL evidence: GitHub's code-scanning default setup has no completed `%s` "
                "check run attached to this head, so no CodeQL security result is available "
                "yet." % CODEQL_CHECK
            )
        attention.append(
            "Wait for the `%s` check run to complete on the current head; until it does, this "
            "report does not claim a clean CodeQL result." % CODEQL_CHECK
        )
        return "unavailable", details, attention

    # The outcome follows the latest completed run on this exact head, as every
    # other check does. The workflow fetches runs with filter=all, so a re-run
    # leaves the superseded attempt behind; an older failure must not fail the
    # category after a newer successful analysis.
    latest = _latest(completed)
    conclusion = (latest.get("conclusion") or "").casefold()
    output = (latest.get("output") or {}) if isinstance(latest, dict) else {}
    title = (output.get("title") or "").strip()
    details.append(
        "CodeQL evidence: `%s` on head `%s` concluded %s%s."
        % (
            CODEQL_CHECK,
            (latest.get("head_sha") or "unknown")[:12],
            latest.get("conclusion") or "unknown",
            " (%s)" % title if title else "",
        )
    )

    alerts = evidence.get("alerts")
    if isinstance(alerts, dict):
        details.append(
            "CodeQL evidence: the open code-scanning alert list could not be read: %s."
            % (alerts.get("message") or "the API was unavailable")
        )
        attention.append(
            "Restore read access to code-scanning alerts, or triage CodeQL alerts in the "
            "Security tab; an unreadable alert list is not a clean result."
        )
        return "unavailable", details, attention
    if not isinstance(alerts, list):
        details.append(
            "CodeQL evidence: no open code-scanning alert list was supplied to this report."
        )
        attention.append(
            "Supply the open code-scanning alerts so CodeQL findings can be reviewed; missing "
            "evidence is not a clean result."
        )
        return "unavailable", details, attention

    # Each alert appears once in the list, so it is counted once. Attribution is
    # the SARIF tool name: only alerts whose tool is CodeQL are CodeQL findings,
    # so historical DevSkim alerts are never relabelled or counted as CodeQL.
    seen = set()
    open_alerts = []
    for item in alerts:
        if not isinstance(item, dict) or (item.get("state") or "open") != "open":
            continue
        key = item.get("number")
        if key is None:
            key = item.get("id")
        if key is None:
            instance = item.get("most_recent_instance") or {}
            key = item.get("fingerprint") or instance.get("fingerprint") or id(item)
        if key in seen:
            continue
        seen.add(key)
        open_alerts.append(item)

    by_scanner = {}
    for item in open_alerts:
        severities = by_scanner.setdefault(_alert_scanner(item), {})
        severity = _codeql_alert_severity(item)
        severities[severity] = severities.get(severity, 0) + 1

    codeql = by_scanner.get(CODEQL_SCANNER, {})
    codeql_open = sum(codeql.values())
    high = codeql.get("critical", 0) + codeql.get("high", 0)
    others = {name: counts for name, counts in by_scanner.items() if name != CODEQL_SCANNER}
    details.append(
        "CodeQL evidence: %d open alert(s) attributed to CodeQL (%s). Each alert is attributed "
        "to the scanner that produced it and counted once."
        % (
            codeql_open,
            ", ".join("%s: %d" % (name, count) for name, count in sorted(codeql.items()))
            or "none",
        )
    )
    if others:
        details.append(
            "Other code-scanning scanners, attributed to themselves and never counted as "
            "CodeQL findings: %s."
            % "; ".join(
                "%s: %s"
                % (
                    name,
                    ", ".join("%s: %d" % (sev, count) for sev, count in sorted(counts.items())),
                )
                for name, counts in sorted(others.items())
            )
        )

    if high:
        attention.append(
            "Resolve or explicitly disposition the %d high or critical CodeQL alert(s) before "
            "merge; they are never treated as a pass." % high
        )
        return "failed", details, attention
    if codeql_open:
        attention.append("Triage the %d open CodeQL alert(s) in the Security tab." % codeql_open)
        return "warn", details, attention
    if conclusion == "failure":
        attention.append(
            "The `%s` check run failed on this head while no CodeQL alert is open; inspect the "
            "analysis before treating the security result as clean." % CODEQL_CHECK
        )
        return "failed", details, attention
    if conclusion != "success":
        details.append(
            "CodeQL evidence: the latest `%s` check run on this head did not conclude success "
            "(%s), so its result is not a pass." % (CODEQL_CHECK, conclusion or "unknown")
        )
        attention.append("Inspect the `%s` check run on this head." % CODEQL_CHECK)
        return "warn", details, attention
    return "clean", details, attention


def qa_checker_category(evidence):
    pr = evidence.get("pull_request") or {}
    body = _plain_text(pr.get("body"))
    author = ((pr.get("user") or {}).get("login") or "")
    is_bot = author.endswith("[bot]")
    declaration_present = QA_DECLARATION in body
    details = []
    attention = []

    attestation_skip = None
    if is_bot:
        # A human-only attestation cannot exist on an automation-authored pull
        # request. That is an authorized actor-inapplicable skip, not a failure
        # and not a pass of the human action itself.
        attestation_skip = qa_skip.record(
            qa_skip.ACTOR_INAPPLICABLE,
            "a human pre-submission attestation cannot be given by an automation author",
        )
        details.append(
            "Human pre-submission attestation: **%s** (the author is `%s`). The "
            "supporting automated results still decide this category."
            % (qa_skip.LABEL, author)
        )
    elif declaration_present:
        details.append(
            "Pre-submission declaration present: the submitter attested that the personal "
            "code quality review was completed. Its presence is an attestation, not proof "
            "that the review was performed."
        )
    else:
        attention.append(
            "Add the exact declaration to the PR description: `%s`" % QA_DECLARATION
        )

    supporting = _supporting_rows(evidence)
    details.append(
        "Supporting automated results in this category: %s."
        % ", ".join("%s (%s)" % (row["name"], row["status"]) for row in supporting)
    )
    for row in supporting:
        if row.get("failure_overrides_skip"):
            details.append(
                "%s: FAILED — an observed failed run outranks the claimed "
                "inapplicability." % row["name"]
            )
        elif row.get("skip"):
            details.append(
                "%s: %s — %s."
                % (row["name"], qa_skip.LABEL, row.get("reason") or "not required")
            )
        elif row.get("applicable") is False:
            details.append(
                "%s: NOT RUN — the claimed inapplicability is not authorized: %s."
                % (row["name"], row.get("reason") or "no trusted reason supplied")
            )
        else:
            details.append(
                "%s: %s — %s." % (row["name"], row["status"], row["detail"])
            )

    # Security evidence lives in this category as supporting evidence, not as a
    # category of its own. CodeQL is the repository's remaining code-scanning
    # scanner (GitHub default setup); high and critical findings still fail QA.
    codeql_outcome, codeql_details, codeql_attention = codeql_security_evidence(evidence)
    details.extend(codeql_details)
    attention.extend(codeql_attention)

    findings = []
    try:
        files = evidence.get("files")
        review = review_pr_changes.review_files(files)
        findings.extend(
            {**item, "source": "changed-code review"} for item in review.get("findings", [])
        )
        review_status = (
            PASSED
            if review.get("status") == "PASS"
            else FAILED
            if review.get("status") == "FAIL"
            else NOT_RUN
        )
        details.append(
            "Automated changed-code review: %s — %s."
            % (review_status, _findings_summary(review.get("findings", [])))
        )
        if review.get("skipped_files"):
            details.append(
                "%d file(s) had no textual patch and were not examined by the changed-code review."
                % len(review["skipped_files"])
            )
        hard = [item for item in review.get("findings", []) if item.get("severity") in {"error", "hard"}]
    except review_pr_changes.ReviewError as error:
        review = {"status": "BLOCKED"}
        hard = []
        details.append("Automated changed-code review could not run: %s." % error)
        attention.append("Provide readable changed-file evidence so the changed-code review can run.")

    for mode, label in (
        ("test-quality", "Test quality"),
        ("performance", "Performance and resource cleanup"),
    ):
        try:
            mode_findings = (
                checker_suite.review_test_quality(evidence.get("files"))
                if mode == "test-quality"
                else checker_suite.review_performance(evidence.get("files"))
            )
        except Exception as error:  # noqa: BLE001 - evidence is untrusted input
            details.append("%s checker could not run: %s." % (label, error))
            attention.append("%s could not run against the supplied diff." % label)
            continue
        findings.extend({**item, "source": label} for item in mode_findings)
        details.append("%s supporting check: %d advisory finding(s)." % (label, len(mode_findings)))

    for block in _finding_blocks(findings):
        details.append(block)

    if (
        (not declaration_present and not is_bot)
        or hard
        or review.get("status") == "FAIL"
        or codeql_outcome == "failed"
    ):
        status = FAILED
    elif any(row["status"] == FAILED for row in supporting):
        status = FAILED
    elif codeql_outcome in {"unavailable", "warn"}:
        status = WARNING
    elif any(
        row["status"] in {WARNING, NOT_RUN} and row.get("applicable") is not False
        for row in supporting
    ):
        status = WARNING
    elif review.get("status") == "BLOCKED":
        status = WARNING
    else:
        status = PASSED

    for row in supporting:
        if row.get("applicable") is False:
            continue
        if row["status"] != PASSED:
            attention.append(
                "%s is %s on the current head: %s." % (row["name"], row["status"], row["detail"])
            )

    if status == PASSED and attestation_skip:
        summary = (
            "The human attestation is SKIPPED — NOT APPLICABLE for an automation author, and "
            "every supporting automated result passed."
        )
    elif status == PASSED:
        summary = "Declaration present, every supporting automated result passed, and CodeQL reports no open alert."
    elif status == FAILED and codeql_outcome == "failed":
        summary = "QA evidence failed: CodeQL security evidence on the current head is not clean."
    elif status == FAILED:
        summary = "Required QA evidence is missing or failed."
    elif status == WARNING:
        summary = "Incomplete coverage: at least one supporting result is not a pass."
    else:
        summary = "No supporting QA result is available for the current head."
    return _category(
        "qa-checker",
        status,
        summary,
        details,
        attention,
        skipped=[attestation_skip] if attestation_skip else [],
    )


# ---------------------------------------------------------------------------
# 7. Dependency Health & Vulnerability Review
# ---------------------------------------------------------------------------


def _changed_dependency_records(evidence):
    records = [
        record
        for record in _flatten(evidence.get("files") or [])
        if isinstance(record, dict)
    ]
    return [
        record
        for record in records
        if DEPENDENCY_MANIFEST.search(record.get("filename") or "")
    ]


def _version_tuple(value):
    match = re.search(r"(\d+)\.(\d+)\.(\d+)", str(value or ""))
    if not match:
        return ()
    return tuple(int(part) for part in match.groups())


def _added_dependencies(records):
    """Read changed dependency names and their highest added version."""
    found = {}
    for record in records:
        filename = record.get("filename") or ""
        patch = record.get("patch") or ""
        base = PurePosixPath(filename).name
        for line in patch.splitlines():
            if not line.startswith("+") or line.startswith("+++"):
                continue
            text = line[1:].strip().rstrip(",")
            if base == "package.json":
                match = re.match(r'^"(@?[^"]+)"\s*:\s*"([^"]+)"', text)
                if not match or match.group(1).startswith("$"):
                    continue
                if not re.match(
                    r"([~^<>=*\d]|workspace:|npm:|file:|link:|github:|https?:)",
                    match.group(2),
                ):
                    continue
                name, value = match.group(1), match.group(2)
            elif base in {"pnpm-lock.yaml", "package-lock.json", "yarn.lock"}:
                match = re.match(
                    r"^['\"]?((?:@[^/@'\"]+/)?[^@'\":\s]+)@([^'\":\s]+)['\"]?:?$",
                    text,
                )
                if not match:
                    continue
                name, value = match.group(1), match.group(2)
            else:
                continue
            version = _version_tuple(value)
            previous = found.get(name, ())
            found[name] = max(previous, version)
    return found


def _patched_version(alert):
    vulnerability = alert.get("security_vulnerability")
    vulnerability = vulnerability if isinstance(vulnerability, dict) else {}
    patched = vulnerability.get("first_patched_version")
    if not isinstance(patched, dict):
        return ()
    return _version_tuple(patched.get("identifier"))


def _alert_package(alert):
    dependency = alert.get("dependency")
    dependency = dependency if isinstance(dependency, dict) else {}
    package = dependency.get("package")
    package = package if isinstance(package, dict) else {}
    return (package.get("name") or alert.get("package_name") or "").strip()


def _alert_severity(alert):
    advisory = alert.get("security_advisory")
    advisory = advisory if isinstance(advisory, dict) else {}
    vulnerability = alert.get("security_vulnerability")
    vulnerability = vulnerability if isinstance(vulnerability, dict) else {}
    return (advisory.get("severity") or vulnerability.get("severity") or "").casefold()


def dependency_health_category(evidence):
    pr = evidence.get("pull_request") or {}
    author = ((pr.get("user") or {}).get("login") or "").casefold()
    records = _changed_dependency_records(evidence)
    filenames = {
        record.get("filename")
        for record in _flatten(evidence.get("files") or [])
        if isinstance(record, dict)
    }
    config_changed = DEPENDENCY_CONFIG in filenames
    manifest_changed = any(
        PurePosixPath(record.get("filename") or "").name == "package.json"
        for record in records
    )
    lock_changed = any(
        PurePosixPath(record.get("filename") or "").name
        in {"pnpm-lock.yaml", "package-lock.json", "yarn.lock"}
        for record in records
    )
    details = [
        "Known vulnerabilities are read from GitHub's Dependabot advisory alerts; that is a "
        "dependency-advisory source, separate from code scanning, so this category does not "
        "duplicate that evidence.",
        "Dependabot remains the scheduled weekly updater for npm/pnpm and GitHub Actions. This "
        "review runs on every pull request and does not depend on a Dependabot update having run.",
    ]
    attention = []

    if author == "dependabot[bot]":
        details.append(
            "This pull request is an applicable weekly Dependabot update; the same dependency "
            "health and advisory rules apply to it."
        )
    if config_changed:
        details.append(
            "`.github/dependabot.yml` is changed in this pull request. The weekly update schedule "
            "is expected to remain unchanged."
        )
        attention.append(
            "Confirm the Dependabot configuration change is intentional and separately authorized; "
            "its weekly schedule must stay in place."
        )

    alerts = evidence.get("dependabot_alerts")
    if isinstance(alerts, dict):
        message = alerts.get("message") or "the dependency advisory API was unavailable"
        details.append(
            "Dependency advisories could not be read: %s. Dependency-manifest health was still "
            "checked, but the known-vulnerability review did not run." % message
        )
        attention.append(
            "Restore access to Dependabot alerts or triage dependency advisories manually; this "
            "category is not a pass while the advisory source is unavailable."
        )
        return _category(
            "dependency-health",
            NOT_RUN,
            "The known-vulnerability review could not run, so no dependency-health pass is claimed.",
            details,
            attention,
        )
    if alerts is None:
        details.append(
            "No dependency-advisory evidence was supplied to this report, so known vulnerabilities "
            "could not be assessed."
        )
        attention.append(
            "Supply the Dependabot alert evidence and re-run the report; this category is not a pass."
        )
        return _category(
            "dependency-health",
            NOT_RUN,
            "No dependency-advisory evidence is available; the review did not run.",
            details,
            attention,
        )

    open_alerts = [
        alert
        for alert in alerts
        if isinstance(alert, dict) and (alert.get("state") or "open") == "open"
    ]
    alerts_for = {}
    by_package = {}
    for alert in open_alerts:
        name = _alert_package(alert)
        if not name:
            continue
        alerts_for.setdefault(name, []).append(alert)
        severity = _alert_severity(alert)
        if SEVERITY_ORDER.get(severity, 0) >= SEVERITY_ORDER.get(by_package.get(name, ""), 0):
            by_package[name] = severity
    high_repo = sum(
        1 for severity in by_package.values() if SEVERITY_ORDER.get(severity, 0) >= 3
    )

    if not records:
        details.append(
            "No dependency manifest or lockfile is changed by this pull request, so no dependency "
            "risk is attributed to it."
        )
        if by_package:
            details.append(
                "%d open dependabot advisory(ies) exist for packages this pull request does not "
                "change (%d high or critical). They are reported as context and are not attributed "
                "to, or failed against, this pull request." % (len(by_package), high_repo)
            )
        status = WARNING if config_changed else PASSED
        summary = (
            "No dependency change in this pull request; unrelated advisories do not fail it."
            if status == PASSED
            else "No dependency change, but the Dependabot configuration changed."
        )
        return _category("dependency-health", status, summary, details, attention)

    changed = _added_dependencies(records)
    names = set(changed)
    matched = {}
    addressed = 0
    for name in sorted(names & set(alerts_for)):
        version = changed.get(name) or ()
        still_open = []
        for alert in alerts_for[name]:
            patched = _patched_version(alert)
            if version and patched and version >= patched:
                # The changed version reaches the recorded first patched
                # release, so that advisory is addressed by this update.
                continue
            still_open.append(_alert_severity(alert))
        if still_open:
            matched[name] = max(
                still_open, key=lambda severity: SEVERITY_ORDER.get(severity, 0)
            )
        else:
            addressed += 1
    if matched:
        details.append(
            "Changed dependencies with open advisories: %s."
            % ", ".join(
                "%s (%s)" % (name, severity or "unknown")
                for name, severity in sorted(matched.items())
            )
        )
    else:
        details.append(
            "No open advisory matches a dependency added or changed by this pull request."
        )
    if addressed:
        details.append(
            "%d changed dependenc(ies) are at or above the recorded first patched version, so "
            "their open advisory is treated as addressed by this update." % addressed
        )
    if names:
        details.append(
            "Dependency names read from the changed manifest/lockfile: %s."
            % ", ".join(sorted(names)[:20])
        )
    else:
        details.append(
            "The changed dependency names could not be read from the supplied patches."
        )

    worst = max(
        (SEVERITY_ORDER.get(severity, 0) for severity in matched.values()), default=0
    )
    lockfile_missing = manifest_changed and bool(names) and not lock_changed
    if lockfile_missing:
        details.append(
            "`package.json` adds or changes dependencies but no lockfile is changed with it."
        )
        attention.append(
            "Regenerate the lockfile with the repository's package manager so package.json and "
            "pnpm-lock.yaml stay consistent."
        )

    if worst >= 3 and author != "dependabot[bot]":
        status = FAILED
        summary = "A dependency changed by this pull request has an open high or critical advisory."
        attention.append(
            "Update or remove the affected dependency, or record an approved disposition before merge."
        )
    elif worst:
        status = WARNING
        summary = (
            "The Dependabot update touches a dependency with an open advisory; confirm the new "
            "version reaches the patched release."
            if author == "dependabot[bot]"
            else "A dependency changed by this pull request has an open advisory that needs triage."
        )
        attention.append("Review the advisory and update or disposition the affected dependency.")
    elif lockfile_missing:
        status = WARNING
        summary = "The dependency manifest changed without its lockfile."
    elif not names and high_repo:
        status = WARNING
        summary = (
            "Dependencies changed, but their names could not be read, so open high or critical "
            "advisories could not be attributed."
        )
        attention.append(
            "Provide readable dependency patches or confirm manually that no changed dependency "
            "has an open high or critical advisory."
        )
    else:
        status = PASSED
        summary = (
            "Dependency changes in this pull request have no matching open advisory and keep the "
            "manifest and lockfile consistent."
        )
    if config_changed and status == PASSED:
        status = WARNING
        summary = "Dependencies are healthy, but the Dependabot configuration changed."
    return _category("dependency-health", status, summary, details, attention)


# ---------------------------------------------------------------------------
# 4. PR Scope Verification
# ---------------------------------------------------------------------------


def pr_scope_category(evidence):
    pr = evidence.get("pull_request")
    files = evidence.get("files")
    comments = evidence.get("comments") or []
    owner = evidence.get("owner") or ""
    try:
        report = scope.validate(pr, files, comments, owner, evidence.get("commits"))
    except (scope.ScopeError, ReportError) as error:
        return _category(
            "pr-scope",
            FAILED,
            "The scope declaration cannot be verified: %s" % error,
            ["The scope checker could not evaluate the declaration against the diff."],
            [
                "Fix the PR description scope declaration: %s" % error,
                "Keep every declared path exact and add one purpose per changed file.",
            ],
        )

    details = [
        "Changed paths checked: %d." % len(report.get("changed_paths", [])),
        "Every changed file has a declared purpose: %s."
        % (
            "yes"
            if report.get("file_purposes")
            else "n/a — the declaration is an authorized skip"
            if qa_skip.is_authorized_record(report.get("skip"))
            else "no"
        ),
        "Exact-path declaration, scope-expansion validation and owner-approval digests are "
        "enforced; a description alone never approves an expansion.",
    ]
    skipped = []
    if qa_skip.is_authorized_record(report.get("skip")):
        skipped.append(report["skip"])
        details.append(
            "QA scope declaration: **%s** — %s."
            % (qa_skip.LABEL, report["skip"]["reason"])
        )
    if report.get("scope_expansion"):
        details.append(
            "Scope expansion declared for: %s."
            % ", ".join(report["scope_expansion"])
        )
    if report.get("scope_change_statement"):
        details.append(
            "Declared \"%s\" explanation: %s."
            % (SCOPE_CHANGE_PHRASE, report["scope_change_statement"])
        )
    for name, approval in (report.get("approvals") or {}).items():
        details.append(
            "%s approval: %s (`%s`)."
            % (
                name,
                "APPROVED" if approval.get("approved") else "PENDING",
                approval.get("command"),
            )
        )
    if report.get("visual_changes"):
        details.append(
            "%d path(s) can affect rendering; automated Playwright verification is responsible "
            "for browser evidence and is not required from the submitter."
            % len(report["visual_changes"])
        )
    for warning in report.get("warnings") or []:
        details.append("Reviewer warning: %s" % warning)

    attention = list(report.get("errors") or [])
    if report.get("status") == "FAIL":
        status = FAILED
        summary = "The declared scope does not match the actual diff or a required approval is missing."
    elif report.get("warnings"):
        status = WARNING
        summary = "Scope matches the diff; a reviewer warning needs attention."
    else:
        status = PASSED
        summary = (
            "Verified Dependabot maintenance update: the QA scope declaration is skipped as "
            "not applicable, and no declared path is out of scope."
            if skipped
            else "Every changed file is declared with an accurate purpose."
        )
    return _category("pr-scope", status, summary, details, attention, skipped=skipped)


# ---------------------------------------------------------------------------
# 5. Protected File Changes
# ---------------------------------------------------------------------------


def protected_files_category(evidence):
    body = _plain_text((evidence.get("pull_request") or {}).get("body"))
    try:
        changed = scope.changed_paths(evidence.get("files"))
    except scope.ScopeError as error:
        return _category(
            "protected-files",
            FAILED,
            "Protected-file detection failed closed: %s" % error,
            ["The changed-file list could not be verified, so authorization cannot be assumed."],
            ["Repair the changed-file evidence; protected-file authorization cannot be skipped."],
        )

    protected_changed = sorted(path for path in changed if path in PROTECTED_FILES)
    details = []
    attention = []
    if not protected_changed:
        return _category(
            "protected-files",
            PASSED,
            "No protected files were changed; the human authorization gate is not required.",
            [
                "Protected-file detection, authorization requirements and fail-closed behaviour "
                "are unchanged."
            ],
        )

    details.append("Protected file(s) changed: %s." % ", ".join(protected_changed))
    # The owner authorizes exactly this head, this description and this file
    # list. The digest is built with the same module the gate verifies, so the
    # command rendered here is byte-identical to the one the gate checks.
    digest = protected_approval.authorization_digest(
        _head_sha(evidence),
        (evidence.get("pull_request") or {}).get("body"),
        protected_changed,
    )
    command = protected_approval.approval_command(digest)
    declaration_present = PROTECTED_DECLARATION in body
    gate_status, gate_detail, gate_run = _check_state(evidence, PROTECTED_AUTHORIZATION_CHECK)
    approval_present = False
    try:
        approval_present = protected_approval.owner_approved(
            evidence.get("comments"), evidence.get("owner") or "", digest
        )
    except protected_approval.ApprovalError:
        approval_present = False
    details.append(
        "Authorization is the repository owner's exact `/approve-protected-files <digest>` "
        "command, bound to this head, this description and these files; the description "
        "declaration is never authorization on its own."
    )
    maintenance, maintenance_reason = qa_skip.dependabot_maintenance(
        evidence.get("pull_request") or {},
        evidence.get("commits"),
        evidence.get("files"),
    )
    declaration_skip = None

    if declaration_present:
        details.append(
            "The required protected-file authorization declaration is present. It is the "
            "submitter's attestation and does not replace the human authorization gate."
        )
    elif maintenance:
        # The submitter declaration cannot apply to a verified Dependabot update.
        # The repository owner's authorization gate is never skipped.
        declaration_skip = qa_skip.record(
            qa_skip.VERIFIED_DEPENDABOT_MAINTENANCE,
            "a Dependabot maintenance update carries no human submitter declaration",
        )
        details.append(
            "Protected-file submitter declaration: **%s** (%s). The separate human "
            "authorization gate below is not skipped."
            % (qa_skip.LABEL, maintenance_reason)
        )
    else:
        attention.append(
            "Add the exact declaration to the PR description when the task explicitly authorizes "
            "the protected-file change: `%s`" % PROTECTED_DECLARATION
        )
    if gate_run:
        details.append(
            "`%s` on head `%s`: %s (%s)."
            % (
                PROTECTED_AUTHORIZATION_CHECK,
                (gate_run.get("head_sha") or "unknown")[:12],
                gate_status,
                gate_detail,
            )
        )
    else:
        details.append(
            "`%s` has no completed run on the current head, so the owner authorization "
            "gate has not recorded a result." % PROTECTED_AUTHORIZATION_CHECK
        )
    if approval_present:
        details.append(
            "The repository owner's authorization command for this head and description is "
            "present in the conversation."
        )
    else:
        details.append(
            "No authorization command for this head and description was found; the exact "
            "line to post is `%s`." % command
        )

    if gate_status == FAILED:
        status = FAILED
        summary = "The protected-file human authorization gate failed."
    elif not declaration_present and not declaration_skip:
        status = FAILED
        summary = "Protected files changed without the required authorization declaration."
    elif gate_status == PASSED:
        status = PASSED
        summary = (
            "Protected change authorized; the submitter declaration is SKIPPED — NOT "
            "APPLICABLE for this verified Dependabot update and the human authorization gate "
            "recorded approval."
            if declaration_skip
            else "Protected change declared and the human authorization gate recorded approval."
        )
    else:
        status = WARNING
        summary = (
            "Protected change; the repository owner's authorization is not yet recorded."
        )
        attention.append(
            "Post this exact command in the pull-request conversation as the repository "
            "owner, then let this report refresh: `%s`. This human authorization gate is "
            "separate from the description declaration, which is not approval. A new commit "
            "or a description edit requires a fresh command." % command
        )
    return _category(
        "protected-files",
        status,
        summary,
        details,
        attention,
        skipped=[declaration_skip] if declaration_skip else [],
    )


# ---------------------------------------------------------------------------
# 6. Verification Integrity
# ---------------------------------------------------------------------------


def _audit_status(record):
    """Translate the audit vocabulary into the six-category vocabulary."""
    status = (record.get("status") or "").upper()
    if status == "PASS":
        return PASSED
    if status == "FAIL":
        return FAILED
    if status == "PENDING":
        return WARNING
    return NOT_RUN


def verification_integrity_category(evidence):
    report = evidence.get("verification")
    if not isinstance(report, dict):
        return _category(
            "verification-integrity",
            NOT_RUN,
            "No current-head verification audit is available for this report.",
            [
                "The audit that matches check runs to the current HEAD SHA could not produce a "
                "report."
            ],
            ["Re-run the Verification Integrity audit for this pull request."],
        )

    pr = report.get("pr") if isinstance(report.get("pr"), dict) else {}
    head_sha = pr.get("head_sha") or ""
    current_head = _head_sha(evidence)
    required = report.get("required_checks")
    conditional = report.get("conditional_checks")
    stale = report.get("stale_check_runs") or []
    head_commit = (
        report.get("head_commit") if isinstance(report.get("head_commit"), dict) else {}
    )
    directives = head_commit.get("skip_directives") or []

    # Fail closed: an empty or malformed audit is not evidence that anything
    # ran. Every required record must also be readable.
    if (
        not isinstance(required, list)
        or not required
        or not all(isinstance(record, dict) for record in required)
        or not isinstance(conditional, list)
        or not all(isinstance(record, dict) for record in conditional)
    ):
        return _category(
            "verification-integrity",
            NOT_RUN,
            "The current-head verification audit is empty or malformed, so no result is claimed.",
            [
                "The audit must contain at least one required check and readable check lists.",
                "An empty or misshapen audit is never reported as passed.",
            ],
            ["Re-run the Verification Integrity audit for this pull request."],
        )
    if not current_head:
        return _category(
            "verification-integrity",
            FAILED,
            "The pull request has no current HEAD SHA, so verification cannot be proven.",
            ["No current head is available to match the audit against."],
            ["Re-run verification against the current head."],
        )
    if head_sha != current_head:
        return _category(
            "verification-integrity",
            FAILED,
            "The verification audit describes a different commit than the current PR HEAD.",
            [
                "Audit head: `%s`." % (head_sha or "missing"),
                "Current PR head: `%s`." % current_head,
                "An audit for another commit is never accepted as current-head evidence.",
            ],
            ["Re-run the verification audit against the current head."],
        )

    details = [
        "Results are audited against head `%s`." % head_sha,
        "Check runs attached to earlier commits are ignored and are never accepted as proof "
        "that the latest commit passed.",
    ]
    for record in required:
        details.append(
            "%s (required): %s — %s"
            % (
                record.get("name"),
                qa_skip.display_status(_audit_status(record), record.get("skip")),
                record.get("detail"),
            )
        )
    for record in conditional:
        details.append(
            "%s (conditional): %s — %s"
            % (
                record.get("name"),
                qa_skip.display_status(_audit_status(record), record.get("skip")),
                record.get("detail"),
            )
        )
    if stale:
        details.append(
            "%d check run(s) belong to earlier commits and were excluded: %s."
            % (
                len(stale),
                ", ".join(
                    "%s on %s" % (item.get("name") or "unnamed", (item.get("head_sha") or "unknown")[:12])
                    for item in stale[:10]
                ),
            )
        )

    attention = []
    # A proven-inapplicable check is reported as NOT RUN with its reason, but it
    # is not incomplete verification and must not warn or fail the category.
    required_statuses = [
        _audit_status(record)
        for record in required
        if record.get("applicable") is not False
    ]
    conditional_statuses = [
        _audit_status(record)
        for record in conditional
        if record.get("applicable") is not False
    ]
    observed = required_statuses + conditional_statuses
    no_runs = bool(observed) and all(status == NOT_RUN for status in observed)
    # A conditional check the trusted classifier made applicable and blocking
    # is a real requirement for this head. Unknown applicability is reported
    # as conditional but deliberately non-blocking by the audit, so the report
    # must not turn its NOT RUN into a contradiction.
    conditional_required = [
        record for record in conditional if record.get("blocking") is True
    ]

    if directives:
        status = FAILED
        summary = "The head commit carries a CI-skip directive, so its checks did not run."
        attention.append(
            "Remove the CI-skip directive and push a commit that runs the required checks."
        )
    elif FAILED in required_statuses or FAILED in conditional_statuses:
        status = FAILED
        summary = "At least one required check failed on the current head."
        attention.append("Fix the failed checks and re-run verification on the new head.")
    elif any(_audit_status(record) != PASSED for record in conditional_required):
        status = FAILED
        summary = "A check required for this change set did not pass on the current head."
        for record in conditional_required:
            if _audit_status(record) != PASSED:
                attention.append(
                    "%s is required for this change set but is %s: %s"
                    % (record.get("name"), _audit_status(record), record.get("detail"))
                )
    elif no_runs:
        status = NOT_RUN
        summary = "No verification result exists for the current head; that is not a pass."
        attention.append("Wait for the required checks to run on the current head.")
    elif any(item in {WARNING, NOT_RUN} for item in required_statuses):
        status = WARNING
        summary = "Required verification on the current head is incomplete."
        for record in required:
            if _audit_status(record) != PASSED:
                attention.append(
                    "%s is %s on the current head: %s"
                    % (record.get("name"), _audit_status(record), record.get("detail"))
                )
    elif any(item == WARNING for item in conditional_statuses):
        status = WARNING
        summary = "A conditional check is still running on the current head."
        attention.append("Wait for the running conditional checks to finish.")
    elif any(
        _audit_status(record) == NOT_RUN
        and record.get("blocking") is not True
        and not qa_skip.is_authorized_record(record.get("skip"))
        for record in conditional
    ):
        status = WARNING
        summary = (
            "A conditional check did not run and no trusted applicability decision explains "
            "why; that is not a pass."
        )
        for record in conditional:
            if (
                _audit_status(record) == NOT_RUN
                and record.get("blocking") is not True
                and not qa_skip.is_authorized_record(record.get("skip"))
            ):
                attention.append(
                    "%s is NOT RUN and its applicability is unproven: %s"
                    % (record.get("name"), record.get("detail"))
                )
    else:
        status = PASSED
        summary = "Every required check completed successfully against the current head."
        if any(item == NOT_RUN for item in conditional_statuses):
            details.append(
                "At least one conditional check did not run; it is shown as "
                "SKIPPED — NOT APPLICABLE with its trusted reason and is not counted as a pass."
            )

    unauthorized = [
        record
        for record in required + conditional
        if record.get("applicable") is False
        and not qa_skip.is_authorized_record(record.get("skip"))
    ]
    if unauthorized:
        status = FAILED
        summary = (
            "At least one check is recorded as not applicable without a trusted, reasoned "
            "skip authority."
        )
        for record in unauthorized:
            attention.append(
                "%s claims inapplicability without an authorized skip: %s"
                % (record.get("name"), record.get("detail"))
            )
    return _category(
        "verification-integrity",
        status,
        summary,
        details,
        attention,
        skipped=[
            record["skip"]
            for record in required + conditional
            if qa_skip.is_authorized_record(record.get("skip"))
        ],
    )


# ---------------------------------------------------------------------------
# 6. Governance and Workflow Verification
# ---------------------------------------------------------------------------


def governance_category(evidence):
    body = _plain_text((evidence.get("pull_request") or {}).get("body"))
    files = _flatten(evidence.get("files") or [])
    changed = {
        record.get("filename")
        for record in files
        if isinstance(record, dict) and record.get("filename")
    }

    values = {
        key: _label_value(body, label) for key, label in GOVERNANCE_LABELS.items()
    }
    missing = []
    attention = []
    details = [
        "Governance declarations in the PR description are submitter-reported. They are reported "
        "as available evidence and are never presented as facts proven by this checker."
    ]

    stages = values["stages"].casefold()
    absent_stages = [word for word in GOVERNANCE_STAGE_WORDS if word not in stages]
    if _placeholder(values["stages"]):
        missing.append(GOVERNANCE_LABELS["stages"])
    elif absent_stages:
        missing.append(
            "%s (missing: %s)"
            % (GOVERNANCE_LABELS["stages"], ", ".join(absent_stages))
        )
    else:
        details.append("Spec Kit stages declared: %s." % values["stages"])

    declared_artifacts = sorted(
        set(
            re.findall(
                r"(?:specs|\.specify/features)/[A-Za-z0-9._-]+/(?:spec|plan|tasks)\.md",
                values["artifacts"],
            )
        )
    )
    if _placeholder(values["artifacts"]):
        missing.append(GOVERNANCE_LABELS["artifacts"])
    else:
        absent = [
            path
            for path in declared_artifacts
            if PurePosixPath(path).name in {"spec.md", "plan.md", "tasks.md"}
            and path not in changed
        ]
        details.append(
            "Spec Kit artifacts declared: %s."
            % (", ".join(declared_artifacts) or "none named")
        )
        for name in ("spec.md", "plan.md", "tasks.md"):
            if not any(PurePosixPath(path).name == name for path in declared_artifacts):
                missing.append("%s (no artifact path named)" % GOVERNANCE_LABELS["artifacts"])
                break
        if absent:
            details.append(
                "Declared artifact(s) not present in this pull request diff: %s."
                % ", ".join(absent)
            )
            attention.append(
                "Confirm the declared Spec Kit artifacts are committed in this PR or correct the "
                "declared paths."
            )

    for key in ("task_groups", "library", "memory"):
        value = values[key]
        if _placeholder(value):
            missing.append(GOVERNANCE_LABELS[key])
        else:
            details.append("%s: %s" % (GOVERNANCE_LABELS[key], value.rstrip(".")) + ".")

    for label in missing:
        attention.append("Complete the required PR description reporting: %s." % label)

    maintenance, maintenance_reason = qa_skip.dependabot_maintenance(
        evidence.get("pull_request") or {},
        evidence.get("commits"),
        evidence.get("files"),
    )
    scheduled_updater, scheduled_updater_reason = (
        qa_skip.scheduled_documentation_updater(
            evidence.get("pull_request") or {},
            evidence.get("files"),
        )
        if not maintenance
        else (False, "the verified Dependabot exemption already applies")
    )
    governance_skip = None
    governance_skip_summary = ""
    if missing and maintenance:
        governance_skip = qa_skip.record(
            qa_skip.VERIFIED_DEPENDABOT_MAINTENANCE,
            "Spec Kit and Library reporting cannot apply to a Dependabot maintenance update",
        )
        governance_skip_summary = (
            "Verified Dependabot maintenance update: Spec Kit and Library reporting "
            "is %s." % qa_skip.LABEL
        )
        details.append(
            "Governance and Spec Kit reporting: **%s** (%s)."
            % (qa_skip.LABEL, maintenance_reason)
        )
        missing = []
        attention = [
            entry
            for entry in attention
            if not entry.startswith("Complete the required PR description reporting:")
        ]
    elif missing and scheduled_updater:
        governance_skip = qa_skip.record(
            qa_skip.VERIFIED_SCHEDULED_DOCUMENTATION_UPDATER,
            "feature Spec Kit artifacts and submitter-only reporting do not apply to a verified scheduled updater",
        )
        governance_skip_summary = (
            "Verified scheduled documentation updater: Spec Kit and Library reporting "
            "is %s." % qa_skip.LABEL
        )
        details.append(
            "Governance and Spec Kit reporting: **%s** (%s)."
            % (qa_skip.LABEL, scheduled_updater_reason)
        )
        missing = []
        attention = []

    if missing:
        status = FAILED
        summary = "Required governance and workflow reporting is missing from the PR description."
    elif attention:
        status = WARNING
        summary = "Governance reporting is present, but declared artifacts are not evidenced in this diff."
    elif governance_skip:
        status = PASSED
        summary = governance_skip_summary
    else:
        status = PASSED
        summary = (
            "Required governance declarations are present and the declared Spec Kit artifacts "
            "appear in this diff."
        )
    return _category(
        "governance",
        status,
        summary,
        details,
        attention,
        skipped=[governance_skip] if governance_skip else [],
    )


# ---------------------------------------------------------------------------
# Informational performance health (outside the six checker categories)
# ---------------------------------------------------------------------------

PERFORMANCE_GOOD = "GOOD"
PERFORMANCE_NEEDS_ATTENTION = "NEEDS ATTENTION"
PERFORMANCE_BAD = "BAD"
PERFORMANCE_NOT_ENOUGH_DATA = "NOT ENOUGH DATA"
PERFORMANCE_OUTCOMES = (
    PERFORMANCE_GOOD,
    PERFORMANCE_NEEDS_ATTENTION,
    PERFORMANCE_BAD,
    PERFORMANCE_NOT_ENOUGH_DATA,
)
PERFORMANCE_MEASURED_STATUSES = ("healthy", "strained", "critical")


def _finite_number(value):
    """Return a finite float, or None for anything the report cannot trust."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    try:
        # An oversized int raises OverflowError instead of returning inf, so an
        # untrusted snapshot must not be able to reach the formatter with it.
        number = float(value)
    except (OverflowError, TypeError, ValueError):
        return None
    if number != number or number in (float("inf"), float("-inf")):
        return None
    return number


def _format_number(value):
    text = "%.1f" % value
    return text[:-2] if text.endswith(".0") else text


_INLINE_WHITESPACE = re.compile(r"\s+")


def _inline_text(value, limit=300):
    """Collapse untrusted text so it cannot add a line to the report."""
    text = _INLINE_WHITESPACE.sub(" ", str(value or "")).strip().replace("`", "'")
    if len(text) > limit:
        text = text[: limit - 3].rstrip() + "..."
    return text


def _performance_snapshot(payload):
    """Accept a Workbench diagnostics payload, a wrapper or a bare snapshot."""
    if not isinstance(payload, dict):
        return None, None
    for key in ("monitor", "performance"):
        nested = payload.get(key)
        if isinstance(nested, dict):
            return nested, payload
    if "status" in payload or "evidence" in payload:
        return payload, payload
    return None, payload


def _performance_not_enough(explanation, **details):
    block = {
        "outcome": PERFORMANCE_NOT_ENOUGH_DATA,
        "explanation": explanation,
        "measured_fps": None,
        "target_fps": None,
        "tier": None,
        "status": None,
        "evidence": None,
        "source": None,
        "warnings": [],
        "samples": None,
        "window_ms": None,
        "commit_pinned": False,
    }
    block.update(details)
    # This helper always means "not enough data"; optional fields may be filled
    # in, but a caller can never turn it into a measured outcome.
    block["outcome"] = PERFORMANCE_NOT_ENOUGH_DATA
    block["explanation"] = explanation
    return block


def _performance_explanation(outcome, fps, target, thresholds):
    healthy = _finite_number(thresholds.get("healthyFps")) if isinstance(thresholds, dict) else None
    strained = (
        _finite_number(thresholds.get("strainedFps")) if isinstance(thresholds, dict) else None
    )
    if outcome == PERFORMANCE_GOOD:
        return "Measured delivery is inside the healthy band for the active %s fps plan." % (
            _format_number(target),
        )
    if outcome == PERFORMANCE_NEEDS_ATTENTION:
        if healthy is not None and fps < healthy:
            return (
                "Measured delivery is %.1f fps, below the %s fps healthy floor for the %s fps plan."
                % (fps, _format_number(healthy), _format_number(target))
            )
        if target is not None:
            # The monitor also strains on p95 frame time and long frames while
            # the rate is still above the floor, so the sentence must not
            # claim an fps shortfall that did not happen.
            return (
                "Measured delivery is %.1f fps; frame-time or long-frame limits for the %s fps "
                "plan were exceeded (see monitor warnings such as frame-time-p95-high or "
                "long-frame-ratio-high)." % (fps, _format_number(target))
            )
        return "Measured delivery is below the healthy band for the active plan."
    if outcome == PERFORMANCE_BAD:
        if strained is not None and fps < strained:
            return (
                "Measured delivery is %.1f fps, below the %s fps critical floor for the %s fps plan."
                % (fps, _format_number(strained), _format_number(target))
            )
        if target is not None:
            return (
                "Measured delivery is %.1f fps; frame-time or long-frame limits for the %s fps "
                "plan were critically exceeded (see monitor warnings such as "
                "frame-time-p95-high or long-frame-ratio-high)." % (fps, _format_number(target))
            )
        return "Measured delivery is below the critical band for the active plan."
    return ""


def performance_health_block(evidence):
    """Build one informational snapshot; it never affects the six categories."""
    if "performance" not in evidence or evidence.get("performance") is None:
        return _performance_not_enough(
            "No runtime frame-delivery snapshot was supplied. CI does not measure frame "
            "delivery, so no performance claim is made."
        )
    payload = evidence.get("performance")
    if isinstance(payload, dict) and payload.get("message"):
        message = _inline_text(payload["message"], 300)
        return _performance_not_enough(
            message or "The supplied performance evidence could not be read."
        )
    snapshot, wrapper = _performance_snapshot(payload)
    if snapshot is None:
        return _performance_not_enough(
            "The supplied performance evidence does not contain a monitor snapshot."
        )

    head = _head_sha(evidence)
    declared = None
    for source in (snapshot, wrapper or {}):
        if not isinstance(source, dict):
            continue
        for key in ("headSha", "head_sha", "commit"):
            if source.get(key):
                declared = str(source[key]).strip()
                break
        if declared:
            break
    if declared and head and declared.lower() != str(head).lower():
        return _performance_not_enough(
            "The snapshot was captured at %s, not at the current report head %s."
            % (declared[:12], str(head)[:12])
        )

    status = _inline_text(snapshot.get("status") or "", 40).lower()
    evidence_state = _inline_text(snapshot.get("evidence") or "", 40).lower()
    fps = _finite_number(snapshot.get("fps"))
    target = _finite_number(snapshot.get("targetFps"))
    thresholds = snapshot.get("thresholds")
    if not isinstance(thresholds, dict):
        thresholds = {}
    plan = wrapper.get("plan") if isinstance(wrapper, dict) else None
    if not isinstance(plan, dict):
        plan = snapshot.get("plan") if isinstance(snapshot.get("plan"), dict) else {}
    tier = (
        _inline_text(plan.get("tier"), 80)
        if isinstance(plan.get("tier"), str)
        else None
    ) or None
    source = (
        _inline_text(snapshot.get("source"), 80)
        if isinstance(snapshot.get("source"), str)
        else None
    ) or None
    warnings = []
    raw_warnings = snapshot.get("warnings")
    if not isinstance(raw_warnings, (list, tuple)):
        # A malformed warnings field is decoration, not a measurement; ignore it
        # rather than failing the whole report.
        raw_warnings = []
    for item in raw_warnings[:6]:
        if isinstance(item, str):
            warning = _inline_text(item, 120)
            if warning:
                warnings.append(warning)
    samples = _finite_number(snapshot.get("sampleCount"))
    window_ms = _finite_number(snapshot.get("windowMs"))
    common = {
        "target_fps": target,
        "tier": tier,
        "status": status or None,
        "evidence": evidence_state or None,
        "source": source,
        "warnings": warnings,
        "samples": samples,
        "window_ms": window_ms,
        "commit_pinned": bool(declared),
    }

    if status == "paused":
        return _performance_not_enough(
            "The active plan intentionally pauses frame delivery (%s), so there is no "
            "health measurement." % (", ".join(warnings) or "plan paused"),
            **common
        )
    if status == "idle":
        return _performance_not_enough(
            "The plan expects frames but the observed renderer stopped delivering them, so "
            "there is no current measurement.",
            **common
        )
    if status == "warming":
        return _performance_not_enough(
            "The monitor has not completed a sufficient measurement window yet.",
            **common
        )
    if status not in PERFORMANCE_MEASURED_STATUSES or evidence_state != "measured":
        return _performance_not_enough(
            "The snapshot does not contain a measured frame-delivery classification.",
            **common
        )
    if fps is None or fps <= 0 or target is None or target <= 0:
        return _performance_not_enough(
            "The snapshot does not contain a usable measured frame rate and plan target.",
            **common
        )

    healthy_floor = _finite_number(thresholds.get("healthyFps"))
    if status == "healthy" and healthy_floor is not None and fps < healthy_floor - 0.05:
        return _performance_not_enough(
            "The snapshot is internally inconsistent: it reports healthy at %.1f fps, below "
            "its own %s fps healthy floor." % (fps, _format_number(healthy_floor)),
            **common
        )
    if status == "healthy" and healthy_floor is None and fps < target * 0.5:
        return _performance_not_enough(
            "The snapshot is internally inconsistent: it reports healthy at %.1f fps for a "
            "%s fps plan." % (fps, _format_number(target)),
            **common
        )

    outcome = {
        "healthy": PERFORMANCE_GOOD,
        "strained": PERFORMANCE_NEEDS_ATTENTION,
        "critical": PERFORMANCE_BAD,
    }[status]
    block = dict(common)
    block.update(
        {
            "outcome": outcome,
            "measured_fps": fps,
            "explanation": _performance_explanation(outcome, fps, target, thresholds),
        }
    )
    return block


def _render_performance_health(block):
    lines = ["### Performance health (informational)", ""]
    lines.append("- Result: **%s**" % block.get("outcome"))
    fps = block.get("measured_fps")
    target = block.get("target_fps")
    if fps is not None and target:
        measurement = "%.1f fps against a %s fps plan target" % (fps, _format_number(target))
        if block.get("tier"):
            measurement += " (tier `%s`)" % block["tier"]
        lines.append("- Measured frame delivery: %s." % measurement)
    else:
        lines.append("- Measured frame delivery: not available.")
    if block.get("status"):
        monitor = "- Monitor state: `%s`; evidence `%s`" % (
            block["status"],
            block.get("evidence") or "unknown",
        )
        if block.get("source"):
            monitor += "; source `%s`" % block["source"]
        lines.append(monitor + ".")
    samples = block.get("samples")
    window_ms = block.get("window_ms")
    if samples and window_ms:
        lines.append(
            "- Samples: %d across the %s ms measurement window."
            % (int(samples), _format_number(window_ms))
        )
    if block.get("explanation"):
        lines.append("- %s" % _inline_text(block["explanation"], 500))
    if block.get("warnings"):
        lines.append(
            "- Monitor warnings: %s."
            % ", ".join("`%s`" % warning for warning in block["warnings"])
        )
    if block.get("outcome") != PERFORMANCE_NOT_ENOUGH_DATA and not block.get("commit_pinned"):
        lines.append(
            "- Commit binding: not supplied; the snapshot is informational and is not "
            "treated as current-head verification."
        )
    lines.append(
        "- Scope: informational only. It does not change the six checker categories, "
        "their gates or the PR status, and CI does not measure frame delivery."
    )
    lines.append("")
    return lines


# ---------------------------------------------------------------------------
# Report assembly and rendering
# ---------------------------------------------------------------------------


def build_report(evidence):
    """Build the six-category report from one evidence bundle."""
    if not isinstance(evidence, dict):
        raise ReportError("the evidence bundle must be a JSON object")
    pr = evidence.get("pull_request")
    if not isinstance(pr, dict):
        raise ReportError("the pull request evidence is missing")
    categories = [
        qa_checker_category(evidence),
        pr_scope_category(evidence),
        protected_files_category(evidence),
        verification_integrity_category(evidence),
        governance_category(evidence),
        dependency_health_category(evidence),
    ]
    expected = [key for key, _name in CATEGORIES]
    if [item["id"] for item in categories] != expected:
        raise ReportError("the report must contain exactly the six checker categories")
    for item in categories:
        if item["status"] not in STATUSES:
            raise ReportError("unsupported report status: %s" % item["status"])

    if any(item["status"] == FAILED for item in categories):
        overall = FAILED
    elif any(item["status"] == WARNING for item in categories):
        overall = WARNING
    elif any(item["status"] == NOT_RUN for item in categories):
        overall = NOT_RUN
    else:
        overall = PASSED

    return {
        "marker": REPORT_MARKER,
        "title": REPORT_TITLE,
        "pr_number": pr.get("number"),
        "head_sha": _head_sha(evidence),
        "overall_status": overall,
        "categories": categories,
        "supporting_checks": _supporting_rows(evidence),
        "performance_health": performance_health_block(evidence),
    }


def _supporting_status(row):
    if row.get("failure_overrides_skip"):
        return "FAILED — an observed failed run outranks the claimed inapplicability"
    if qa_skip.is_authorized_record(row.get("skip")):
        return qa_skip.LABEL
    if row.get("applicable") is False:
        return "NOT RUN — the claimed inapplicability is not authorized"
    return row["status"]


def _render_supporting_table(rows):
    lines = ["| Check | Purpose | Status on current head | Evidence |", "| --- | --- | --- | --- |"]
    for row in rows:
        evidence = row.get("url") or row.get("detail") or "no run"
        lines.append(
            "| %s | %s | **%s** | %s |"
            % (row["name"], row["purpose"], _supporting_status(row), evidence)
        )
    return lines


def render_comment(report, limit=LIMIT):
    """Render the one sticky consolidated report, always under the body cap."""
    head = report.get("head_sha") or "unknown"
    lines = [
        report["marker"],
        "## " + report["title"],
        "",
        "- Pull request: #%s" % report.get("pr_number"),
        "- Current PR head: `%s`" % head,
        "- Overall: **%s**" % report.get("overall_status"),
        "",
    ]
    lines.extend(
        _render_performance_health(
            report.get("performance_health")
            or _performance_not_enough("No performance snapshot was available.")
        )
    )
    lines.extend(
        [
            "The report is updated in place on every run and always describes the current head. "
            "A result from an earlier commit is never accepted as proof that the latest commit passed.",
            "",
            "| # | Checker category | Status | Summary |",
            "| --- | --- | --- | --- |",
        ]
    )
    for index, item in enumerate(report["categories"], start=1):
        lines.append(
            "| %d | %s | **%s** | %s |"
            % (index, item["name"], item["status"], item["summary"])
        )
    lines.extend(["", "### Supporting automated results (QA Checker)", ""])
    lines.extend(_render_supporting_table(report.get("supporting_checks") or []))

    attention = [
        (item["name"], item)
        for item in report["categories"]
        if item["status"] != PASSED and item.get("attention")
    ]
    lines.extend(["", "### Required attention", ""])
    if attention:
        for name, item in attention:
            lines.append("**%s — %s**" % (name, item["status"]))
            lines.append("")
            lines.extend("- %s" % entry for entry in item["attention"])
            lines.append("")
    else:
        lines.extend(["No category requires attention.", ""])

    for index, item in enumerate(report["categories"], start=1):
        lines.extend(
            [
                "### %d. %s — %s" % (index, item["name"], item["status"]),
                "",
                item["summary"],
                "",
            ]
        )
        if item.get("skipped"):
            lines.append(
                "Skipped (not applicable): %s."
                % "; ".join(
                    "%s (%s)" % (entry["reason"], entry["authority"])
                    for entry in item["skipped"]
                )
            )
            lines.append("")
        details = item.get("details") or []
        rendered = []
        for entry in details:
            if "\n" in entry:
                rendered.append(entry)
            else:
                rendered.append("- %s" % entry)
        lines.extend(rendered)
        lines.append("")

    lines.extend(
        [
            "---",
            "",
            "Category statuses are limited to `PASSED`, `FAILED`, `WARNING` and `NOT RUN`. "
            "An individual check that a trusted authority proves cannot apply is labelled "
            "`SKIPPED — NOT APPLICABLE` with its reason; it is never labelled `PASSED`, and "
            "the category and overall report stay successful only when every other applicable "
            "requirement passes. An unexplained, unauthorized or accidental skip is never "
            "successful, and an observed failure always outranks a claimed inapplicability. "
            "A missing, cancelled, incomplete or outdated result is never shown as passed. "
            "The PR description carries the submitter's declarations and documentation; this "
            "report publishes the checker results for the current head.",
        ]
    )
    body = "\n".join(lines).rstrip() + "\n"
    if len(body.encode("utf-8")) <= limit:
        return body

    # Drop detail blocks from the end of each category before ever truncating a
    # finding or the mandatory category table.
    for budget in (24, 16, 10, 6, 3, 1):
        trimmed = []
        for item in report["categories"]:
            item = dict(item)
            item["details"] = (item.get("details") or [])[:budget]
            trimmed.append(item)
        lines = [
            report["marker"],
            "## " + report["title"],
            "",
            "- Pull request: #%s" % report.get("pr_number"),
            "- Current PR head: `%s`" % head,
            "",
        ]
        lines.extend(
            _render_performance_health(
                report.get("performance_health")
                or _performance_not_enough("No performance snapshot was available.")
            )
        )
        lines.extend(
            [
                "| # | Checker category | Status | Summary |",
                "| --- | --- | --- | --- |",
            ]
        )
        for index, item in enumerate(trimmed, start=1):
            lines.append(
                "| %d | %s | **%s** | %s |"
                % (index, item["name"], item["status"], item["summary"])
            )
        lines.extend(["", "### Supporting automated results (QA Checker)", ""])
        lines.extend(_render_supporting_table(report.get("supporting_checks") or []))
        lines.extend(["", "### Category details", ""])
        for index, item in enumerate(trimmed, start=1):
            lines.extend(["#### %d. %s — %s" % (index, item["name"], item["status"]), ""])
            if item.get("skipped"):
                lines.append(
                    "- Skipped (not applicable): %s"
                    % "; ".join(entry["reason"] for entry in item["skipped"])
                )
            if item.get("attention"):
                lines.extend("- Needs attention: %s" % entry for entry in item["attention"])
            lines.extend(
                (entry if "\n" in entry else "- %s" % entry)
                for entry in item.get("details") or []
            )
            lines.append("")
        lines.append("_Detail blocks were shortened to keep this report under the size cap._")
        body = "\n".join(lines).rstrip() + "\n"
        if len(body.encode("utf-8")) <= limit:
            return body
    # Slice the encoded bytes, never the code points: the em dashes used in the
    # category headings are multi-byte, so a character slice can exceed the
    # byte budget. Decoding with ``ignore`` keeps the tail valid UTF-8.
    encoded = body.encode("utf-8")[: limit - 2]
    return encoded.decode("utf-8", errors="ignore") + "\n"


def _read_json(path):
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def _read_optional(path):
    if not path:
        return None
    try:
        return _read_json(path)
    except (OSError, json.JSONDecodeError):
        return None


def build_parser():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--pull-request", required=True, help="GitHub pull request JSON")
    parser.add_argument("--files", required=True, help="GitHub changed-file records JSON")
    parser.add_argument("--comments", help="GitHub issue comment records JSON")
    parser.add_argument("--owner", required=True, help="repository owner login")
    parser.add_argument("--checks", help="check runs JSON for the current head")
    parser.add_argument(
        "--commits", help="pull request commit records JSON (used for verified Dependabot skips)"
    )
    parser.add_argument("--verification", help="current-head verification audit JSON")
    parser.add_argument("--alerts", help="open code-scanning alerts JSON")
    parser.add_argument(
        "--dependency-alerts", help="open Dependabot dependency advisory records JSON"
    )
    parser.add_argument(
        "--performance",
        help="optional runtime frame-delivery snapshot JSON (informational)",
    )
    parser.add_argument("--comment", help="write the sticky pull request comment here")
    parser.add_argument("--summary", help="append the report to this Markdown file")
    parser.add_argument("--json", help="write the machine-readable report here")
    return parser


def main(argv=None):
    args = build_parser().parse_args(argv)
    try:
        evidence = {
            "pull_request": _read_json(args.pull_request),
            "files": _read_json(args.files),
            "comments": _read_json(args.comments) if args.comments else [],
            "owner": args.owner,
        }
    except (OSError, json.JSONDecodeError) as error:
        # Missing or unreadable evidence is a render error (2), not a failed
        # category (1); the workflow reports it separately.
        print("PR verification report could not be built: %s" % error, file=sys.stderr)
        return 2
    checks = _read_optional(args.checks)
    if checks is not None:
        evidence["check_runs"] = checks
    commits = _read_optional(args.commits)
    if commits is not None:
        evidence["commits"] = commits
    verification = _read_optional(args.verification)
    if verification is not None:
        evidence["verification"] = verification
    alerts = _read_optional(args.alerts)
    if alerts is not None:
        evidence["alerts"] = alerts
    elif args.alerts:
        evidence["alerts"] = {"message": "the code-scanning alerts could not be read"}
    dependency_alerts = _read_optional(args.dependency_alerts)
    if dependency_alerts is not None:
        evidence["dependabot_alerts"] = dependency_alerts
    elif args.dependency_alerts:
        evidence["dependabot_alerts"] = {
            "message": "the Dependabot alerts could not be read"
        }
    if args.performance:
        performance = _read_optional(args.performance)
        if performance is None:
            evidence["performance"] = {
                "message": "the supplied performance snapshot could not be read"
            }
        else:
            evidence["performance"] = performance

    try:
        report = build_report(evidence)
    except (
        OSError,
        json.JSONDecodeError,
        ReportError,
        scope.ScopeError,
        OverflowError,
        TypeError,
        ValueError,
    ) as error:
        print("PR verification report could not be built: %s" % error, file=sys.stderr)
        return 2

    markdown = render_comment(report)
    print(markdown)
    if args.comment:
        with open(args.comment, "w", encoding="utf-8") as handle:
            handle.write(markdown)
    if args.summary:
        with open(args.summary, "a", encoding="utf-8") as handle:
            handle.write(markdown)
    if args.json:
        with open(args.json, "w", encoding="utf-8") as handle:
            json.dump(report, handle, indent=2, sort_keys=True)
            handle.write("\n")
    return 0 if report["overall_status"] != FAILED else 1


if __name__ == "__main__":
    raise SystemExit(main())
