# Clean-HOME verification — Node.js 26 tool-shell persistence (Spec 325)

**Date:** 2026-12-20
**Worktree:** `/workspace/chats/922a6a8739ab3b2d14baeef8/node_modules/lpc-spec325-worktree` (clean branch `freebuff/325-node26-tool-shell-persistence` at `6a87b923def75128e739b18c9507e5a3c2451348` plus the uncommitted Spec 325 changes)

**Important limitation:** This is a clean-HOME reproduction, not a genuinely new Freebuff workspace. The actual Freebuff Project Settings value (`bun install`) and README startup instructions are unchanged. The real Settings integration has not been changed or verified, so real fresh-workspace verification remains outstanding.

## Environment

```bash
WT="/workspace/chats/922a6a8739ab3b2d14baeef8/node_modules/lpc-spec325-worktree"
BASE_PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/snap/bin:/opt/freebuff/toolchains/bun/1.3.14/bin"
FRESH="$(mktemp -d /tmp/freebuff-325-clean-XXXXXX)"
FRESH_HOME="$FRESH/home"
FRESH_PATH="$FRESH_HOME/.bun/bin:$FRESH_HOME/.local/bin:$BASE_PATH"
mkdir -p "$FRESH_HOME"
```

Every shell below started with `HOME="$FRESH_HOME"`, `PATH="$FRESH_PATH"`, and `BASH_ENV`, `ENV`, `NODE26_BIN_DIR`, `NODE26_PREFIX`, `NODE26_REQUIRED_MAJOR` and `NVM_DIR` unset.

## Before bootstrap — independent `/bin/bash -c`

Command:

```bash
env -u BASH_ENV -u ENV -u NODE26_BIN_DIR -u NODE26_PREFIX -u NODE26_REQUIRED_MAJOR -u NVM_DIR \
  HOME="$FRESH_HOME" PATH="$FRESH_PATH" /bin/bash -c \
  'printf "NODE_PATH:%s\n" "$(command -v node)"; node --version; printf "NPM_PATH:%s\n" "$(command -v npm)"; npm --version; if command -v pnpm >/dev/null 2>&1; then printf "PNPM_PATH:%s\n" "$(command -v pnpm)"; pnpm --version; else echo "PNPM_PATH:none"; fi'
```

Observed result:

```text
NODE_PATH:/usr/local/bin/node
v24.22.1
NPM_PATH:/usr/local/bin/npm
11.19.1
PNPM_PATH:none
```

## Bootstrap run

Command:

```bash
env -u BASH_ENV -u ENV -u NODE26_BIN_DIR -u NODE26_PREFIX -u NODE26_REQUIRED_MAJOR -u NVM_DIR \
  HOME="$FRESH_HOME" PATH="$FRESH_PATH" /bin/bash -lc \
  'cd "$WT"; source scripts/bootstrap-node.sh && bash scripts/verify-startup.sh && source scripts/bootstrap-pnpm.sh'
```

Observed result (exit 0):

```text
Installing Node.js 26 (official linux-x64 build) into /tmp/freebuff-325-clean-rTUH8q/home/.local/node-v26 ...
✅ Using Node.js v26.15.1 (/tmp/freebuff-325-clean-rTUH8q/home/.local/node-v26/bin/node)
✅ Startup context check passed.
Verified: AGENTS.md, all four Memory Bank files, and a valid .docs/manifest.json.
AGENTS.md is 22474 bytes, inside the 65536-byte Freebuff context budget.
IMPORTANT: This verifies file availability, not model-context loading. Freebuff injects AGENTS.md only;
follow its initialization step and read all four Memory Bank files, the manifest, and only relevant
reference documents before task work.
Installing pnpm 10.30.3 into /tmp/freebuff-325-clean-rTUH8q/home/.local ...
added 1 package in 1s
✅ Using pnpm 10.30.3 (/tmp/freebuff-325-clean-rTUH8q/home/.local/bin/pnpm)
```

Resulting links in `$FRESH_HOME/.local/bin`:

```text
node -> /tmp/freebuff-325-clean-rTUH8q/home/.local/node-v26/bin/node
npm -> /tmp/freebuff-325-clean-rTUH8q/home/.local/node-v26/bin/npm
npx -> /tmp/freebuff-325-clean-rTUH8q/home/.local/node-v26/bin/npx
pnpm -> ../lib/node_modules/pnpm/bin/pnpm.cjs
node realpath: /tmp/freebuff-325-clean-rTUH8q/home/.local/node-v26/bin/node
pnpm realpath: /tmp/freebuff-325-clean-rTUH8q/home/.local/lib/node_modules/pnpm/bin/pnpm.cjs
```

## Later independent non-interactive shells (Node 24 still later on PATH)

Command used for each fresh `/bin/bash -c` process:

```bash
env -u BASH_ENV -u ENV -u NODE26_BIN_DIR -u NODE26_PREFIX -u NODE26_REQUIRED_MAJOR -u NVM_DIR \
  HOME="$FRESH_HOME" PATH="$FRESH_PATH" /bin/bash -c \
  'printf "NODE_PATH:%s\n" "$(command -v node)"; node --version; printf "NPM_PATH:%s\n" "$(command -v npm)"; npm --version; printf "NPX_PATH:%s\n" "$(command -v npx)"; npx --version; printf "PNPM_PATH:%s\n" "$(command -v pnpm)"; pnpm --version; printf "PNPM_EXEC_NODE_VERSION:%s\n" "$(pnpm exec node --version)"; printf "PNPM_EXEC_NODE_PATH:%s\n" "$(pnpm exec node -p "process.execPath")"'
```

Observed result from later shell 1:

```text
NODE_PATH:/tmp/freebuff-325-clean-rTUH8q/home/.local/bin/node
v26.15.1
NPM_PATH:/tmp/freebuff-325-clean-rTUH8q/home/.local/bin/npm
11.21.3
NPX_PATH:/tmp/freebuff-325-clean-rTUH8q/home/.local/bin/npx
11.21.3
PNPM_PATH:/tmp/freebuff-325-clean-rTUH8q/home/.local/bin/pnpm
10.30.3
PNPM_EXEC_NODE_VERSION:v26.15.1
PNPM_EXEC_NODE_PATH:/tmp/freebuff-325-clean-rTUH8q/home/.local/node-v26/bin/node
```

Later shell 2 returned the same paths and versions, including `PNPM_EXEC_NODE_VERSION:v26.15.1`. A later login shell (`/bin/bash -lc`) also resolved the same `.local/bin` paths and versions.

## Repeat bootstrap execution

Repeat with the normal base PATH (`.local/bin` ahead of `/usr/local/bin`), command:

```bash
env -u BASH_ENV -u ENV -u NODE26_BIN_DIR -u NODE26_PREFIX -u NODE26_REQUIRED_MAJOR -u NVM_DIR \
  HOME="$FRESH_HOME" PATH="$FRESH_PATH" /bin/bash -lc \
  'cd "$WT"; source scripts/bootstrap-node.sh && source scripts/bootstrap-pnpm.sh'
```

Observed result (exit 0): `✅ Using Node.js v26.15.1 (.../.local/bin/node)` and `✅ Using pnpm 10.30.3 (.../.local/bin/pnpm)`.

Repeat with Node 24 first and `.local/bin` omitted from PATH, command:

```bash
env -u BASH_ENV -u ENV -u NODE26_BIN_DIR -u NODE26_PREFIX -u NODE26_REQUIRED_MAJOR -u NVM_DIR \
  HOME="$FRESH_HOME" PATH="$FRESH_HOME/.bun/bin:$BASE_PATH" /bin/bash -lc \
  'cd "$WT"; source scripts/bootstrap-node.sh && source scripts/bootstrap-pnpm.sh'
```

Observed result (exit 0): `✅ Using Node.js v26.15.1 (.../.local/node-v26/bin/node)` and `✅ Using pnpm 10.30.3 (.../.local/bin/pnpm)`. Link targets after both repeat runs were unchanged and still pointed to the same Node 26 commands and pnpm file.

## Conflicting pre-existing paths

### Existing regular file

```bash
C1="$(mktemp -d /tmp/freebuff-325-conflict-file-XXXXXX)"
mkdir -p "$C1/home/.local/bin"
printf '#!/bin/bash\nprintf "CUSTOM_NODE\n"\n' > "$C1/home/.local/bin/node"
chmod 755 "$C1/home/.local/bin/node"
env -u BASH_ENV -u ENV -u NODE26_PREFIX -u NODE26_REQUIRED_MAJOR -u NVM_DIR \
  HOME="$C1/home" PATH="$C1/home/.bun/bin:$C1/home/.local/bin:$BASE_PATH" \
  NODE26_BIN_DIR="$FRESH_HOME/.local/node-v26/bin" /bin/bash -lc \
  'cd "$WT"; source scripts/bootstrap-node.sh; status=$?; printf "CONFLICT_EXIT:%s\n" "$status"; printf "NODE_CONTENT:%s\n" "$(cat "$HOME/.local/bin/node" | tail -1)"; printf "NPM_EXISTS:%s\n" "$([ -e "$HOME/.local/bin/npm" ] && echo yes || echo no)"; printf "NPX_EXISTS:%s\n" "$([ -e "$HOME/.local/bin/npx" ] && echo yes || echo no)"; exit 0'
```

Observed result:

```text
❌ Node.js bootstrap: refusing to overwrite existing path /tmp/freebuff-325-conflict-file-il3rm2/home/.local/bin/node; move it or remove it before retrying
CONFLICT_EXIT:1
NODE_CONTENT:printf "CUSTOM_NODE\n"
NPM_EXISTS:no
NPX_EXISTS:no
```

### Existing unrelated symlink

```bash
C2="$(mktemp -d /tmp/freebuff-325-conflict-link-XXXXXX)"
mkdir -p "$C2/home/.local/bin"
ln -s /usr/local/bin/node "$C2/home/.local/bin/npm"
env -u BASH_ENV -u ENV -u NODE26_PREFIX -u NODE26_REQUIRED_MAJOR -u NVM_DIR \
  HOME="$C2/home" PATH="$C2/home/.bun/bin:$C2/home/.local/bin:$BASE_PATH" \
  NODE26_BIN_DIR="$FRESH_HOME/.local/node-v26/bin" /bin/bash -lc \
  'cd "$WT"; source scripts/bootstrap-node.sh; status=$?; printf "CONFLICT_EXIT:%s\n" "$status"; printf "NPM_TARGET:%s\n" "$(readlink "$HOME/.local/bin/npm")"; printf "NODE_EXISTS:%s\n" "$([ -e "$HOME/.local/bin/node" ] && echo yes || echo no)"; printf "NPX_EXISTS:%s\n" "$([ -e "$HOME/.local/bin/npx" ] && echo yes || echo no)"; exit 0'
```

Observed result:

```text
❌ Node.js bootstrap: refusing to overwrite existing symlink /tmp/freebuff-325-conflict-link-TPpSZA/home/.local/bin/npm (points to /usr/local/bin/node); move it or remove it before retrying
CONFLICT_EXIT:1
NPM_TARGET:/usr/local/bin/node
NODE_EXISTS:no
NPX_EXISTS:no
```

Both conflict cases preserve the existing file or link and create no partial command links. These results do not prove behavior in a genuinely new Freebuff workspace; that verification remains outstanding until the real Settings/startup integration is verified separately.
