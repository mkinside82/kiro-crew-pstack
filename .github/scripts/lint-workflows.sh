#!/usr/bin/env bash
# Minimal workflow policy lint (no dependencies). Complements actionlint, which
# is not run in CI because it would be one more downloaded binary.
set -euo pipefail
shopt -s nullglob
fail=0
files=(.github/workflows/*.yml)
for f in "${files[@]}"; do
  # 1. every `uses:` is a full 40-hex commit SHA (local ./ actions allowed)
  while IFS= read -r line; do
    ref="${line#*uses:}"; ref="${ref//[[:space:]]/}"; ref="${ref%%#*}"
    [[ "$ref" == ./* ]] && continue
    if ! [[ "$ref" =~ ^[A-Za-z0-9._-]+/[A-Za-z0-9._/-]+@[0-9a-f]{40}$ ]]; then
      echo "::error file=$f::action not pinned to a 40-hex SHA: $ref"; fail=1
    fi
  done < <(grep -E '^[[:space:]-]*uses:' "$f" || true)
  # 2. forbidden triggers
  if grep -Eq '^[[:space:]]*(pull_request_target|workflow_run)[[:space:]]*:' "$f"; then
    echo "::error file=$f::pull_request_target / workflow_run are forbidden (ADR-0013 rule 4)"; fail=1
  fi
  # 3. top-level read-only permissions
  if ! grep -Eq '^permissions:[[:space:]]*$' "$f" || ! awk '/^permissions:/{f=1;next} f&&/^[^ ]/{exit} f&&/contents: read/{ok=1} END{exit !ok}' "$f"; then
    echo "::error file=$f::missing top-level 'permissions: contents: read'"; fail=1
  fi
  # 4. every checkout sets persist-credentials: false
  n_co=$(grep -cE 'uses: actions/checkout@' "$f" || true)
  n_pc=$(grep -cE 'persist-credentials: false' "$f" || true)
  if (( n_co != n_pc )); then
    echo "::error file=$f::each actions/checkout needs persist-credentials: false ($n_co checkouts, $n_pc settings)"; fail=1
  fi
  # 5. no auto-merge
  if grep -Eiq 'gh pr merge|--auto|enable-auto-merge|gh pr review.*--approve' "$f"; then
    echo "::error file=$f::auto-merge / self-approval is forbidden (ADR-0013 rule 5)"; fail=1
  fi
  # 6. timeouts: number of jobs must equal number of timeout-minutes
  n_j=$(awk '/^jobs:/{j=1;next} j&&/^  [A-Za-z0-9_-]+:[[:space:]]*$/{c++} END{print c+0}' "$f")
  n_t=$(grep -cE '^    timeout-minutes:' "$f" || true)
  if (( n_j != n_t )); then
    echo "::error file=$f::every job needs timeout-minutes ($n_j jobs, $n_t timeouts)"; fail=1
  fi
  # 7. every `node tools/...` path named in a workflow exists
  while IFS= read -r t; do
    [[ -f "$t" ]] || { echo "::error file=$f::$t does not exist"; fail=1; }
  done < <(grep -oE 'node tools/[A-Za-z0-9._/-]+\.mjs' "$f" | sed 's/^node //' | sort -u)
done
for s in .github/scripts/*.sh; do bash -n "$s" || fail=1; done
exit $fail
