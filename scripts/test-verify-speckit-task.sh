#!/usr/bin/env bash
# Regression tests for changed-artifact Spec Kit task verification.
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
VERIFY_SCRIPT="$SCRIPT_DIR/verify-speckit-task.sh"
TEST_ROOT="$(mktemp -d)"
trap 'rm -rf "$TEST_ROOT"' EXIT

fail() {
  echo "FAIL: $*" >&2
  exit 1
}
setup_repo() {
  local root="$1"
  mkdir -p "$root/.specify"
  printf 'feature.json\n' > "$root/.specify/.gitignore"
  git -C "$root" init >/dev/null
  git -C "$root" checkout -b main >/dev/null 2>&1 || git -C "$root" symbolic-ref HEAD refs/heads/main
  git -C "$root" config user.name "Spec Kit Test"
  git -C "$root" config user.email "spec-kit-test@example.invalid"
  printf 'fixture\n' > "$root/README.md"
  git -C "$root" add .specify/.gitignore README.md
  git -C "$root" commit -m "test fixture base" >/dev/null
}
write_artifacts() {
  local root="$1"
  local dir="$2"
  mkdir -p "$root/$dir"
  printf '# Current task spec\n' > "$root/$dir/spec.md"
  printf '# Current task plan\n' > "$root/$dir/plan.md"
  printf '# Current task tasks\n' > "$root/$dir/tasks.md"
}
# A commit shaped exactly like the commits Dependabot pushes: authored by the
# Dependabot bot and committed by GitHub web-flow.
dependabot_commit() {
  local root="$1"
  local message="$2"
  git -C "$root" add -A
  GIT_AUTHOR_NAME="dependabot[bot]" \
  GIT_AUTHOR_EMAIL="49699333+dependabot[bot]@users.noreply.github.com" \
  GIT_COMMITTER_NAME="GitHub" \
  GIT_COMMITTER_EMAIL="noreply@github.com" \
  git -C "$root" commit -m "$message" >/dev/null
}
# A commit a human would push, using the fixture identity configured by setup_repo.
human_commit() {
  local root="$1"
  local message="$2"
  git -C "$root" add -A
  git -C "$root" commit -m "$message" >/dev/null
}
# The documentation refresher commits directly with the Actions bot identity.
AUTOMATION_AUTHOR_EMAIL="41898282+github-actions[bot]@users.noreply.github.com"
automation_commit() {
  local root="$1"
  local message="$2"
  git -C "$root" add -A
  GIT_AUTHOR_NAME="github-actions[bot]" \
  GIT_AUTHOR_EMAIL="$AUTOMATION_AUTHOR_EMAIL" \
  GIT_COMMITTER_NAME="github-actions[bot]" \
  GIT_COMMITTER_EMAIL="$AUTOMATION_AUTHOR_EMAIL" \
  git -C "$root" commit -m "$message" >/dev/null
}

# The Spec Kit updater uses create-pull-request: repository owner as commit
# author and GitHub Actions bot as committer, matching the observed PR metadata.
SPEC_KIT_AUTHOR_EMAIL="305640378+davidcollier77-code@users.noreply.github.com"
spec_kit_update_commit() {
  local root="$1"
  local message="$2"
  git -C "$root" add -A
  GIT_AUTHOR_NAME="davidcollier77-code" \
  GIT_AUTHOR_EMAIL="$SPEC_KIT_AUTHOR_EMAIL" \
  GIT_COMMITTER_NAME="github-actions[bot]" \
  GIT_COMMITTER_EMAIL="$AUTOMATION_AUTHOR_EMAIL" \
  git -C "$root" commit -m "$message" >/dev/null
}
expect_failure() {
  local name="$1"
  local root="$2"
  shift 2
  if run_verify "$root" "$@" >"$TEST_ROOT/output.log" 2>&1; then
    cat "$TEST_ROOT/output.log" >&2
    fail "$name should have been rejected"
  fi
  echo "PASS: $name"
}
expect_success() {
  local name="$1"
  local root="$2"
  shift 2
  if ! run_verify "$root" "$@" >"$TEST_ROOT/output.log" 2>&1; then
    cat "$TEST_ROOT/output.log" >&2
    fail "$name should have passed"
  fi
  echo "PASS: $name"
}
# Usage: run_verify ROOT [KEY=VALUE ...]
# Extra arguments must be KEY=VALUE environment assignments; anything else is
# rejected loudly, because `env` would otherwise treat it as the command to run.
run_verify() {
  local root="$1"
  shift
  local arg
  local env_assignment='^[A-Za-z_][A-Za-z0-9_]*='
  for arg in "$@"; do
    if [[ ! "$arg" =~ $env_assignment ]]; then
      echo "run_verify: expected KEY=VALUE environment assignments, got: $arg" >&2
      return 2
    fi
  done
  # Clear trusted workflow metadata; fixtures must opt in explicitly via KEY=VALUE arguments.
  env SPEC_KIT_BASE_REF= GITHUB_BASE_REF= GITHUB_ACTIONS= GITHUB_HEAD_REF= SPEC_KIT_PR_AUTHOR= SPEC_KIT_PR_BRANCH= "$@" bash "$VERIFY_SCRIPT" "$root"
}

