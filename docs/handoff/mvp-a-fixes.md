# MVP-A fixes (review R3: B1, M1-M3, m5, m6)

`npm test`: 186 pass, 0 fail (182 before, +4 in `tests/installer/mvp-a.test.mjs`). `lint-workflows.sh` ok.

## Fixed

| Finding | Change |
|---|---|
| B1 | `ci.yml`, `sync.yml`, `release.yml` call `node tools/generate.mjs --check` and `node tools/sync.mjs <sha>` / `--dry-run` directly. `REQUIRE_TOOLS` and `.github/scripts/run-tool.sh` deleted. `lint-workflows.sh` rule 7: every `node tools/*.mjs` named in a workflow must exist. Local check: `generate --check` ok; `sync.mjs --dry-run` against GitHub ok; `sync.mjs <locked sha>` on a clean copy: no changes, rc 0. |
| M1 | `checkAgent` (`tools/installer/context.mjs`): key allowlist (`name, description, prompt, tools, allowedTools, resources`), so `hooks`, `mcpServers`, `toolsSettings` are refused. `tools`: known names only (no `*`, no `@mcp`). `allowedTools`: read-only names only and a subset of `tools`. `install`/`update` also run `kirocrew agent validate` on release agents (skipped when the command is absent; a failure stops with exit 3). `doctor` shares the helper. |
| M2 | `release.json` must match the lock beside it: `lock_sha256` equals the SHA-256 of `upstream/lock.json` and `upstream.commit` equals the lock's commit. Default source uses the checkout's lock; `--source <dir>` uses `<dir>/../upstream/lock.json`. No lock there: exit 3 `unverified-source`, unless `--allow-unverified-source`. |
| M3 | `--project` dir, `.kiro`, `.kiro/skills`, `.kiro/agents`, and the state dir with `backups/`, `staging/`, `user-overrides/` are refused when they are symlinks (exit 2, before any write). |
| m5 | `release.yml` triggers on tag push `v*` (ADR-0013) plus manual dispatch; tag is `inputs.tag` or the pushed ref. Push publishes only through the `release` environment. The root `NOTICE.md` and `LICENSE-upstream-pstack` allowlist entries are no longer dead: the engine writes them since R4. |
| m6 | `ci.yml` has `workflow_dispatch`. `docs/repo-settings.md` says to run CI by hand on `sync/*` PRs. `docs/known-limitations.md` GitHub Actions line updated (stale). |

Test helper: `sandbox().run(..., {source})` now adds `--allow-unverified-source` unless `verify: true`, because fixtures have no lock beside them.

## Not fixed

- M2 trust root is a binding to the lock shipped in the same tree, not a signature. Someone who edits `generated/`, `release.json` and `upstream/lock.json` together still installs. A real fix needs `SHA256SUMS` or signature verification (the archive checksum is not consumed). Out of MVP.
- `.github/workflows` have never run on GitHub (unverified, see `docs/repo-settings.md`). `sync.yml` depends on `gh` and network; only the CLI side was run locally.
- m1-m4, m7-m9: out of scope by instruction.
