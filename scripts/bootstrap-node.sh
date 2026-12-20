#!/usr/bin/env bash
# Ensure Node.js 26.x — the major package.json#engines pins and the one
# scripts/setup-playwright-agent.sh accepts — is available.
# Source this file to add the validated Node.js bin directory to the caller's PATH
# and expose its node, npm and npx commands in $HOME/.local/bin for later
# non-interactive tool shells.
#
# A workspace image that ships another major, or no Node.js at all, installs the
# official Node.js 26 tarball into $HOME/.local/node-v26. The download is verified
# against the SHA-256 that nodejs.org publishes for that release, so a truncated or
# substituted archive fails here instead of at the first `node` invocation.
#
# Reused before anything is downloaded, in this order:
#   $NODE26_BIN_DIR, $NODE26_PREFIX/bin, ~/.nvm/versions/node/v26.*/bin,
#   ~/.local/share/fnm/node-versions/v26.*/installation/bin
#
# Environment:
#   NODE26_PREFIX          install directory (default $HOME/.local/node-v26)
#   NODE26_BIN_DIR         an existing Node.js 26 bin directory to prefer
#   NODE26_REQUIRED_MAJOR  expected major (default 26)
#   NVM_DIR                nvm root probed for an existing install (default ~/.nvm)

_bootstrap_node_expose_bins() {
  local node_bin_dir="$1"
  local home_dir="${HOME%/}"
  local local_bin_dir link_name src dest existing_target existing_real source_real
  local -a link_names=(node npm npx)

  if [[ -z "$node_bin_dir" || "$node_bin_dir" != /* ]]; then
    printf '❌ Node.js bootstrap: refusing unsafe Node.js binary directory (%s)\n' "$node_bin_dir" >&2
    return 1
  fi
  if [[ -z "$home_dir" || "$home_dir" != /* ]]; then
    printf '❌ Node.js bootstrap: cannot expose Node.js without an absolute HOME\n' >&2
    return 1
  fi

  for link_name in "${link_names[@]}"; do
    src="$node_bin_dir/$link_name"
    if [[ ! -f "$src" || ! -x "$src" ]]; then
      printf '❌ Node.js bootstrap: validated Node.js %s install is missing executable %s\n' "${NODE26_REQUIRED_MAJOR:-26}" "$src" >&2
      return 1
    fi
  done

  local_bin_dir="$home_dir/.local/bin"
  if ! mkdir -p "$local_bin_dir"; then
    printf '❌ Node.js bootstrap: could not create %s\n' "$local_bin_dir" >&2
    return 1
  fi
  local_bin_dir="$(cd -- "$local_bin_dir" && pwd -P)" || {
    printf '❌ Node.js bootstrap: could not resolve %s\n' "$local_bin_dir" >&2
    return 1
  }
  if [[ -z "$local_bin_dir" || "$local_bin_dir" != /* ]]; then
    printf '❌ Node.js bootstrap: refusing unsafe binary directory (%s)\n' "$local_bin_dir" >&2
    return 1
  fi
  if [[ "$local_bin_dir" == "$node_bin_dir" ]]; then
    return 0
  fi

  # Preflight every destination before creating any link. A conflict must leave
  # all existing paths untouched and must not create a partial toolchain.
  for link_name in "${link_names[@]}"; do
    src="$node_bin_dir/$link_name"
    dest="$local_bin_dir/$link_name"
    if [[ -L "$dest" ]]; then
      existing_target="$(readlink -- "$dest" 2>/dev/null || true)"
      if [[ "$existing_target" != "$src" ]]; then
        existing_real="$(readlink -f -- "$dest" 2>/dev/null || true)"
        source_real="$(readlink -f -- "$src" 2>/dev/null || true)"
        if [[ -z "$existing_real" || -z "$source_real" || "$existing_real" != "$source_real" ]]; then
          printf '❌ Node.js bootstrap: refusing to overwrite existing symlink %s (points to %s); move it or remove it before retrying\n' "$dest" "${existing_target:-unresolved}" >&2
          return 1
        fi
      fi
    elif [[ -e "$dest" ]]; then
      printf '❌ Node.js bootstrap: refusing to overwrite existing path %s; move it or remove it before retrying\n' "$dest" >&2
      return 1
    fi
  done

  for link_name in "${link_names[@]}"; do
    src="$node_bin_dir/$link_name"
    dest="$local_bin_dir/$link_name"
    [[ -L "$dest" ]] && continue
    if ! ln -s -- "$src" "$dest"; then
      printf '❌ Node.js bootstrap: could not link %s to %s\n' "$dest" "$src" >&2
      return 1
    fi
  done
  return 0
}

_bootstrap_node_entry() {
  local required_major="${NODE26_REQUIRED_MAJOR:-26}"
  local prefix="${NODE26_PREFIX:-$HOME/.local/node-v26}"
  local nvm_dir="${NVM_DIR:-$HOME/.nvm}"
  local path_node="" node_bin_dir="" candidate candidate_major arch sums tarball expected actual tmp
  local nvm_candidate fnm_candidate home_dir
  local -a candidates=()

  # The install branch below removes and rewrites this prefix, so it is normalised with
  # parameter expansion only — no external command, which a minimal environment may not
  # have — before any comparison, so "//" or "$HOME/" spellings cannot slip past the
  # safety check that rejects the root and $HOME themselves.
  while [[ "$prefix" == *//* ]]; do prefix="${prefix%%//*}/${prefix#*//}"; done
  while [[ "$prefix" == */. || "$prefix" == */ ]]; do
    [[ "$prefix" == "/" ]] && break
    prefix="${prefix%/.}"
    prefix="${prefix%/}"
  done

  path_node="$(type -P node 2>/dev/null || true)"
  # type -P resolves the first `node` on PATH, so a hit here is already the binary every
  # later command would pick: nothing needs reordering before returning.
  if [[ -n "$path_node" && "$path_node" == /* && -x "$path_node" ]] \
    && candidate_major="$("$path_node" -p 'process.versions.node.split(".")[0]' 2>/dev/null)" \
    && [[ "$candidate_major" == "$required_major" ]]; then
    node_bin_dir="$(readlink -f -- "$path_node" 2>/dev/null || true)"
    if [[ -z "$node_bin_dir" || "$node_bin_dir" != /* ]]; then
      printf '❌ Node.js bootstrap: could not resolve %s\n' "$path_node" >&2
      return 1
    fi
    node_bin_dir="${node_bin_dir%/*}"
    [[ -n "$node_bin_dir" ]] || node_bin_dir="/"
    if ! _bootstrap_node_expose_bins "$node_bin_dir"; then
      return 1
    fi
    printf '✅ Using Node.js %s (%s)\n' "$("$path_node" --version)" "$path_node"
    return 0
  fi

  # Collected into an array first: an unquoted glob in a for-list word-splits when the
  # probe path contains spaces, which would silently skip an existing install.
  candidates+=("${NODE26_BIN_DIR:-}" "$prefix/bin")
  for nvm_candidate in "$nvm_dir"/versions/node/v"$required_major".*/bin; do
    candidates+=("$nvm_candidate")
  done
  for fnm_candidate in "$HOME"/.local/share/fnm/node-versions/v"$required_major".*/installation/bin; do
    candidates+=("$fnm_candidate")
  done

  for candidate in "${candidates[@]}"; do
    [[ -n "$candidate" ]] || continue
    [[ "$candidate" == /* && -x "$candidate/node" ]] || continue
    candidate_major="$("$candidate/node" -p 'process.versions.node.split(".")[0]' 2>/dev/null)" || continue
    if [[ "$candidate_major" == "$required_major" ]]; then
      node_bin_dir="$candidate"
      break
    fi
  done

  if [[ -z "$node_bin_dir" ]]; then
    # This branch deletes and rewrites the prefix, so the path is validated before any
    # destructive command: it must be absolute, must not be the root or $HOME itself, and
    # must not climb with ".." out of the directory it names.
    home_dir="${HOME%/}"
    if [[ -z "$prefix" || "$prefix" != /* || "$prefix" == "/" || "$prefix" == "$home_dir" \
      || "$prefix" == *"/../"* || "$prefix" == *"/.." ]]; then
      printf '❌ Node.js bootstrap: refusing unsafe install prefix (%s)\n' "$prefix" >&2
      return 1
    fi

    # Dependencies are checked before anything else touches the host, so a minimal
    # environment fails with one actionable message instead of a later shell error.
    if ! command -v curl >/dev/null 2>&1 \
      || ! command -v sha256sum >/dev/null 2>&1 \
      || ! command -v tar >/dev/null 2>&1; then
      printf '❌ Node.js bootstrap: cannot install Node.js %s without curl, sha256sum and tar\n' "$required_major" >&2
      return 1
    fi

    case "$(uname -m)" in
      x86_64 | amd64) arch=x64 ;;
      aarch64 | arm64) arch=arm64 ;;
      *)
        printf '❌ Node.js bootstrap: unsupported CPU architecture: %s\n' "$(uname -m)" >&2
        return 1
        ;;
    esac

    printf 'Installing Node.js %s (official linux-%s build) into %s ...\n' "$required_major" "$arch" "$prefix" >&2
    if ! sums="$(curl -fsSL --retry 3 "https://nodejs.org/dist/latest-v${required_major}.x/SHASUMS256.txt")"; then
      printf '❌ Node.js bootstrap: could not read the Node.js %s release checksums\n' "$required_major" >&2
      return 1
    fi

    # One release per platform in the sums file: match the exact archive suffix so
    # the .tar.gz sibling or a header line can never be selected.
    expected="$(printf '%s\n' "$sums" | awk -v suffix="linux-$arch.tar.xz" '$2 ~ suffix "$" { print $1; exit }')"
    tarball="$(printf '%s\n' "$sums" | awk -v suffix="linux-$arch.tar.xz" '$2 ~ suffix "$" { print $2; exit }')"
    if [[ -z "$expected" || -z "$tarball" ]]; then
      printf '❌ Node.js bootstrap: no linux-%s archive listed for Node.js %s\n' "$arch" "$required_major" >&2
      return 1
    fi
    # Both values come from the remote sums file and are used as a URL path and a local
    # filename, so their shape is checked before either is used.
    if [[ ! "$tarball" =~ ^node-v[0-9]+\.[0-9]+\.[0-9]+-linux-(x64|arm64)\.tar\.xz$ ]]; then
      printf '❌ Node.js bootstrap: unexpected archive name in the release checksums: %s\n' "$tarball" >&2
      return 1
    fi
    if [[ ! "$expected" =~ ^[0-9a-f]{64}$ ]]; then
      printf '❌ Node.js bootstrap: unexpected checksum format for %s\n' "$tarball" >&2
      return 1
    fi

    tmp="$(mktemp -d)"
    if ! curl -fsSL --retry 3 -o "$tmp/$tarball" "https://nodejs.org/dist/latest-v${required_major}.x/$tarball"; then
      rm -rf "$tmp"
      printf '❌ Node.js bootstrap: could not download %s\n' "$tarball" >&2
      return 1
    fi

    actual="$(sha256sum "$tmp/$tarball" | awk '{print $1}')"
    if [[ "$actual" != "$expected" ]]; then
      rm -rf "$tmp"
      printf '❌ Node.js bootstrap: checksum mismatch for %s\n' "$tarball" >&2
      return 1
    fi

    if ! rm -rf "$prefix"; then
      rm -rf "$tmp"
      printf '❌ Node.js bootstrap: could not remove the previous install at %s\n' "$prefix" >&2
      return 1
    fi
    if ! mkdir -p "$prefix" \
      || ! tar -xJf "$tmp/$tarball" -C "$prefix" --strip-components=1; then
      rm -rf "$tmp" "$prefix"
      printf '❌ Node.js bootstrap: could not unpack %s into %s\n' "$tarball" "$prefix" >&2
      return 1
    fi
    rm -rf "$tmp"
    node_bin_dir="$prefix/bin"
  fi

  if [[ ! -x "$node_bin_dir/node" ]]; then
    printf '❌ Node.js bootstrap: no Node.js %s binary at %s\n' "$required_major" "$node_bin_dir" >&2
    return 1
  fi
  candidate_major="$("$node_bin_dir/node" -p 'process.versions.node.split(".")[0]' 2>/dev/null)" || candidate_major=""
  if [[ "$candidate_major" != "$required_major" ]]; then
    printf '❌ Node.js bootstrap: %s does not report Node.js %s\n' "$node_bin_dir/node" "$required_major" >&2
    return 1
  fi

  node_bin_dir="$(cd -- "$node_bin_dir" && pwd -P)" || {
    printf '❌ Node.js bootstrap: could not resolve %s\n' "$node_bin_dir" >&2
    return 1
  }
  if [[ -z "$node_bin_dir" || "$node_bin_dir" != /* ]]; then
    printf '❌ Node.js bootstrap: refusing unsafe Node.js binary directory (%s)\n' "$node_bin_dir" >&2
    return 1
  fi
  if ! _bootstrap_node_expose_bins "$node_bin_dir"; then
    return 1
  fi

  if [[ -z "$PATH" ]]; then
    export PATH="$node_bin_dir"
  else
    case ":$PATH:" in
      *":$node_bin_dir:"*) ;;
      *) export PATH="$node_bin_dir:$PATH" ;;
    esac
  fi
  printf '✅ Using Node.js %s (%s)\n' "$("$node_bin_dir/node" --version)" "$node_bin_dir/node"
  return 0
}

# Keep helper state private to the function; remove it before returning to a sourced caller.
if _bootstrap_node_entry; then
  unset -f _bootstrap_node_entry _bootstrap_node_expose_bins
  if [[ "${BASH_SOURCE[0]}" != "${0}" ]]; then
    return 0
  fi
  exit 0
else
  unset -f _bootstrap_node_entry _bootstrap_node_expose_bins
  if [[ "${BASH_SOURCE[0]}" != "${0}" ]]; then
    return 1
  fi
  exit 1
fi