# Reproduce the parent environment of a Dependabot-triggered GitHub Actions run.
# run_verify must prevent this trusted value from leaking into fixtures that omit it.
export SPEC_KIT_PR_AUTHOR=dependabot[bot]

# No task artifacts must fail closed.
root="$TEST_ROOT/no-artifacts"
setup_repo "$root"
expect_failure "missing task artifacts" "$root"

# All three changed untracked artifacts pass without a feature.json pointer.
root="$TEST_ROOT/local-worktree"
setup_repo "$root"
write_artifacts "$root" ".specify/features/001-fixture"
expect_success "untracked task artifacts without shared pointer" "$root"

# A stale local feature pointer must not override the current task's artifacts.
root="$TEST_ROOT/stale-pointer"
setup_repo "$root"
printf '{"feature_directory":".specify/features/previous-task"}\n' > "$root/.specify/feature.json"
write_artifacts "$root" ".specify/features/001-current"
expect_success "current artifacts win over a stale ignored pointer" "$root"

# A valid task committed to a branch is discoverable by diff from main.
root="$TEST_ROOT/valid-branch"
setup_repo "$root"
git -C "$root" checkout -b task-branch >/dev/null
write_artifacts "$root" "specs/001-fixture"
git -C "$root" add specs
git -C "$root" commit -m "current task Spec Kit artifacts" >/dev/null
expect_success "committed task artifacts on feature branch" "$root"

# Previously committed artifacts on the base branch are stale and do not pass.
root="$TEST_ROOT/stale-base"
setup_repo "$root"
write_artifacts "$root" "specs/001-stale"
git -C "$root" add specs
git -C "$root" commit -m "previous task artifacts" >/dev/null
expect_failure "unchanged artifacts from prior task" "$root"

# Any missing or empty required artifact fails.
root="$TEST_ROOT/missing-tasks"
setup_repo "$root"
mkdir -p "$root/specs/001-fixture"
printf '# Fixture spec\n' > "$root/specs/001-fixture/spec.md"
printf '# Fixture plan\n' > "$root/specs/001-fixture/plan.md"
expect_failure "missing tasks.md" "$root"

root="$TEST_ROOT/empty-plan"
setup_repo "$root"
mkdir -p "$root/specs/001-fixture"
printf '# Fixture spec\n' > "$root/specs/001-fixture/spec.md"
: > "$root/specs/001-fixture/plan.md"
printf '# Fixture tasks\n' > "$root/specs/001-fixture/tasks.md"
expect_failure "empty required artifact" "$root"

# Without a base ref, committed artifacts cannot be proven current and must fail closed.
root="$TEST_ROOT/no-base-committed"
setup_repo "$root"
git -C "$root" checkout -b task-branch >/dev/null
write_artifacts "$root" "specs/001-committed"
git -C "$root" add specs
git -C "$root" commit -m "committed current task artifacts" >/dev/null
git -C "$root" branch -D main >/dev/null
if env SPEC_KIT_BASE_REF= GITHUB_BASE_REF= GITHUB_ACTIONS= bash "$VERIFY_SCRIPT" "$root" >"$TEST_ROOT/output.log" 2>&1; then
  fail "committed artifacts without a comparison base should not pass"
fi
if ! grep -Fq "No comparison base was found" "$TEST_ROOT/output.log"; then
  cat "$TEST_ROOT/output.log" >&2
  fail "missing-base failure should explain that the comparison base is unavailable"
fi
echo "PASS: committed artifacts without a comparison base fail closed with a clear message"

# More than one complete task feature is ambiguous and must be split.
root="$TEST_ROOT/multiple-features"
setup_repo "$root"
write_artifacts "$root" "specs/001-first"
write_artifacts "$root" ".specify/features/002-second"
expect_failure "multiple active feature directories" "$root"

# A partial artifact set in a second feature is still scope ambiguity.
root="$TEST_ROOT/partial-second-feature"
setup_repo "$root"
write_artifacts "$root" "specs/001-current"
mkdir -p "$root/specs/002-leftover"
printf '# Leftover plan\n' > "$root/specs/002-leftover/plan.md"
expect_failure "partial second feature directory" "$root"

# --- Narrow Dependabot maintenance exemption -------------------------------
DEPENDABOT_AUTHOR="SPEC_KIT_PR_AUTHOR=dependabot[bot]"
HUMAN_AUTHOR="SPEC_KIT_PR_AUTHOR=davidcollier77-code"

