#!/usr/bin/env bash
#
# Authorize and resolve a manual `/run-checks <sha>` request.
#
# The always-required verification workflows are triggered by `pull_request`.
# A pull request created or updated by automation can therefore be left with no
# runs at all: GitHub creates those runs in the approval-required state and
# they never produce check runs, so `Application Verification`, `DevSkim scan
# and Security upload` and `Validate OpenNext build artifacts` stay absent and
# the current-head audit can only report them as NOT RUN.
#
# This resolver gives the repository owner one explicit way to start the checks
# on a pull request head. It is deliberately strict:
#
#   * the comment must be on a pull request, not on a plain issue;
#   * the commenter must be the repository owner;
#   * the comment must contain `/run-checks <40-character lowercase sha>` on a
#     line of its own;
#   * the sha must be that pull request's current head;
#   * the head branch must belong to this repository, never a fork.
#
# Requiring the current head means the result always belongs to the revision
# under review, and refusing forks keeps a fork's unapproved code from running
# in the base-repository token context; a fork pull request is approved through
# GitHub's own "Approve workflows to run" banner instead.
#
# Every other event emits empty outputs, so the calling workflows keep exactly
# the checkout and inputs they already had.
set -euo pipefail

event_name="${EVENT_NAME:-}"
target_output="${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"

emit() {
  printf '%s=%s\n' "$1" "$2" >>"$target_output"
}

fail() {
  echo "::error::$1"
  exit 1
}

if [[ "$event_name" != "issue_comment" ]]; then
  # pull_request, push, schedule, merge_group and workflow_dispatch keep the
  # default checkout of their triggering revision.
  emit head_sha ""
  emit pr_number ""
  emit base_sha ""
  emit body ""
  exit 0
fi

[[ "${IS_PULL_REQUEST:-}" == "true" ]] ||
  fail "/run-checks must be commented on a pull request."

if [[ "${COMMENT_AUTHOR:-}" != "${REPOSITORY_OWNER:-}" ]]; then
  fail "Only the repository owner can start checks with /run-checks (comment author: ${COMMENT_AUTHOR:-unknown})."
fi

# Accept the command on any line, so it can follow an explanation, but require
# the line itself to be the command and nothing else.
requested=""
while IFS= read -r line; do
  line="${line%$'\r'}"
  line="${line#"${line%%[![:space:]]*}"}"
  line="${line%"${line##*[![:space:]]}"}"
  if [[ "$line" =~ ^/run-checks[[:space:]]+([0-9a-f]{40})$ ]]; then
    requested="${BASH_REMATCH[1]}"
    break
  fi
done <<<"${COMMENT_BODY:-}"

[[ -n "$requested" ]] ||
  fail "Comment must contain '/run-checks <40-character lowercase commit sha>' on a line of its own."

pull_number="${ISSUE_NUMBER:-}"
[[ "$pull_number" =~ ^[1-9][0-9]*$ ]] ||
  fail "The pull request number could not be read from the comment event."

repository="${REPOSITORY:?REPOSITORY is required}"
[[ "$repository" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] ||
  fail "Unexpected repository identifier."

pull_file="$(mktemp)"
trap 'rm -f "$pull_file"' EXIT

if ! gh api "repos/${repository}/pulls/${pull_number}" >"$pull_file"; then
  fail "Pull request #${pull_number} could not be read."
fi

# One API read feeds both the revision identity and the declared impact the
# visual classifier consumes; python3 is already required by this repository's
# checker suite.
read -r head_sha base_sha head_repo < <(python3 - "$pull_file" <<'PY'
import json
import sys

with open(sys.argv[1], encoding="utf-8") as handle:
    pull = json.load(handle)
head = pull.get("head") or {}
base = pull.get("base") or {}
repo = (head.get("repo") or {}).get("full_name") or ""
print(head.get("sha") or "", base.get("sha") or "", repo)
PY
)

pr_body="$(python3 - "$pull_file" <<'PY'
import json
import sys

with open(sys.argv[1], encoding="utf-8") as handle:
    print(json.load(handle).get("body") or "")
PY
)"

[[ -n "$head_sha" ]] || fail "Pull request #${pull_number} has no head commit."

if [[ "$head_repo" != "$repository" ]]; then
  fail "The head of #${pull_number} is ${head_repo:-an unknown repository}, not ${repository}. Approve that pull request's workflows with the 'Approve workflows to run' banner; /run-checks only covers branches in this repository."
fi

if [[ "$requested" != "$head_sha" ]]; then
  fail "/run-checks requested ${requested}, but the current head of #${pull_number} is ${head_sha}. Re-run with the current head so the result belongs to the revision under review."
fi

emit head_sha "$head_sha"
emit pr_number "$pull_number"
emit base_sha "$base_sha"

# The pull request body is multi-line; GITHUB_OUTPUT needs a delimiter that can
# never appear in it.
body_delimiter="RUN_CHECKS_BODY_$(date -u +%s)_${RANDOM}"
{
  printf 'body<<%s\n' "$body_delimiter"
  printf '%s\n' "$pr_body"
  printf '%s\n' "$body_delimiter"
} >>"$target_output"

{
  echo "### Manual check run requested"
  echo
  echo "The repository owner asked for the checks on \`${head_sha}\`, the current head of #${pull_number}."
} >>"${GITHUB_STEP_SUMMARY:-/dev/null}"
