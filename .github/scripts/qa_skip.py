#!/usr/bin/env python3
"""Shared contract for an authorized, proven-inapplicable QA skip.

A check may only be skipped when a trusted authority proves it cannot apply and
the skip states why. The individual item is rendered as
``SKIPPED — NOT APPLICABLE``; it is never rendered as ``PASSED``. When every
other applicable requirement passes, the category and the pull request check
still report success.

Authorities are closed: no PR text, label, waiver command or free-form reason
can create a skip. An unauthorized, unexplained or accidental skip stays
``NOT RUN``/``FAILED`` and can never make verification green.

* ``trusted-applicability-classifier`` — the base-branch path classifier proved
  that no changed path can affect the build or rendered output. Applies to any
  pull request.
* ``actor-inapplicable`` — a human-only attestation on an automation-authored
  pull request, where the human action cannot exist.
* ``verified-dependabot-maintenance`` — the narrow declarations that cannot
  apply to a verified Dependabot dependency update.
* ``verified-scheduled-documentation-updater`` — feature and submitter-only
  governance reporting that cannot apply to either established, path-locked
  GitHub Actions documentation-updater branch.
"""

from __future__ import annotations

import re
from pathlib import PurePosixPath

LABEL = "SKIPPED — NOT APPLICABLE"

TRUSTED_CLASSIFIER = "trusted-applicability-classifier"
ACTOR_INAPPLICABLE = "actor-inapplicable"
VERIFIED_DEPENDABOT_MAINTENANCE = "verified-dependabot-maintenance"
VERIFIED_SCHEDULED_DOCUMENTATION_UPDATER = "verified-scheduled-documentation-updater"
AUTHORITIES = (
    TRUSTED_CLASSIFIER,
    ACTOR_INAPPLICABLE,
    VERIFIED_DEPENDABOT_MAINTENANCE,
    VERIFIED_SCHEDULED_DOCUMENTATION_UPDATER,
)
MIN_REASON_LENGTH = 12
REASON_WORDING = re.compile(r"\b(todo|tbd|fill this in)\b|<[^>]+>", re.I)

DEPENDABOT_LOGIN = "dependabot[bot]"
DEPENDABOT_AUTHOR_EMAIL = "49699333+dependabot[bot]@users.noreply.github.com"
GITHUB_COMMITTER_EMAIL = "noreply@github.com"
LOCKFILES = frozenset({"pnpm-lock.yaml", "package-lock.json", "yarn.lock"})
MAINTENANCE_PATHS = frozenset({".github/dependabot.yml"})


class SkipError(ValueError):
    """A skip record cannot be trusted."""


def valid_reason(reason) -> bool:
    """Return True for a specific, non-placeholder reason."""
    if not isinstance(reason, str):
        return False
    text = reason.strip()
    if len(text) < MIN_REASON_LENGTH:
        return False
    return not REASON_WORDING.search(text)


def is_authorized(authority, reason) -> bool:
    """Return True only for a documented authority with a specific reason."""
    return isinstance(authority, str) and authority in AUTHORITIES and valid_reason(reason)


def record(authority: str, reason: str) -> dict:
    """Build one authorized skip record, rejecting anything untrusted."""
    if not is_authorized(authority, reason):
        raise SkipError(
            "an authorized skip needs a documented authority and a specific reason"
        )
    return {"authority": authority, "reason": reason.strip(), "label": LABEL}


def record_or_none(authority, reason):
    return record(authority, reason) if is_authorized(authority, reason) else None


def is_authorized_record(value) -> bool:
    if not isinstance(value, dict):
        return False
    return is_authorized(value.get("authority"), value.get("reason"))


def display_status(status: str, skip) -> str:
    """Render one item: an authorized skip keeps its own label, never a pass."""
    if is_authorized_record(skip):
        return LABEL
    return status


def _is_maintenance_path(path: str) -> bool:
    if path in MAINTENANCE_PATHS:
        return True
    name = PurePosixPath(path).name
    if name == "package.json" or name in LOCKFILES:
        # A dependency update may touch a nested workspace manifest as well as
        # the root one; neither can affect QA behaviour.
        return True
    return path.startswith(".github/workflows/") and path.endswith(
        (".yml", ".yaml")
    )


def dependabot_maintenance(pr, commits, files):
    """Prove that a pull request is a verified Dependabot maintenance update.

    Returns ``(verified, reason)``. Every condition must hold; a missing or
    malformed input is not verified, so the exemption fails closed.
    """
    if not isinstance(pr, dict):
        return False, "pull request metadata is missing"
    author = pr.get("user") if isinstance(pr.get("user"), dict) else {}
    if (author.get("login") or "").casefold() != DEPENDABOT_LOGIN:
        return False, "the author is not Dependabot"
    if (author.get("type") or "").casefold() != "bot":
        return False, "the Dependabot author is not a bot actor"
    if not isinstance(commits, list) or not commits:
        return False, "the pull request commit list is missing"
    for commit in commits:
        if not isinstance(commit, dict):
            return False, "the commit list contains a malformed record"
        top_author = commit.get("author") if isinstance(commit.get("author"), dict) else {}
        if (top_author.get("login") or "").casefold() != DEPENDABOT_LOGIN:
            return False, "a commit is not authored by Dependabot"
        author_email = (
            (commit.get("commit") or {}).get("author") or {}
        ).get("email") or ""
        committer_email = (
            (commit.get("commit") or {}).get("committer") or {}
        ).get("email") or ""
        if author_email.casefold() != DEPENDABOT_AUTHOR_EMAIL.casefold():
            return False, "a commit has an unexpected author email"
        if committer_email.casefold() != GITHUB_COMMITTER_EMAIL:
            return False, "a commit has an unexpected committer email"
    if not isinstance(files, list) or not files:
        return False, "the changed-file list is missing"
    for entry in files:
        if not isinstance(entry, dict) or not entry.get("filename"):
            return False, "the changed-file list contains a malformed record"
        if not _is_maintenance_path(entry["filename"]):
            return False, "the update changes a path outside dependency maintenance"
    return True, "verified Dependabot maintenance update"