# A Dependabot npm/pnpm bump is legitimate maintenance and is exempt.
root="$TEST_ROOT/dependabot-npm-bump"
setup_repo "$root"
git -C "$root" checkout -b dependabot/npm_and_yarn/opennextjs-cloudflare-1.20.15 >/dev/null
printf '{"devDependencies":{"@opennextjs/cloudflare":"1.20.15"}}\n' > "$root/package.json"
printf 'lockfileVersion: "9.0"\n' > "$root/pnpm-lock.yaml"
dependabot_commit "$root" "chore(deps-dev): bump @opennextjs/cloudflare from 1.20.13 to 1.20.15"
if ! run_verify "$root" "$DEPENDABOT_AUTHOR" >"$TEST_ROOT/output.log" 2>&1; then
  cat "$TEST_ROOT/output.log" >&2
  fail "Dependabot npm maintenance change should have been exempt"
fi
if ! grep -Fq "approved Dependabot maintenance change" "$TEST_ROOT/output.log"; then
  cat "$TEST_ROOT/output.log" >&2
  fail "Dependabot npm exemption should state that it was applied"
fi
echo "PASS: Dependabot npm maintenance change is exempt from task artifacts"

# A Dependabot GitHub Actions version bump is legitimate maintenance and is exempt.
root="$TEST_ROOT/dependabot-actions-bump"
setup_repo "$root"
git -C "$root" checkout -b dependabot/github_actions/astral-sh/setup-uv-10.3.3 >/dev/null
mkdir -p "$root/.github/workflows"
printf 'name: Fixture\n' > "$root/.github/workflows/fixture.yml"
dependabot_commit "$root" "chore(deps): bump astral-sh/setup-uv from 10.3.2 to 10.3.3"
expect_success "Dependabot GitHub Actions maintenance change is exempt from task artifacts" "$root" "$DEPENDABOT_AUTHOR"

# Without the trusted author signal a dependency-only change still needs artifacts.
root="$TEST_ROOT/dependency-only-untrusted-author"
setup_repo "$root"
git -C "$root" checkout -b dependabot/npm_and_yarn/fixture-1.0.1 >/dev/null
printf '{"dependencies":{"fixture":"1.0.1"}}\n' > "$root/package.json"
printf 'lockfileVersion: "9.0"\n' > "$root/pnpm-lock.yaml"
dependabot_commit "$root" "chore(deps): bump fixture from 1.0.0 to 1.0.1"
expect_failure "dependency-only change without the trusted author signal" "$root"
expect_failure "dependency-only change authored by a human pull request" "$root" "$HUMAN_AUTHOR"

# Mixed scope must never qualify, even for a Dependabot author.
root="$TEST_ROOT/dependabot-mixed-app-source"
setup_repo "$root"
git -C "$root" checkout -b dependabot/npm_and_yarn/mixed-app-1.0.1 >/dev/null
printf '{"dependencies":{"fixture":"1.0.1"}}\n' > "$root/package.json"
printf 'lockfileVersion: "9.0"\n' > "$root/pnpm-lock.yaml"
mkdir -p "$root/app/homepage"
printf 'export default function Hero() { return null; }\n' > "$root/app/homepage/Hero.js"
dependabot_commit "$root" "chore(deps): bump fixture from 1.0.0 to 1.0.1"
expect_failure "Dependabot author with an application source change" "$root" "$DEPENDABOT_AUTHOR"

root="$TEST_ROOT/dependabot-mixed-scripts"
setup_repo "$root"
git -C "$root" checkout -b dependabot/npm_and_yarn/mixed-scripts-1.0.1 >/dev/null
printf '{"dependencies":{"fixture":"1.0.1"}}\n' > "$root/package.json"
mkdir -p "$root/scripts"
printf '#!/usr/bin/env bash\necho fixture\n' > "$root/scripts/update-spec-kit-safely.sh"
dependabot_commit "$root" "chore(deps): bump fixture from 1.0.0 to 1.0.1"
expect_failure "Dependabot author with a verification-script change" "$root" "$DEPENDABOT_AUTHOR"

root="$TEST_ROOT/dependabot-mixed-docs"
setup_repo "$root"
git -C "$root" checkout -b dependabot/npm_and_yarn/mixed-docs-1.0.1 >/dev/null
printf '{"dependencies":{"fixture":"1.0.1"}}\n' > "$root/package.json"
printf 'updated fixture documentation\n' >> "$root/README.md"
dependabot_commit "$root" "chore(deps): bump fixture from 1.0.0 to 1.0.1"
expect_failure "Dependabot author with a documentation change" "$root" "$DEPENDABOT_AUTHOR"

