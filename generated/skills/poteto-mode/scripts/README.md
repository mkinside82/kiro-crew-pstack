<!-- generated-by: kiro-crew-pstack 0.1.0-dev from port-only, do not edit -->

# poteto-mode scripts (Kiro Crew port)

These files ship by allowlist (`rules/scripts-allow.json`, ADR-0015). The installer copies them and runs nothing. Installed files are read-only and not executable, so call each one through its interpreter. `<scripts dir>` is the folder holding this README.

## watch-pr (needs Bun 1.1.5 or later)

1. Check Bun: `command -v bun && bun --version`. If it is missing, stop and tell the user; do not install it for them.
2. Install the dependency once, on purpose: `cd <scripts dir> && bun install --frozen-lockfile`. This reads the npm registry and writes `node_modules` next to the scripts. If you skip it, the first `watch-pr` launch runs the same command by itself.
3. Run: `bun <scripts dir>/watch-pr/watch-pr --help`. It calls only `gh` and `git`; `gh` must be signed in.

## worktree-audit.sh (needs bash, git, jq; `gh` optional)

`bash <scripts dir>/worktree-audit.sh [-b <base ref>] [repo path]` prints a read-only table of worktrees with a suggested bucket and never deletes anything. The CREW column marks `<repo>-wt-<run id>` folders that `spawn_run` with `isolate: "worktree"` created. LAST_CHAT is the last write to that worktree's HEAD reflog, not a chat lookup. It fetches the base branch and calls `gh pr list` on a best-effort basis.
