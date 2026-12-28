#!/usr/bin/env bash
# Collect the working-tree changes of a sync run into an artifact directory
# (layout: see verify-artifact.sh), then verify it. Run from the repo root.
# The artifact directory should live outside the repo; if it is inside, it is
# excluded from the change scan so the collector never reports its own output.
# Usage: collect-artifact.sh <out-dir>
# Writes changed=true|false to $GITHUB_OUTPUT (stdout when unset).
set -euo pipefail
out="${1:?artifact dir}"
res="${GITHUB_OUTPUT:-/dev/stdout}"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
mkdir -p "$out/files"
: > "$out/deleted.txt"

excl=()
abs_out="$(cd "$out" && pwd -P)"
abs_repo="$(pwd -P)"
if [[ "$abs_out" == "$abs_repo"/* ]]; then excl=(":(exclude)${abs_out#"$abs_repo"/}"); fi

n=0
# --modified also lists files deleted from the work tree; those belong to deleted.txt.
while IFS= read -r -d '' f; do
  [[ "$f" == SYNC_REPORT.md ]] && continue
  [[ -e "$f" || -L "$f" ]] || continue
  mkdir -p "$out/files/$(dirname "$f")"
  cp -P "$f" "$out/files/$f"
  n=$((n+1))
done < <(git ls-files -z --modified --others --exclude-standard -- . "${excl[@]}")
while IFS= read -r -d '' f; do
  printf '%s\n' "$f" >> "$out/deleted.txt"
  n=$((n+1))
done < <(git ls-files -z --deleted -- . "${excl[@]}")

if [[ $n -eq 0 ]]; then
  echo "changed=false" >> "$res"
  [[ -n "${GITHUB_STEP_SUMMARY:-}" ]] && echo "Already up to date; no PR needed." >> "$GITHUB_STEP_SUMMARY"
  exit 0
fi
if [[ -f SYNC_REPORT.md && ! -L SYNC_REPORT.md ]]; then
  cp SYNC_REPORT.md "$out/pr-body.md"
else
  printf 'Automated sync of upstream Pstack. The engine produced no report; review the diff carefully.\n' > "$out/pr-body.md"
fi
"$here/verify-artifact.sh" "$out"
echo "changed=true" >> "$res"
