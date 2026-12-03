#!/usr/bin/env python3
"""Repository-owner authorization for protected-file changes.

A protected-file change is authorized by exactly one command posted by the
authenticated repository owner in the pull-request conversation:

    /approve-protected-files <digest>

The digest binds the change the owner is authorizing:

* the current pull-request head SHA, so a new commit invalidates it;
* the complete pull-request description text, so editing the description
  invalidates it;
* the exact, sorted list of protected files the pull request changes, so a
  different set of protected files is a different authorization.

The ``Human Authorization: APPROVED`` declaration in the description remains a
required attestation, but it is never authorization on its own: this module
never reads it. Only a comment written by the repository owner under the
owner's own GitHub identity can satisfy the gate.

The same module is used by ``.github/workflows/protected-files.yml`` and by
``pr_verification_report.py``, so the command the report shows the owner is
byte-identical to the digest the gate checks.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys

COMMAND = "approve-protected-files"

OWNER_APPROVAL_EXIT = 1


class ApprovalError(Exception):
    """The approval evidence could not be read or was inconsistent."""


def _sha256(payload: dict) -> str:
    encoded = json.dumps(
        payload, sort_keys=True, ensure_ascii=False, separators=(",", ":")
    )
    return hashlib.sha256(encoded.encode("utf-8")).hexdigest()


def protected_file_set(paths) -> list[str]:
    """Return the sorted, de-duplicated protected paths of a change set."""
    if paths is None:
        return []
    if isinstance(paths, str):
        paths = [paths]
    cleaned = {str(path).strip() for path in paths if str(path).strip()}
    return sorted(cleaned)


def authorization_digest(head_sha: str, body: str, protected_files) -> str:
    """Digest exactly the state the owner is asked to authorize."""
    return _sha256(
        {
            "command": COMMAND,
            "head_sha": (head_sha or "").strip(),
            "body": body if isinstance(body, str) else "",
            "protected_files": protected_file_set(protected_files),
        }
    )


def approval_command(digest: str) -> str:
    """The one exact line the owner posts; nothing else authorizes."""
    return "/%s %s" % (COMMAND, digest)


def owner_approved(comments, owner: str, digest: str) -> bool:
    """True only for the owner's own comment carrying the exact command line."""
    if not isinstance(comments, list):
        raise ApprovalError("GitHub issue-comment evidence is malformed")
    expected = approval_command(digest)
    for comment in comments:
        if not isinstance(comment, dict):
            continue
        user = comment.get("user") or {}
        body = comment.get("body")
        if (
            isinstance(user, dict)
            and (user.get("login") or "").casefold() == (owner or "").casefold()
            and bool(owner)
            and isinstance(body, str)
            and any(line.strip() == expected for line in body.splitlines())
        ):
            return True
    return False


def _load_json(path: str, label: str):
    try:
        with open(path, encoding="utf-8") as handle:
            return json.load(handle)
    except (OSError, json.JSONDecodeError) as error:
        raise ApprovalError("could not read %s: %s" % (label, error)) from error


def _read_paths(path: str) -> list[str]:
    try:
        with open(path, encoding="utf-8") as handle:
            return [line.rstrip("\n") for line in handle]
    except OSError as error:
        raise ApprovalError("could not read the protected-file list: %s" % error) from error


def _pull_request_state(path: str) -> tuple[str, str]:
    pull_request = _load_json(path, "the pull-request evidence")
    if not isinstance(pull_request, dict):
        raise ApprovalError("the pull-request evidence is not an object")
    head = pull_request.get("head") or {}
    head_sha = head.get("sha") if isinstance(head, dict) else ""
    if not isinstance(head_sha, str) or not head_sha.strip():
        raise ApprovalError("the pull-request evidence has no head SHA")
    body = pull_request.get("body")
    return head_sha.strip(), body if isinstance(body, str) else ""


