# Tasks: Workspace Runtime Provisioning for Node.js 26 and Chromium 1255

**Input**: Design documents from `specs/251-workspace-runtime-provisioning/`

**Prerequisites**: `spec.md`, `plan.md`

**Tests**: Required — `__tests__/bootstrap-node.test.js` plus the updated startup-command guard and both Chromium
library mirrors.

## Phase 1: Measurement

- [X] T001 Confirm the image's runtime: Node.js 24.22.1, no nvm, no fnm, no pnpm, no Chromium libraries.
- [X] T002 Reproduce the documented command's blocker and the strict check's single missing object (`libgbm.so.1`).
- [X] T003 Establish the complete missing set with a real headless launch rather than ldd alone.

## Phase 2: Node.js bootstrap

- [X] T010 Add `scripts/bootstrap-node.sh`: sourceable, `PATH`-exporting, `return`/`exit` split like the pnpm bootstrap.
- [X] T011 Reuse an existing 26.x install from `NODE26_BIN_DIR`, `$NODE26_PREFIX/bin`, nvm or fnm, decided by the
      binary's reported major.
- [X] T012 Install the official Node.js 26 tarball for the detected architecture, verified against the published
      SHA-256, into `$NODE26_PREFIX`.
- [X] T013 Fail with one actionable message when curl, sha256sum or tar is unavailable, without exporting anything.

## Phase 3: Chromium libraries

- [X] T020 Add `libgbm1`, `libdrm2`, `libwayland-server0`, `libxcb-dri3-0`, `libxshmfence1`, `libx11-xcb1` to the
      package list.
- [X] T021 Add `libgbm.so.1` and `libdrm.so.2` to the required-object list so `--check-libs` reports them too.
- [X] T022 Document why the graphics stack is part of the list.

## Phase 4: Documentation and contracts

- [X] T030 Source `scripts/bootstrap-node.sh` at the head of the documented startup command in `README.md`.
- [X] T031 Renumber and re-word the step list, including the graphics packages in the library step.
- [X] T032 Update the startup-command guard test: exact command, fixture stand-in, execution-order assertions.
- [X] T033 Mirror the two new required objects in both Chromium test suites.
- [X] T034 Add `__tests__/bootstrap-node.test.js` for reuse, caller survival on failure and direct execution.

## Phase 5: Verification

- [X] T040 `bash -n` both scripts.
- [X] T041 Focused Vitest: startup command, Node bootstrap, both Chromium suites, wrapper and toolkit.
- [X] T042 Cold provision from an empty prefix, then `--check` and a headless launch.
- [X] T043 Run the documented command end to end on this image.
- [X] T044 Run `./freebuff-verify.sh` and record the measured production build size against the 495 MiB cap.
- [X] T045 Review the complete diff against the applicable checker requirements in `PR_SUBMISSION.md`.

## Phase 5b: Post-submission review follow-up

- [X] T046 Replace the test's `spawnSync('cat', …)` with `readFileSync` (the open CodeQL alert).
- [X] T047 Guard the prefix deletion and reject an empty, relative, `/` or `$HOME` install prefix.
- [X] T048 Validate the archive name and checksum shape from the remote sums file before use.
- [X] T049 Add a test for the rejected prefix and re-run the focused and full suites.

## Phase 5c: Startup-command de-duplication

- [X] T053 Add `--setup` to `scripts/setup-chromium-libs.sh`: reuse or provision, strict `ldd` when a browser is
      installed, persist and print the environment in one call, with progress and readiness lines on stderr.
- [X] T054 Collapse the four Chromium calls and the redundant outer `--check` guard in the documented command into
      that single call, and renumber the step list.
- [X] T055 Update the guard test: exact command, `--setup` fixture, one-call assertion and the new order.
- [X] T056 Re-run the focused suites and the documented command end to end, and record the warm-run timing.
- [X] T057 Fix the review finding that `eval "$(… --setup)"` discards the substitution's exit status: capture the
      output first (`chromium_env="$(…)" && eval "$chromium_env"`) so a failed provision or persistence write aborts
      the chain before the probe, as the two direct calls did.
- [X] T058 Add a failing-`--setup` guard case that proves the probe is never reached, and re-run the focused suites.
- [X] T059 Keep even the cold path's stdout clean: the two `apt-get` calls now send their output to stderr, and `--setup`
      runs `provision >&2` as the structural guarantee, so apt chatter can never be captured and executed by `eval`.
- [X] T060 Add a cold-provision test with fake `apt-get`/`dpkg-deb` that emits a canary command on stdout and proves it
      reaches stderr only, never `eval`.

## Phase 6: Records and release

- [X] T050 Update the Memory Bank with the verified runtime facts and the milestone.
- [X] T051 Open one regular, non-draft pull request against `main` and hand it off unmerged (#2093).
- [X] T052 Address the four reviewer findings in a follow-up commit and re-verify on the new head.
