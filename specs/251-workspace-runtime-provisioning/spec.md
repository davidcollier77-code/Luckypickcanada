# Feature Specification: Workspace Runtime Provisioning for Node.js 26 and Chromium 1255

**Feature Branch**: `freebuff/146ac0e8585556f3530f4aea`

**Created**: 2026-12-01

**Status**: Draft

**Input**: User description: "the missing Chromium libraries is resolved in your startup script... the QA and CI checkers are using it too... make sure they got the proper one." Authorized follow-up to the startup-script investigation: the repository's own startup tooling must provision the runtime this project needs, not only the Settings copy.

## Context

A fresh Freebuff workspace image ships **Node.js 24.22.1**, has **no nvm, no fnm** and none of Chromium's Linux
runtime libraries. The repository requires Node.js 26.x (`package.json#engines`, and `scripts/setup-playwright-agent.sh`
exits non-zero on any other major), so the documented startup command could not complete on that image at all: it has
no Node step, and `scripts/bootstrap-pnpm.sh` can only succeed once a usable `node`/`npm` exists.

Two further defects were measured rather than assumed:

- `scripts/setup-chromium-libs.sh` downloaded and unpacked its 18 packages successfully, then failed its own strict
  `ldd` check with `FAIL ... still misses 1 shared object(s)` for `libgbm.so.1`. Chromium 1255 (Chrome 159) links
  `libgbm` and `libdrm`; neither package was in the list. A direct headless launch died with exit 127 on
  `libglib-2.0.so.0`, `libnspr4.so`, `libgbm.so.1` and `libdrm.so.2` before the packages were added.
- With `libgbm1` and `libdrm2` unpacked alongside `libwayland-server0`, `libxcb-dri3-0`, `libxshmfence1` and
  `libx11-xcb1`, the strict check reported `PASS 2 Chromium binaries link with 0 missing shared objects` and a real
  headless launch rendered a probe page.

`scripts/playwright-cli.sh`, `scripts/setup-playwright-agent.sh` and `scripts/setup-media-tools.sh` all consume that
library check, so the omission blocked the browser tooling as well as the startup command.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The documented startup command works on an image without Node 26 (Priority: P1)

As the repository owner, I need the startup command documented in `README.md` to provision Node.js 26.x itself, so
that a workspace whose image ships another major (or no Node.js at all) still reaches a working dependency tree and
Playwright CLI instead of stopping at a version error.

**Why this priority**: Without it, every repository task on that image begins with a manual runtime repair, and the
documented procedure is simply wrong for the environment it is written for.

**Independent Test**: Run the documented command on the current image and confirm it reports Node.js 26, installs from
the frozen lockfile, and reaches the Playwright CLI check.

**Acceptance Scenarios**:

1. **Given** an image whose `node` is another major and no version manager, **When** the documented command runs,
   **Then** `source scripts/bootstrap-node.sh` installs the official Node.js 26 build into `~/.local/node-v26`, verifies
   its published SHA-256, and the rest of the chain runs under Node.js 26.
2. **Given** a workspace that already has Node.js 26 on `PATH`, in `NODE26_BIN_DIR`, under nvm or under fnm,
   **When** the bootstrap runs, **Then** it reuses that install and downloads nothing.
3. **Given** a second startup run, **When** the bootstrap runs again, **Then** it reuses the previous install and does
   not download or rewrite it.

### User Story 2 — Chromium actually launches after provisioning (Priority: P1)

As the repository owner, I need `scripts/setup-chromium-libs.sh` to provision every shared object the pinned Chromium
links, so that its strict check and the launch probe pass instead of failing one object short.

**Why this priority**: A check that ends `FAIL ... still misses 1 shared object(s)` blocks every browser QA task and
makes the startup sequence fail closed at its last step.

**Independent Test**: Provision from an empty prefix and confirm `--check` reports `0 missing shared objects` for both
pinned binaries, then launch Chromium headlessly.

**Acceptance Scenarios**:

1. **Given** an empty library prefix, **When** the script provisions, **Then** `--check` passes for `chrome` and
   `chrome-headless-shell` with zero missing shared objects.
2. **Given** a provisioned prefix, **When** a headless launch runs, **Then** the browser renders a page.
3. **Given** a host that already provides a complete system-wide runtime, **When** the script runs, **Then** it still
   downloads nothing and exports nothing.

### Edge Cases

- **No checksum or download tool.** The bootstrap fails with one actionable message and leaves the caller's existing
  `node` untouched, rather than exporting a partial directory.
- **A truncated or substituted archive.** The SHA-256 comparison rejects it before anything is unpacked.
- **Unsupported CPU architecture.** The bootstrap reports the architecture and fails instead of downloading a wrong
  archive.
- **An image that already ships the graphics libraries.** `libgbm` present system-wide keeps the script in system mode;
  the added packages cost nothing.
- **A stale prefix from an older download.** Reuse is decided by the binary's reported major version, not by the
  directory existing.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `scripts/bootstrap-node.sh` MUST resolve Node.js 26.x and, when sourced, export its bin directory on
  `PATH`; it MUST exit non-zero when executed directly and fail without exporting anything.
- **FR-002**: It MUST reuse an existing 26.x install from `NODE26_BIN_DIR`, `$NODE26_PREFIX/bin`, nvm or fnm before
  downloading, and MUST otherwise install the official Node.js 26 tarball into `$NODE26_PREFIX`.
- **FR-003**: The download MUST be verified against nodejs.org's published SHA-256 for that archive before extraction.
- **FR-004**: The documented startup command in `README.md` MUST source `scripts/bootstrap-node.sh` before the context
  check, and the guard test MUST pin that exact command and its order.
- **FR-005**: `scripts/setup-chromium-libs.sh` MUST include `libgbm1`, `libdrm2`, `libwayland-server0`,
  `libxcb-dri3-0`, `libxshmfence1` and `libx11-xcb1` in its package list, and `libgbm.so.1` and `libdrm.so.2` in its
  required-object list.
- **FR-006**: No dependency, lockfile, workflow, secret, permission or application file may change, and nothing may be
  installed system-wide or with `sudo`.
- **FR-007**: The documented startup command MUST invoke `scripts/setup-chromium-libs.sh` exactly once, through its
  `--setup` mode, and the guard test MUST fail when that script is called more than once or when the redundant outer
  `--check` guard returns.

### Key Entities

- **Node.js bootstrap**: the sourceable script that resolves the pinned runtime and exports it on `PATH`.
- **Runtime prefix**: `~/.local/node-v26`, a user-owned directory that is reused across startups.
- **Chromium library prefix**: `~/.local/chromium-libs`, the unprivileged unpack target for the downloaded packages.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the current image, the documented startup command reaches `Playwright CLI: available` and the launch
  probe's `PASS: Chromium launched and rendered a probe page` under Node.js 26.
- **SC-002**: `scripts/setup-chromium-libs.sh --check` reports zero missing shared objects for both pinned binaries
  after a cold provision.
- **SC-003**: A warm startup run repeats the whole chain without downloading Node.js, dependencies or packages.
- **SC-004**: The focused Vitest suites covering the startup command, the Node bootstrap and both Chromium library
  mirrors pass, and the full verification script stays green with the production build strictly below 495 MiB.
- **SC-005**: One `--setup` call replaces the four Chromium invocations in the startup command, and its stdout carries
  nothing but evaluable exports so `eval` reads no progress text.
