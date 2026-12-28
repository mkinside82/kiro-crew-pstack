#!/usr/bin/env bash
# Run `node tools/<name>.mjs [args...]`. If the tool file does not exist yet,
# warn and succeed, unless REQUIRE_TOOLS=1 (then fail).
# shortcut: temporary guard for the period when sync/generate are still being
# built; remove it and call node directly once both files are on main.
set -euo pipefail
name="${1:?tool name}"; shift
file="tools/${name}.mjs"
if [[ ! -f "$file" ]]; then
  if [[ "${REQUIRE_TOOLS:-0}" == "1" ]]; then
    echo "::error::$file is missing"; exit 1
  fi
  echo "::warning::$file does not exist yet; step skipped (contract: docs/handoff/r3-ci.md)"
  exit 0
fi
exec node "$file" "$@"