root="$TEST_ROOT/dependabot-nested-workflow-path"
setup_repo "$root"
git -C "$root" checkout -b dependabot/github_actions/nested-1.0.1 >/dev/null
mkdir -p "$root/.github/workflows/nested"
printf 'name: Nested fixture\n' > "$root/.github/workflows/nested/fixture.yml"
dependabot_commit "$root" "chore(deps): bump nested action from 1.0.0 to 1.0.1"
expect_failure "Dependabot author with a nested workflow path" "$root" "$DEPENDABOT_AUTHOR"

# A partial artifact set stays an ordinary (failing) task change.
root="$TEST_ROOT/dependabot-partial-artifacts"
setup_repo "$root"
git -C "$root" checkout -b dependabot/npm_and_yarn/with-artifacts-1.0.1 >/dev/null
printf '{"dependencies":{"fixture":"1.0.1"}}\n' > "$root/package.json"
mkdir -p "$root/specs/001-incomplete"
printf '# Incomplete spec\n' > "$root/specs/001-incomplete/spec.md"
dependabot_commit "$root" "chore(deps): bump fixture from 1.0.0 to 1.0.1"
expect_failure "Dependabot author with an incomplete task artifact set" "$root" "$DEPENDABOT_AUTHOR"

# One human commit in the change set disqualifies an otherwise eligible scope.
root="$TEST_ROOT/dependabot-with-human-commit"
setup_repo "$root"
git -C "$root" checkout -b dependabot/npm_and_yarn/human-followup-1.0.1 >/dev/null
printf '{"dependencies":{"fixture":"1.0.1"}}\n' > "$root/package.json"
dependabot_commit "$root" "chore(deps): bump fixture from 1.0.0 to 1.0.1"
printf 'lockfileVersion: "9.0"\n' > "$root/pnpm-lock.yaml"
human_commit "$root" "chore: reconcile lockfile by hand"
expect_failure "dependency scope with a hand-authored commit" "$root" "$DEPENDABOT_AUTHOR"

# A commit with no author identity must disqualify the exemption, not be skipped.
root="$TEST_ROOT/dependabot-empty-author-email"
setup_repo "$root"
git -C "$root" checkout -b dependabot/npm_and_yarn/empty-author-1.0.1 >/dev/null
printf '{"dependencies":{"fixture":"1.0.1"}}\n' > "$root/package.json"
dependabot_commit "$root" "chore(deps): bump fixture from 1.0.0 to 1.0.1"
printf 'lockfileVersion: "9.0"\n' > "$root/pnpm-lock.yaml"
git -C "$root" add -A
GIT_AUTHOR_NAME="Unknown" \
GIT_AUTHOR_EMAIL="" \
GIT_COMMITTER_NAME="GitHub" \
GIT_COMMITTER_EMAIL="noreply@github.com" \
  git -C "$root" commit -m "chore: synthetic commit without an author email" >/dev/null
expect_failure "dependency scope with a commit that has no author email" "$root" "$DEPENDABOT_AUTHOR"
run_verify "$root" SPEC_KIT_BASE_REF="$(git -C "$root" rev-parse HEAD^)" "$DEPENDABOT_AUTHOR" \
  >"$TEST_ROOT/empty-author.log" 2>&1 || true
if ! grep -Fq "empty author email" "$TEST_ROOT/empty-author.log"; then
  cat "$TEST_ROOT/empty-author.log" >&2
  fail "an empty author email should be reported as the exemption blocker"
fi
echo "PASS: an empty author email is reported as the exemption blocker"

# Without a comparison base the change set cannot be proven and stays fail-closed.
root="$TEST_ROOT/dependabot-no-base"
setup_repo "$root"
git -C "$root" checkout -b dependabot/npm_and_yarn/no-base-1.0.1 >/dev/null
printf '{"dependencies":{"fixture":"1.0.1"}}\n' > "$root/package.json"
dependabot_commit "$root" "chore(deps): bump fixture from 1.0.0 to 1.0.1"
git -C "$root" branch -D main >/dev/null
expect_failure "Dependabot scope without a comparison base" "$root" "$DEPENDABOT_AUTHOR"

# --- Trusted GitHub Actions automation exemption ---------------------------
# The three scheduled workflows push to fixed branches and commit one kind of
# change each; the allowlists below are the paths their recent pull requests
# actually contain (.docs/ snapshots and the Spec Kit
# updater's integration manifests).
AUTOMATION_AUTHOR="SPEC_KIT_PR_AUTHOR=github-actions[bot]"
DOCS_REFRESH_BRANCH="SPEC_KIT_PR_BRANCH=auto/docs-refresh"
SPEC_KIT_UPDATE_BRANCH="SPEC_KIT_PR_BRANCH=update/spec-kit"

write_docs_refresh_change() {
  local root="$1"
  mkdir -p "$root/.docs/audio"
  printf '{\n  "groups": []\n}\n' > "$root/.docs/manifest.json"
  printf '# Upstream documentation snapshot\n' > "$root/.docs/audio/_numpy_numpy.md"
}

