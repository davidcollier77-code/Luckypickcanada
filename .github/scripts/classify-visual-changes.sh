#!/usr/bin/env bash
# classify-visual-changes.sh — decide whether a pull request needs the
# Chromium/Playwright visual QA job.
#
# Usage:
#   git diff --name-only BASE...HEAD | bash .github/scripts/classify-visual-changes.sh
#
# Reads repository-relative changed paths, one per line, from standard input and
# prints exactly one line on standard output: `visual_required=true` or
# `visual_required=false`. Diagnostics go to standard error.
#
# The classifier fails closed. Known non-rendering paths may skip visual QA:
# documentation/task records, agent skill and Playwright documentation, CI
# configuration and scripts, OpenNext queue/runtime configuration, backend API route handlers,
# the classifier itself, all unit tests and test support under __tests__/, an exact
# allowlist of reviewed maintenance scripts under scripts/, root-level maintenance
# shell scripts, and standalone Playwright configuration files that CI visual QA
# does not use. Frontend application paths, browser/e2e tests, the QA Playwright
# configuration, visual assets and unknown paths still request visual QA.
#
# The root-level shell-script exemption is deliberately narrow: only a file that
# sits at the repository root and ends in .sh. Under scripts/, only the exact
# reviewed paths listed below are exempt; every other or new script stays
# fail-closed, because an unreviewed script can render, capture or measure the
# application and nothing positively proves it cannot. The list is mirrored in
# select-visual-specs.mjs and pr_applicability.py (build), and regression tests
# guard their parity.
#
# package.json is never exempt by path. It is non-rendering only when the caller
# positively establishes, with PACKAGE_JSON_SCRIPTS_ONLY=true, that the manifest
# changed solely in test/tooling scripts (see package-json-scripts-only.mjs).
# Dependencies, exports, engines, pnpm overrides, build/dev lifecycle scripts,
# an unknown script name, or a missing/unreadable determination keep visual QA.

set -euo pipefail

non_rendering_path() {
  # Root-level maintenance shell scripts (freebuff-verify.sh, pre_commit.sh and
  # the other local helpers) never enter the Next.js build or the browser, and a
  # change to one of them alone cannot alter rendered output. A path in a
  # subdirectory, including scripts/*.sh, is not exempt.
  if [[ "$1" != */* && "$1" == *.sh ]]; then
    return 0
  fi

  case "$1" in
    # Documentation at any depth, task records and the reference library.
    *.md) return 0 ;;
    specs/* | memory-bank/* | .docs/*) return 0 ;;

    # Agent skill documentation, including the vendored Playwright CLI skill and
    # its reference material. Agents read these files; the Next.js build never
    # bundles them and they cannot change rendered output.
    .agents/skills/*) return 0 ;;

    # Repository automation, QA checkers and backend API route handlers.
    .specify/feature.json | .github/* | app/api/* | pages/api/*) return 0 ;;

    # Exact reviewed maintenance, tooling, test and diagnostic scripts. None is
    # imported by the application, production build or visual QA browser job;
    # Application Verification still runs their unit tests. Every other
    # scripts/** path, including new or renamed scripts, remains fail-closed.
    scripts/act/install-act.sh | scripts/act/run-act.sh | \
    scripts/apply-optimizations.js | scripts/bootstrap-node.sh | \
    scripts/bootstrap-pnpm.sh | \
    scripts/cloudflare/workers-issues-to-github-setup.sh | \
    scripts/inspect-media.py | scripts/optimize-fb.js | \
    scripts/optimize-images.js | scripts/playwright-cli.sh | \
    scripts/prepare-docs-refresh-baseline.js | \
    scripts/rebase-speckit-customizations.sh | scripts/refresh-docs.js | \
    scripts/setup-chromium-libs.sh | scripts/setup-media-tools.sh | \
    scripts/setup-playwright-agent.sh | \
    scripts/test-rebase-speckit-customizations.sh | \
    scripts/test-refresh-docs-e2e.js | scripts/test-refresh-docs.js | \
    scripts/test-support/mock-refresh-https.js | \
    scripts/test-verify-speckit-task.sh | scripts/update-spec-kit-safely.sh | \
    scripts/verify-deployed-lucky-meter-css.mjs | \
    scripts/verify-speckit-task.sh | scripts/verify-startup.sh) return 0 ;;

    # OpenNext queue/cache runtime configuration does not change rendered output.
    open-next.config.ts) return 0 ;;

    # All unit tests, helpers and fixtures under __tests__/. The application
    # and production build never import this directory, and Application
    # Verification runs the Vitest suite separately.
    __tests__/*) return 0 ;;

    # The Playwright configuration the visual QA job runs stays on the visual
    # path: a change there changes how the committed baselines are produced.
    playwright.config.ts) return 1 ;;

    # Standalone Playwright configurations (for example the opt-in SwiftShader
    # investigation configuration) are not used by the CI visual QA job and do
    # not affect the application's rendered output.
    playwright.*.config.ts | playwright-*.config.ts) return 0 ;;

    # package.json is decided by the manifest comparison supplied by the caller.
    package.json)
      [[ "${PACKAGE_JSON_SCRIPTS_ONLY:-}" == "true" ]]
      return
      ;;
  esac
  return 1
}

visual_required=false
reviewed=0
first_visual_path=""

while IFS= read -r path || [[ -n "$path" ]]; do
  # Tolerate CRLF input from a Windows checkout.
  path="${path%$'\r'}"
  [[ -z "$path" ]] && continue
  reviewed=$((reviewed + 1))
  if non_rendering_path "$path"; then
    continue
  fi
  visual_required=true
  if [[ -z "$first_visual_path" ]]; then
    first_visual_path="$path"
  fi
done

if [[ "$reviewed" -eq 0 ]]; then
  echo "classify-visual-changes: no changed paths were supplied; requesting visual QA (fail closed)." >&2
  echo "visual_required=true"
  exit 0
fi

if [[ "$visual_required" == "true" ]]; then
  echo "classify-visual-changes: ${reviewed} changed path(s) reviewed; '${first_visual_path}' is not positively classified as non-rendering, so visual QA is required." >&2
else
  echo "classify-visual-changes: ${reviewed} known non-rendering path(s) reviewed; visual QA is not required." >&2
fi

echo "visual_required=${visual_required}"
