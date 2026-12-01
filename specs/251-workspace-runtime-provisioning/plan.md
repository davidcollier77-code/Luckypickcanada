# Implementation Plan: Workspace Runtime Provisioning for Node.js 26 and Chromium 1255

**Feature**: `specs/251-workspace-runtime-provisioning/spec.md`

**Branch**: `freebuff/146ac0e8585556f3530f4aea`

**Input**: Owner-authorized repair of the repository's own startup tooling after the startup-script investigation.

## Summary

Add `scripts/bootstrap-node.sh` so the documented startup command provisions Node.js 26.x on an image that ships
another major, point `README.md` and its guard test at that command, and complete the Chromium package and object lists
in `scripts/setup-chromium-libs.sh` so its strict `ldd` check can pass with the pinned browser.

## Technical Context

- **Runtime**: Node.js 26.x (`package.json#engines`), pnpm 10.30.3 (`package.json#packageManager`), Vitest for tests.
- **Platform**: Freebuff Cloud workspace image: Node.js 24.22.1, no nvm/fnm, no Chromium runtime libraries, `sudo`
  refused by `no new privileges`. apt is usable only as an unprivileged downloader with `dpkg-deb -x`.
- **Consumers of the library check**: `scripts/playwright-cli.sh`, `scripts/setup-playwright-agent.sh`,
  `scripts/setup-media-tools.sh`, `playwright.config.ts` via the provisioned prefix.
- **Test runner**: Vitest, reading the scripts as text and executing them in temp fixtures, as
  `__tests__/bootstrap-pnpm.test.js` and `__tests__/setup-chromium-runtime-detect.test.js` already do.
- **Measured evidence**: `libgbm.so.1` missing after a complete 18-package download; exit 127 with `libglib-2.0.so.0`,
  `libnspr4.so`, `libgbm.so.1`, `libdrm.so.2`; `PASS 2 Chromium binaries link with 0 missing shared objects` once the
  graphics packages are unpacked; Node.js 26.14.0 installed and verified in 2.9 s.

## Constitution Check

- **Single source of truth**: `AGENTS.md` untouched; no governance file changes.
- **Verify before acting**: the missing objects, the failing check and the successful launch were measured before the
  lists were edited.
- **Implementation sequence**: spec, plan, tasks and implementation are committed together.
- **Protect core systems**: no dependency, lockfile, workflow, secret, permission or application change; the browser
  and library install paths stay unprivileged and user-owned.
- **Resource conservation**: no new paid service; the Node download is a one-time 30 MB and is reused afterwards.

## Design Decisions

### D1 — A separate bootstrap script, not a longer command

The documented command already chains nine steps. Node provisioning is a distinct responsibility with its own reuse
rules and failure modes, so it lives in `scripts/bootstrap-node.sh`, symmetrical with `scripts/bootstrap-pnpm.sh`:
sourceable, exports `PATH`, `return`s to a sourced caller and `exit`s when executed directly. Inlining either the
version-manager dance or a download into the command would make the command unreadable and untestable.

### D2 — Version managers are probed, never required

The image has no nvm or fnm, which is exactly what made the previous approach fail. The bootstrap therefore treats
`NODE26_BIN_DIR`, its own prefix, nvm and fnm as reuse candidates, and falls back to the official tarball. Availability
is decided by the binary's reported major, so a stale or wrong directory cannot be mistaken for a good install.

### D3 — Download only from nodejs.org, verified

`https://nodejs.org/dist/latest-v26.x/SHASUMS256.txt` supplies both the archive name and its SHA-256. The archive is
selected by exact platform suffix, hashed locally and compared before extraction, so a partial download or a
substituted archive fails loudly. No third-party installer script is piped into a shell.

### D4 — Complete the existing list instead of adding a second provisioner

`setup-chromium-libs.sh` already owns the unprivileged apt-download path, fonts, detection modes and the strict `ldd`
check. The repair is the package list plus the required-object list, so every consumer (`playwright-cli.sh`,
`setup-playwright-agent.sh`, `setup-media-tools.sh`) is fixed at once rather than each gaining its own graphics
workaround.

### D5 — One `--setup` call for the Chromium runtime step

The command called `scripts/setup-chromium-libs.sh` four times — `--check`, provisioning, `--env` and `--persist` — and
its `--check || provision` guard repeated the reuse decision the script already makes internally. `--setup` performs the
same work in one process: reuse or provision, the strict `ldd` check whenever a Chromium binary exists (the
browser-independent gate otherwise), the durable wiring, then the exports for the caller to evaluate. Diagnostics and
readiness lines moved to stderr so `eval` reads only shell statements. The two `setup-playwright-agent.sh` calls stay
separate: they are different phases with the library environment in between — the download needs no
`LD_LIBRARY_PATH`, and the launch probe needs the exports that only exist after the runtime step.

The single call must keep its failure semantics: `eval "$(… --setup)"` would discard the substitution's exit status and
evaluate an empty string, returning 0 after a failed download, strict check or persistence write. The command therefore
captures the output first (`chromium_env="$(… --setup)" && eval "$chromium_env"`), and the guard suite runs a failing
fixture to prove the chain stops before the probe.

Stdout purity has to hold on the cold path too. `provision` prints its own progress to stderr, but the two `apt-get` calls
originally inherited stdout, so a notice from apt on a first provision would have been captured as shell text and executed.
Both calls now redirect to stderr, and `--setup` runs `provision >&2` so the guarantee does not depend on each command
inside it remembering to redirect.

## Project Structure

### Documentation

- `specs/251-workspace-runtime-provisioning/spec.md`, `plan.md`, `tasks.md`
- `README.md` — the documented startup command and its step list.

### Source

- `scripts/bootstrap-node.sh` (new)
- `scripts/setup-chromium-libs.sh` — package and required-object lists.

### Tests

- `__tests__/bootstrap-node.test.js` (new)
- `__tests__/freebuff-startup-command.test.js`, `__tests__/setup-chromium-runtime-detect.test.js`,
  `__tests__/setup-chromium-env-shell-safety.test.js` — mirrors and command pins.

## Verification Strategy

- `bash -n` on both scripts.
- Focused Vitest: startup command, Node bootstrap, both Chromium library suites, the Playwright wrapper and toolkit.
- Cold provision from an empty prefix, then `--check` and a headless launch.
- The documented command executed end to end on this image.
- `./freebuff-verify.sh` for the frozen install, gates, Python checkers, type check, full suite, build and size cap.