expect_automation_success() {
  local name="$1"
  local scope="$2"
  local root="$3"
  shift 3
  if ! run_verify "$root" "$@" >"$TEST_ROOT/output.log" 2>&1; then
    cat "$TEST_ROOT/output.log" >&2
    fail "$name should have been exempt"
  fi
  if ! grep -Fq "verified trusted GitHub Actions automation change ($scope)" "$TEST_ROOT/output.log"; then
    cat "$TEST_ROOT/output.log" >&2
    fail "$name should report the verified automation scope"
  fi
  echo "PASS: $name"
}

# The scheduled documentation refresh is exempt: it commits only .docs/.
root="$TEST_ROOT/automation-docs-refresh"
setup_repo "$root"
git -C "$root" checkout -b auto/docs-refresh >/dev/null
write_docs_refresh_change "$root"
automation_commit "$root" "docs: update upstream documentation snapshots"
expect_automation_success "documentation refresh on its own branch is exempt" "docs-refresh" "$root" \
  "$AUTOMATION_AUTHOR" "$DOCS_REFRESH_BRANCH"

# The Spec Kit updater commits only exact files from the installed integration manifest.
root="$TEST_ROOT/automation-spec-kit"
setup_repo "$root"
git -C "$root" checkout -b update/spec-kit >/dev/null
mkdir -p "$root/.specify/integrations" "$root/.specify/scripts/bash" "$root/.specify/templates"
printf '{"version":"1"}\n' > "$root/.specify/init-options.json"
printf '{"version":"1"}\n' > "$root/.specify/integration.json"
printf '{"manifest":"generic"}\n' > "$root/.specify/integrations/generic.manifest.json"
printf '{"manifest":"speckit"}\n' > "$root/.specify/integrations/speckit.manifest.json"
printf 'feature.json\ncurrent-task.json\n' > "$root/.specify/.gitignore"
for path in .specify/scripts/bash/setup-plan.sh .specify/scripts/bash/resolve-template.sh .specify/scripts/bash/check-prerequisites.sh .specify/scripts/bash/create-new-feature.sh .specify/scripts/bash/common.sh .specify/scripts/bash/setup-tasks.sh .specify/scripts/bash/markdown_sections.py .specify/templates/spec-template.md .specify/templates/plan-template.md .specify/templates/checklist-template.md .specify/templates/tasks-template.md .specify/templates/constitution-template.md; do
  printf "# managed Spec Kit output\\n" > "$root/$path"
done
spec_kit_update_commit "$root" "chore: update GitHub Spec Kit"
expect_automation_success "Spec Kit updater exact managed files are exempt" "spec-kit-update" "$root" "$AUTOMATION_AUTHOR" "$SPEC_KIT_UPDATE_BRANCH"

# Mixed content must never qualify: one application path disqualifies the change.
root="$TEST_ROOT/automation-mixed-app-source"
setup_repo "$root"
git -C "$root" checkout -b auto/docs-refresh >/dev/null
write_docs_refresh_change "$root"
mkdir -p "$root/app/homepage"
printf 'export default function Hero() { return null; }\n' > "$root/app/homepage/Hero.js"
automation_commit "$root" "docs: update snapshots and behaviour"
expect_failure "automation author with an application source change" "$root" "$AUTOMATION_AUTHOR" "$DOCS_REFRESH_BRANCH"
if ! grep -Fq "outside the docs-refresh automation scope: app/homepage/Hero.js" "$TEST_ROOT/output.log"; then
  cat "$TEST_ROOT/output.log" >&2
  fail "mixed content should name the unexpected path"
fi
echo "PASS: mixed automation content names the unexpected path"

# A workflow edit is not automation output; it is reviewable configuration.
root="$TEST_ROOT/automation-workflow-edit"
setup_repo "$root"
git -C "$root" checkout -b auto/docs-refresh >/dev/null
mkdir -p "$root/.github/workflows"
printf 'name: Refresh docs\n' > "$root/.github/workflows/refresh-docs.yml"
automation_commit "$root" "docs: adjust the refresh workflow"
expect_failure "automation author with a workflow change" "$root" "$AUTOMATION_AUTHOR" "$DOCS_REFRESH_BRANCH"

# Each branch owns one scope, so docs content on the Spec Kit branch is rejected.
root="$TEST_ROOT/automation-cross-scope"
setup_repo "$root"
git -C "$root" checkout -b update/spec-kit >/dev/null
write_docs_refresh_change "$root"
automation_commit "$root" "chore: update spec kit and docs"
expect_failure "automation change outside its branch scope" "$root" "$AUTOMATION_AUTHOR" "$SPEC_KIT_UPDATE_BRANCH"
if ! grep -Fq "outside the spec-kit-update automation scope: .docs/" "$TEST_ROOT/output.log"; then
  cat "$TEST_ROOT/output.log" >&2
  fail "cross-scope content should name the branch scope"
