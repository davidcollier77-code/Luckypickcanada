#!/usr/bin/env bash
# BASH_ENV hook for Freebuff's non-interactive Bash tool shells.
# Configure Freebuff Project Settings with BASH_ENV=freebuff-node26-bash-env.sh.
# The hook reuses the Node.js 26 install selected by scripts/bootstrap-node.sh.

unset LUCKYPICK_NODE26_BASH_ENV_LOADED

_freebuff_node26_apply_path() {
  local required_major=26
  local path_node="" node_bin_dir="" candidate candidate_major
  local nvm_dir="${NVM_DIR:-${HOME:-}/.nvm}"
  local fnm_dir="${HOME:-}/.local/share/fnm/node-versions"
  local prefix="${NODE26_PREFIX:-${HOME:-}/.local/node-v26}"
  local nvm_candidate fnm_candidate remaining_path
  local -a candidates=() path_candidates=()

  path_node="$(type -P node 2>/dev/null || true)"
  if [[ -n "$path_node" && "$path_node" == /* && -x "$path_node" ]]; then
    candidate_major="$("$path_node" -p 'process.versions.node.split(".")[0]' 2>/dev/null)" || candidate_major=""
    if [[ "$candidate_major" == "$required_major" ]]; then
      node_bin_dir="${path_node%/*}"
    fi
  fi

  if [[ -z "$node_bin_dir" ]]; then
    candidates+=("${NODE26_BIN_DIR:-}" "$prefix/bin")
    for nvm_candidate in "$nvm_dir"/versions/node/v"$required_major".*/bin; do
      candidates+=("$nvm_candidate")
    done
    for fnm_candidate in "$fnm_dir"/v"$required_major".*/installation/bin; do
      candidates+=("$fnm_candidate")
    done
    IFS=: read -r -a path_candidates <<< "${PATH:-}"
    candidates+=("${path_candidates[@]}")

    for candidate in "${candidates[@]}"; do
      [[ -n "$candidate" && "$candidate" == /* && -x "$candidate/node" ]] || continue
      candidate_major="$("$candidate/node" -p 'process.versions.node.split(".")[0]' 2>/dev/null)" || candidate_major=""
      if [[ "$candidate_major" == "$required_major" ]]; then
        node_bin_dir="$candidate"
        break
      fi
    done
  fi

  if [[ -n "$node_bin_dir" ]]; then
    node_bin_dir="$(cd -- "$node_bin_dir" && pwd -P)" || node_bin_dir=""
  fi
  if [[ -z "$node_bin_dir" || "$node_bin_dir" != /* || ! -x "$node_bin_dir/node" ]]; then
    unset LUCKYPICK_NODE26_BASH_ENV_LOADED
    return 0
  fi

  remaining_path=":${PATH:-}:"
  remaining_path="${remaining_path//:"$node_bin_dir":/:}"
  remaining_path="${remaining_path#:}"
  remaining_path="${remaining_path%:}"
  if [[ -n "$remaining_path" ]]; then
    PATH="$node_bin_dir:$remaining_path"
  else
    PATH="$node_bin_dir"
  fi
  export PATH
  export LUCKYPICK_NODE26_BASH_ENV_LOADED=1
}

_freebuff_node26_apply_path
unset -f _freebuff_node26_apply_path
