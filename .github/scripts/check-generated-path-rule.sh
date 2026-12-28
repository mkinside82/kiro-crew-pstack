#!/usr/bin/env bash
# ADR-0008 item 5: a change under generated/ needs a matching change in
# upstream/lock.json, rules/, adapter/ or tools/. Inputs: BASE_SHA (env).
set -euo pipefail
base="${BASE_SHA:-}"
if [[ -z "$base" || "$base" =~ ^0+$ ]]; then
  echo "No base commit (first push or new branch); path rule skipped."; exit 0
fi
[[ "$base" =~ ^[0-9a-f]{40}$ ]] || { echo "::error::BASE_SHA is not a 40-hex SHA"; exit 1; }
git cat-file -e "$base^{commit}" 2>/dev/null || { echo "::error::base commit not fetched"; exit 1; }
changed=$(git diff --name-only "$base" HEAD)
if grep -q '^generated/' <<<"$changed"; then
  if ! grep -qE '^(upstream/lock\.json|rules/|adapter/|tools/|NOTICE\.md)' <<<"$changed"; then
    echo "::error::generated/ changed without a change in upstream/lock.json, rules/, adapter/ or tools/ (ADR-0008 item 5)"
    exit 1
  fi
fi
echo "Path rule ok."