fi
echo "PASS: cross-scope automation content is rejected"

# A nested manifest is not one of the updater's files.
root="$TEST_ROOT/automation-nested-manifest"
setup_repo "$root"
git -C "$root" checkout -b update/spec-kit >/dev/null
mkdir -p "$root/.specify/integrations/nested"
printf '{"manifest":"nested"}\n' > "$root/.specify/integrations/nested/deep.manifest.json"
automation_commit "$root" "chore: update GitHub Spec Kit"
expect_failure "automation author with a nested integration manifest" "$root" "$AUTOMATION_AUTHOR" "$SPEC_KIT_UPDATE_BRANCH"

# Nested runtime scripts and unsupported extensions are not installed outputs.
root="$TEST_ROOT/automation-unmanaged-specify-script"
setup_repo "$root"
git -C "$root" checkout -b update/spec-kit >/dev/null
mkdir -p "$root/.specify/scripts/bash/nested"
printf '# unmanaged\n' > "$root/.specify/scripts/bash/nested/rogue.sh"
automation_commit "$root" "chore: add an unlisted Spec Kit script"
expect_failure "automation author with a nested unmanaged script" "$root" "$AUTOMATION_AUTHOR" "$SPEC_KIT_UPDATE_BRANCH"

root="$TEST_ROOT/automation-unmanaged-specify-extension"
setup_repo "$root"
git -C "$root" checkout -b update/spec-kit >/dev/null
mkdir -p "$root/.specify/scripts/bash"
printf 'not a managed script\n' > "$root/.specify/scripts/bash/rogue.txt"
automation_commit "$root" "chore: add an unlisted Spec Kit file"
expect_failure "automation author with an unsupported Spec Kit extension" "$root" "$AUTOMATION_AUTHOR" "$SPEC_KIT_UPDATE_BRANCH"

# The feature pointer and other arbitrary .specify files are task state, not updater output.
root="$TEST_ROOT/automation-feature-pointer"
setup_repo "$root"
git -C "$root" checkout -b update/spec-kit >/dev/null
mkdir -p "$root/.specify"
printf '{"feature_directory":"specs/001-example"}\n' > "$root/.specify/feature.json"
git -C "$root" add -f .specify/feature.json
automation_commit "$root" "chore: add an unrelated feature pointer"
expect_failure "automation author with an arbitrary feature pointer" "$root" "$AUTOMATION_AUTHOR" "$SPEC_KIT_UPDATE_BRANCH"

# Same-extension direct files absent from the installed manifest are rejected.
root="$TEST_ROOT/automation-unlisted-direct-script"
setup_repo "$root"
git -C "$root" checkout -b update/spec-kit >/dev/null
mkdir -p "$root/.specify/scripts/bash"
printf '# unlisted script\n' > "$root/.specify/scripts/bash/rogue.sh"
automation_commit "$root" "chore: add unlisted script"
expect_failure "automation author with unlisted direct Bash script" "$root" "$AUTOMATION_AUTHOR" "$SPEC_KIT_UPDATE_BRANCH"

root="$TEST_ROOT/automation-unlisted-template"
setup_repo "$root"
git -C "$root" checkout -b update/spec-kit >/dev/null
mkdir -p "$root/.specify/templates"
printf '# unlisted template\n' > "$root/.specify/templates/rogue.md"
automation_commit "$root" "chore: add unlisted template"
expect_failure "automation author with unlisted template" "$root" "$AUTOMATION_AUTHOR" "$SPEC_KIT_UPDATE_BRANCH"

root="$TEST_ROOT/automation-unlisted-manifest"
setup_repo "$root"
git -C "$root" checkout -b update/spec-kit >/dev/null
mkdir -p "$root/.specify/integrations"
printf '{"manifest":"rogue"}\n' > "$root/.specify/integrations/rogue.manifest.json"
automation_commit "$root" "chore: add unlisted manifest"
expect_failure "automation author with unlisted integration manifest" "$root" "$AUTOMATION_AUTHOR" "$SPEC_KIT_UPDATE_BRANCH"

# Branch identity is additional evidence only: matching the branch while the
# author is a human still requires task artifacts.
root="$TEST_ROOT/automation-branch-human-author"
setup_repo "$root"
git -C "$root" checkout -b auto/docs-refresh >/dev/null
write_docs_refresh_change "$root"
automation_commit "$root" "docs: update upstream documentation snapshots"
expect_failure "automation branch pushed by a human pull request" "$root" "$HUMAN_AUTHOR" "$DOCS_REFRESH_BRANCH"