def _append_summary(path: str, lines: list[str]) -> None:
    if not path:
        return
    try:
        with open(path, "a", encoding="utf-8") as handle:
            handle.write("\n".join(lines) + "\n")
    except OSError as error:  # pragma: no cover - summary is best effort
        print("warning: could not write the job summary: %s" % error, file=sys.stderr)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description=(
            "Compute or verify the repository-owner command that authorizes a "
            "pull request's protected-file change."
        )
    )
    subparsers = parser.add_subparsers(dest="mode", required=True)

    def add_common(target: argparse.ArgumentParser) -> None:
        target.add_argument(
            "--pull-request",
            required=True,
            help="JSON file holding the pull request (head SHA and description)",
        )
        target.add_argument(
            "--protected-files",
            required=True,
            help="file holding one changed protected path per line",
        )

    digest = subparsers.add_parser(
        "digest", help="print the digest and the exact owner command"
    )
    add_common(digest)
    digest.add_argument("--summary", help="append the Markdown instruction here")
    digest.add_argument(
        "--github-output", help="append the step outputs to this GITHUB_OUTPUT file"
    )

    verify = subparsers.add_parser(
        "verify", help="exit 0 only when the owner's exact command is present"
    )
    add_common(verify)
    verify.add_argument(
        "--comments", required=True, help="JSON file holding the issue comments"
    )
    verify.add_argument("--owner", required=True, help="repository owner login")
    verify.add_argument(
        "--expected-digest",
        default="",
        help="digest the detection job reported; a mismatch fails closed",
    )
    verify.add_argument("--summary", help="append the Markdown result here")
    return parser


def _run_digest(args) -> int:
    head_sha, body = _pull_request_state(args.pull_request)
    paths = protected_file_set(_read_paths(args.protected_files))
    digest = authorization_digest(head_sha, body, paths)
    command = approval_command(digest)
    print("authorization_digest=%s" % digest)
    print("approval_command=%s" % command)
    if args.github_output:
        with open(args.github_output, "a", encoding="utf-8") as handle:
            handle.write("authorization_digest=%s\n" % digest)
            handle.write("approval_command=%s\n" % command)
    _append_summary(
        args.summary,
        [
            "### Protected-file authorization required",
            "",
            "The following protected file(s) change: %s."
            % ", ".join("`%s`" % path for path in paths),
            "",
            "Post this exact command as the repository owner to authorize **this head "
            "and this description**:",
            "",
            "```text",
            command,
            "```",
            "",
            "A new commit, an edit to the pull-request description or a different set of "
            "protected files produces a different digest, so an earlier approval stops "
            "applying. The `Human Authorization` declaration in the description is an "
            "attestation and never authorization by itself.",
        ],
    )
    return 0


def _run_verify(args) -> int:
    head_sha, body = _pull_request_state(args.pull_request)
    paths = protected_file_set(_read_paths(args.protected_files))
    digest = authorization_digest(head_sha, body, paths)
    if args.expected_digest and args.expected_digest.strip() != digest:
        _append_summary(
            args.summary,
            [
                "### Protected-file authorization could not be verified",
                "",
                "The pull request changed between detection and authorization, so the "
                "digest the owner was shown no longer describes this head or description. "
                "This run fails closed; re-run the gate for the current state.",
            ],
        )
        print(
            "error: the authorization digest changed between detection and "
            "authorization",
            file=sys.stderr,
        )
        return OWNER_APPROVAL_EXIT
    comments = _load_json(args.comments, "the comment evidence")
    if not isinstance(comments, list):
        raise ApprovalError("the comment evidence is not a list")
    if owner_approved(comments, args.owner, digest):
        print(
            "authorized: the repository owner authorized protected files %s on head %s"
            % (", ".join(paths), head_sha)
        )
        _append_summary(
            args.summary,
            [
                "### ✅ Protected File Authorization Received",
                "",
                "The repository owner posted the exact approval command for head `%s` and "
                "this description." % head_sha,
                "",
                "\n".join("- `%s`" % path for path in paths),
                "",
                "A later commit or description edit requires a fresh approval.",
            ],
        )
        return 0
    _append_summary(
        args.summary,
        [
            "### 🔴 Protected File Authorization Required",
            "",
            "The following protected file(s) change: %s."
            % ", ".join("`%s`" % path for path in paths),
            "",
            "No owner approval command matches head `%s` and this exact description. "
            "Post this exact command in the pull-request conversation as the repository "
            "owner:" % head_sha,
            "",
            "```text",
            approval_command(digest),
            "```",
            "",
            "The declaration in the description is not approval and does not satisfy this "
            "gate.",
        ],
    )
    print(
        "not authorized: post %s as the repository owner"
        % approval_command(digest),
        file=sys.stderr,
    )
    return OWNER_APPROVAL_EXIT


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    try:
        if args.mode == "digest":
            return _run_digest(args)
        return _run_verify(args)
    except ApprovalError as error:
        print("error: %s" % error, file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
