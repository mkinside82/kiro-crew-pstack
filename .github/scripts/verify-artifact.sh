#!/usr/bin/env bash
# Validate a sync artifact directory before it is trusted. Layout:
#   <dir>/files/<repo-relative path>   changed or new files
#   <dir>/deleted.txt                  one repo-relative path per line (optional)
#   <dir>/pr-body.md                   PR body (regular file, <= 60000 bytes)
# Rules (ADR-0013 sync.yml, review M4): path allowlist, regular files only, no
# symlinks, nothing under .github/** or tools/**, size and count caps.
# Usage: verify-artifact.sh <dir>
set -euo pipefail
dir="${1:?artifact dir}"
ALLOW='^(generated/[A-Za-z0-9._/-]+|upstream/lock\.json|NOTICE\.md|LICENSE-upstream-pstack)$'
MAX_FILES=2000; MAX_FILE_BYTES=2097152; MAX_BODY_BYTES=60000
err() { echo "::error::artifact rejected: $*"; exit 1; }

[[ -d "$dir" && ! -L "$dir" ]] || err "not a directory"
# Only these top-level entries, all regular (files/ is a directory).
while IFS= read -r -d '' e; do
  case "$e" in files|deleted.txt|pr-body.md) ;; *) err "unexpected top-level entry";; esac
done < <(find "$dir" -mindepth 1 -maxdepth 1 -print0 | while IFS= read -r -d '' p; do printf '%s\0' "${p##*/}"; done)
[[ -f "$dir/pr-body.md" && ! -L "$dir/pr-body.md" ]] || err "pr-body.md missing or not a regular file"
(( $(wc -c < "$dir/pr-body.md") <= MAX_BODY_BYTES )) || err "pr-body.md too large"

check_path() {
  local p="$1"
  [[ "$p" =~ $ALLOW ]] || err "path not allowed: ${p//[^[:print:]]/?}"
  case "/$p/" in */../*|*/./*|*//*) err "unsafe path segment: $p";; esac
  case "$p" in .github/*|tools/*) err "forbidden path: $p";; esac
}

count=0
if [[ -e "$dir/files" ]]; then
  [[ -d "$dir/files" && ! -L "$dir/files" ]] || err "files is not a directory"
  # Anything that is neither a regular file nor a directory (symlink, fifo, device) is rejected.
  if [[ -n "$(find "$dir/files" ! -type f ! -type d -print | head -n 1)" ]]; then
    err "non-regular entry (symlink or special file) under files/"
  fi
  while IFS= read -r -d '' f; do
    rel="${f#"$dir"/files/}"
    check_path "$rel"
    (( $(wc -c < "$f") <= MAX_FILE_BYTES )) || err "file too large: $rel"
    count=$((count+1))
    (( count <= MAX_FILES )) || err "too many files"
  done < <(find "$dir/files" -type f -print0)
fi
if [[ -e "$dir/deleted.txt" ]]; then
  [[ -f "$dir/deleted.txt" && ! -L "$dir/deleted.txt" ]] || err "deleted.txt not a regular file"
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ -z "$line" ]] && continue
    check_path "$line"
    count=$((count+1))
    (( count <= MAX_FILES )) || err "too many entries"
  done < "$dir/deleted.txt"
fi
(( count > 0 )) || err "artifact contains no changes"
echo "Artifact ok: $count entries."