# Missing branch evidence fails closed, even for the trusted author.
root="$TEST_ROOT/automation-branch-missing"
setup_repo "$root"
git -C "$root" checkout -b auto/docs-refresh >/dev/null
write_docs_refresh_change "$root"
automation_commit "$root" "docs: update upstream documentation snapshots"
expect_failure "automation change without forwarded branch evidence" "$root" "$AUTOMATION_AUTHOR"
if ! grep -Fq "was not forwarded through SPEC_KIT_PR_BRANCH" "$TEST_ROOT/output.log"; then
  cat "$TEST_ROOT/output.log" >&2
  fail "missing branch evidence should be reported as the exemption blocker"
fi
echo "PASS: missing branch evidence is reported as the exemption blocker"

# A GitHub Actions runner exports GITHUB_HEAD_REF for every pull_request run, so
# an ambient value must never stand in for the forwarded SPEC_KIT_PR_BRANCH.
# This fixture is complete apart from the forwarded branch and would be exempted
# if the gate fell back to the ambient value.
root="$TEST_ROOT/automation-ambient-head-ref"
setup_repo "$root"
git -C "$root" checkout -b auto/docs-refresh >/dev/null
write_docs_refresh_change "$root"
automation_commit "$root" "docs: update upstream documentation snapshots"
expect_failure "automation change with only an ambient GITHUB_HEAD_REF" "$root" "$AUTOMATION_AUTHOR" "GITHUB_HEAD_REF=auto/docs-refresh"
if ! grep -Fq "was not forwarded through SPEC_KIT_PR_BRANCH" "$TEST_ROOT/output.log"; then
  cat "$TEST_ROOT/output.log" >&2
  fail "an ambient GITHUB_HEAD_REF must not satisfy the forwarded branch requirement"
fi
echo "PASS: an ambient GITHUB_HEAD_REF does not satisfy the forwarded branch requirement"

root="$TEST_ROOT/automation-unexpected-branch"
setup_repo "$root"
git -C "$root" checkout -b feature/docs-tweak >/dev/null
write_docs_refresh_change "$root"
automation_commit "$root" "docs: update upstream documentation snapshots"
expect_failure "automation change on an unestablished branch" "$root" "$AUTOMATION_AUTHOR" "SPEC_KIT_PR_BRANCH=feature/docs-tweak"

# The two positive fixtures above reproduce the different real commit identities
# used by the updaters. Their exemption relies on GitHub's PR author, forwarded
# updater branch and exact changed-path allowlist, not commit metadata.

# An empty committed change set proves nothing and stays fail-closed.
root="$TEST_ROOT/automation-empty-change-set"
setup_repo "$root"
git -C "$root" checkout -b auto/docs-refresh >/dev/null
expect_failure "automation branch with no committed changes" "$root" "$AUTOMATION_AUTHOR" "$DOCS_REFRESH_BRANCH"
if ! grep -Fq "the committed change set is empty" "$TEST_ROOT/output.log"; then
  cat "$TEST_ROOT/output.log" >&2
  fail "an empty change set should be reported as the exemption blocker"
fi
echo "PASS: an empty automation change set is reported as the exemption blocker"

# The deploy workflow still runs the gate and must forward the GitHub-reported
# PR author; without that wiring the exemptions can never apply in CI.
REPOSITORY_ROOT="$(cd -- "$SCRIPT_DIR/.." && pwd)"
for workflow in deploy-updater-scheduler.yml; do
  workflow_path="$REPOSITORY_ROOT/.github/workflows/$workflow"
  if [[ ! -f "$workflow_path" ]]; then
    fail "expected governance workflow is missing: $workflow"
  fi
  if ! grep -Fq 'SPEC_KIT_PR_AUTHOR: ${{ github.event.pull_request.user.login }}' "$workflow_path"; then
    fail "$workflow does not forward the pull request author to the governance gate"
  fi
  echo "PASS: $workflow forwards the GitHub-reported pull request author"
done

# The verification job installs dependencies, runs the real Spec Kit upgrade and
# builds the site, so its pull-request trigger must stay limited to paths that
# can actually affect the scheduler or one of the updaters. AGENTS.md requires
# every task to edit memory-bank/activeContext.md and progress.md, and no
# scheduler or updater code reads memory-bank/, so those entries made the job run
# on nearly every pull request without verifying anything.
updater_pull_request_paths="$(awk '/^  pull_request:/{inside=1; next} inside && /^  [^ #]/{exit} inside' "$workflow_path")"
# An empty extraction would make every assertion below pass vacuously, so a
# layout change that breaks the awk must fail the test rather than hide it.
if [ -z "$updater_pull_request_paths" ]; then
  fail "could not extract the pull_request: block from $workflow_path"
fi
if printf '%s\n' "$updater_pull_request_paths" | grep -Fq "'memory-bank/"; then
  fail "$workflow still triggers on memory-bank/* paths, which cannot affect the scheduler or the updaters"
fi
if printf '%s\n' "$updater_pull_request_paths" | grep -Fq "'.specify/feature.json'"; then
  fail "$workflow still triggers on .specify/feature.json, which cannot affect the scheduler or the updaters and is not an input to the Spec Kit gate"
