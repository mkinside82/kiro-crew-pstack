#!/usr/bin/env bash
# Apply an artifact already accepted by verify-artifact.sh to the working tree.
# Refuses to write through a symlink that already exists in the repository.
# Usage: apply-artifact.sh <dir>
set -euo pipefail
dir="${1:?artifact dir}"
no_symlink_path() {
  local p="$1" acc=""
  IFS=/ read -ra parts <<<"$p"
  for part in "${parts[@]}"; do
    acc="${acc:+$acc/}$part"
    [[ -L "$acc" ]] && { echo "::error::symlink in target path: $acc"; exit 1; }
  done
  return 0
}
if [[ -d "$dir/files" ]]; then
  while IFS= read -r -d '' f; do
    rel="${f#"$dir"/files/}"
    no_symlink_path "$rel"
    mkdir -p "$(dirname "$rel")"
    cp --no-dereference "$f" "$rel"
  done < <(find "$dir/files" -type f -print0)
fi
if [[ -f "$dir/deleted.txt" ]]; then
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ -z "$line" ]] && continue
    no_symlink_path "$line"
    rm -f -- "$line"
  done < "$dir/deleted.txt"
fi