GITHUB_ACTIONS_BOT = "github-actions[bot]"
DOCS_REFRESH_BRANCH = "auto/docs-refresh"
SPEC_KIT_UPDATE_BRANCH = "update/spec-kit"
SPEC_KIT_UPDATE_PATHS = frozenset({
    ".specify/init-options.json",
    ".specify/integration.json",
    ".specify/integrations/generic.manifest.json",
    ".specify/integrations/speckit.manifest.json",
    ".specify/.gitignore",
    ".specify/scripts/bash/setup-plan.sh",
    ".specify/scripts/bash/resolve-template.sh",
    ".specify/scripts/bash/check-prerequisites.sh",
    ".specify/scripts/bash/create-new-feature.sh",
    ".specify/scripts/bash/common.sh",
    ".specify/scripts/bash/setup-tasks.sh",
    ".specify/scripts/bash/markdown_sections.py",
    ".specify/templates/spec-template.md",
    ".specify/templates/plan-template.md",
    ".specify/templates/checklist-template.md",
    ".specify/templates/tasks-template.md",
    ".specify/templates/constitution-template.md",
})


def _under_branch_scope(branch, expected):
    return isinstance(branch, str) and (
        branch == expected or branch.startswith(expected + "/")
    )


def _safe_repo_path(path):
    if (
        not isinstance(path, str)
        or not path
        or path.startswith("/")
        or "\\" in path
        or "\x00" in path
    ):
        return False
    return not any(part in {"", ".", ".."} for part in path.split("/"))


def _is_docs_refresh_path(path):
    return path.startswith(".docs/")


def _is_spec_kit_updater_path(path):
    return path in SPEC_KIT_UPDATE_PATHS


def scheduled_documentation_updater(pr, files):
    """Verify one of the two established, path-locked scheduled updater PRs.

    This mirrors the trusted author, branch and changed-path rules in
    scripts/verify-speckit-task.sh. Unlike the Dependabot exception, updater
    provenance is established by the GitHub PR actor and the exact same-repo
    branch/path scope; commit author emails are intentionally not consulted.
    Missing or incomplete GitHub evidence always fails closed.
    """
    if not isinstance(pr, dict):
        return False, "pull request metadata is missing"

    author = pr.get("user") if isinstance(pr.get("user"), dict) else {}
    login = author.get("login")
    actor_type = author.get("type")
    if not isinstance(login, str) or login.casefold() != GITHUB_ACTIONS_BOT:
        return False, "the author is not github-actions[bot]"
    if not isinstance(actor_type, str) or actor_type.casefold() != "bot":
        return False, "the GitHub Actions author is not a bot actor"

    head = pr.get("head") if isinstance(pr.get("head"), dict) else {}
    base = pr.get("base") if isinstance(pr.get("base"), dict) else {}
    head_sha = head.get("sha")
    base_sha = base.get("sha")
    if (
        not isinstance(head_sha, str)
        or not head_sha
        or not isinstance(base_sha, str)
        or not base_sha
        or head_sha == base_sha
    ):
        return False, "the pull request head/base commit evidence is missing or empty"
    head_repo = head.get("repo") if isinstance(head.get("repo"), dict) else {}
    base_repo = base.get("repo") if isinstance(base.get("repo"), dict) else {}
    head_repo_name = head_repo.get("full_name")
    base_repo_name = base_repo.get("full_name")
    if (
        not isinstance(head_repo_name, str)
        or not head_repo_name
        or not isinstance(base_repo_name, str)
        or not base_repo_name
        or head_repo_name.casefold() != base_repo_name.casefold()
    ):
        return False, "the updater branch is not in the base repository"

    branch_name = head.get("ref")
    if _under_branch_scope(branch_name, DOCS_REFRESH_BRANCH):
        path_is_allowed = _is_docs_refresh_path
        scope_name = "documentation refresh"
    elif _under_branch_scope(branch_name, SPEC_KIT_UPDATE_BRANCH):
        path_is_allowed = _is_spec_kit_updater_path
        scope_name = "Spec Kit update"
    else:
        return False, "the head branch is not an established documentation-updater branch"

    if not isinstance(files, list) or not files:
        return False, "the changed-file list is missing or empty"
    changed_count = pr.get("changed_files")
    if type(changed_count) is not int or changed_count != len(files):
        return False, "the changed-file list is incomplete or its count does not match GitHub"

    seen = set()
    for entry in files:
        if not isinstance(entry, dict):
            return False, "the changed-file list contains a malformed record"
        path = entry.get("filename")
        if not _safe_repo_path(path):
            return False, "the changed-file list contains an unsafe or malformed path"

        status = (entry.get("status") or "").casefold()
        previous_path = entry.get("previous_filename")
        if status in {"renamed", "copied"} and not previous_path:
            return False, "GitHub rename/copy evidence is missing the previous filename"
        paths_to_check = [path]
        if previous_path is not None:
            if not _safe_repo_path(previous_path):
                return False, "the changed-file list contains an unsafe previous filename"
            paths_to_check.append(previous_path)

        for candidate in paths_to_check:
            if candidate in seen:
                return False, "the changed-file list contains a duplicate path"
            seen.add(candidate)
            if not path_is_allowed(candidate):
                return False, "the update changes a path outside the %s allowlist" % scope_name

    return True, "verified scheduled %s updater with exact changed-path scope" % scope_name