fi
for required_path in \
  "'workers/updater-scheduler/**'" \
  "'scripts/update-spec-kit-safely.sh'" \
  "'scripts/rebase-speckit-customizations.sh'" \
  "'scripts/test-rebase-speckit-customizations.sh'" \
  "'.github/spec-kit/customizations/**'" \
  "'.specify/features/035-updater-scheduler-reliability/**'" \
  "'.specify/features/036-updater-scheduler-cutover/**'" \
  "'.specify/features/039-speckit-updater-customizations/**'" \
  "'.github/workflows/deploy-updater-scheduler.yml'" \
  "'.github/workflows/update-spec-kit.yml'" \
  "'.github/workflows/refresh-docs.yml'" \
  "'.github/workflows/verify-updater-dispatch-token.yml'"; do
  if ! printf '%s\n' "$updater_pull_request_paths" | grep -Fq -- "$required_path"; then
    fail "$workflow lost a pull request path that can affect the scheduler or the updaters: $required_path"
  fi
done
echo "PASS: $workflow triggers only on scheduler and updater paths"

# The Spec Kit gate needs an always-on pull request home: the scheduler job
# above only runs for those paths, and the scheduled updater only runs on its
# own branch, so a task pull request can reach `main` without the gate ever
# running. Replacing that coverage is what lets the scheduler trigger drop the
# `.specify/feature.json` entry it never needed.
gate_workflow=".github/workflows/spec-kit-gate.yml"
if [ ! -f "$REPOSITORY_ROOT/$gate_workflow" ]; then
  fail "$gate_workflow is missing; the Spec Kit gate has no always-on pull request home"
fi
gate_pull_request="$(awk '/^  pull_request:/{inside=1; next} inside && /^  [^ #]/{exit} inside' "$REPOSITORY_ROOT/$gate_workflow")"
if [ -z "$gate_pull_request" ]; then
  fail "could not extract the pull_request: block from $gate_workflow"
fi
if printf '%s\n' "$gate_pull_request" | grep -Eq '^[[:space:]]*(paths|paths-ignore):'; then
  fail "$gate_workflow must run on every pull request; a path filter would reopen the gap it closes"
fi
if ! grep -Fq 'scripts/verify-speckit-task.sh' "$REPOSITORY_ROOT/$gate_workflow"; then
  fail "$gate_workflow does not run scripts/verify-speckit-task.sh"
fi
if ! grep -Fq 'SPEC_KIT_PR_AUTHOR: ${{ github.event.pull_request.user.login }}' "$REPOSITORY_ROOT/$gate_workflow"; then
  fail "$gate_workflow does not forward the GitHub-reported pull request author"
fi
if ! grep -Fq 'SPEC_KIT_PR_BRANCH: ${{ github.head_ref }}' "$REPOSITORY_ROOT/$gate_workflow"; then
  fail "$gate_workflow does not forward the pull request branch, so the automation exemption can never be granted"
fi
# The scheduler job's path filter does not cover scripts/, so this workflow is
# the regression suite's only pull request home; without the step the guards on
# the gate itself are never executed in CI.
if ! grep -Fq 'bash scripts/test-verify-speckit-task.sh' "$REPOSITORY_ROOT/$gate_workflow"; then
  fail "$gate_workflow does not run the gate's own regression suite"
fi
# Automation exemptions are evaluated inside the gate using the GitHub-reported
# PR author, forwarded updater branch and exact committed path scope. A job-level
# actor condition would skip the check instead of reporting a verified result.
if grep -Eq '^[[:space:]]*if:.*github-actions\[bot\]' "$REPOSITORY_ROOT/$gate_workflow"; then
  fail "$gate_workflow skips the check by actor instead of verifying the automation exemption"
fi
# Full history is needed for the base-to-head path comparison. File blobs are
# not used by this path-only gate, so the checkout filters them out.
if ! grep -Fq 'fetch-depth: 0' "$REPOSITORY_ROOT/$gate_workflow"; then
  fail "$gate_workflow must keep the full history for base-to-head commit verification"
fi
if ! grep -Fq 'filter: blob:none' "$REPOSITORY_ROOT/$gate_workflow"; then
  fail "$gate_workflow must filter file blobs out of the clone"
fi
echo "PASS: $gate_workflow runs the Spec Kit gate on every task pull request"

# Visual QA no longer invokes Freebuff's governance script, so it must not
# forward the author or depend on that script.
if grep -Fq './freebuff-verify.sh' "$REPOSITORY_ROOT/.github/workflows/visual-qa.yml"; then
  fail "visual-qa.yml must not depend on freebuff-verify.sh"
fi
echo "PASS: visual-qa.yml does not depend on freebuff-verify.sh"

echo "All Spec Kit task-artifact verifier tests passed."
