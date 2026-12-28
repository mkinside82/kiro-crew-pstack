# R3 handoff: GitHub Actions workflows

Implements ADR-0013 (with review M4, M5, m3, m10). Files live under `.github/`. Nothing here was run on GitHub; see "Not verified".

## Files

| Path | Purpose |
|---|---|
| `.github/workflows/ci.yml` | PR and push checks |
| `.github/workflows/upstream-watch.yml` | Daily report: lock vs upstream (extended) |
| `.github/workflows/sync.yml` | Read-only `sync` job, then write-only `open-pr` job |
| `.github/workflows/release.yml` | Skeleton: manual, approval-gated, dry-run by default |
| `.github/dependabot.yml` | Weekly `github-actions` bumps, 7-day cooldown |
| `.github/scripts/run-tool.sh` | Runs `node tools/<name>.mjs`; warns and skips if the file does not exist yet (`REQUIRE_TOOLS=1` makes it fail) |
| `.github/scripts/verify-artifact.sh` | Artifact policy check (allowlist, regular files only, caps) |
| `.github/scripts/apply-artifact.sh` | Applies a verified artifact; refuses to write through an existing symlink |
| `.github/scripts/check-generated-path-rule.sh` | ADR-0008 item 5 path rule |
| `.github/scripts/lint-workflows.sh` | Policy lint: SHA pins, forbidden triggers, top-level read permission, `persist-credentials: false`, no auto-merge, job timeouts |

## Permissions, triggers, and what each job does

Every workflow has top-level `permissions: contents: read`. Every job has `timeout-minutes`. Every `actions/checkout` has `persist-credentials: false` (no exception, see deviation below). No secret other than the automatic `GITHUB_TOKEN`.

| Workflow / job | Trigger | Permissions | Writes? |
|---|---|---|---|
| `ci` / `checks` | `pull_request`, `push` to `main` | `contents: read` | no |
| `upstream-watch` / `inspect` | daily 02:17 UTC, dispatch | `contents: read` | no (step summary only) |
| `sync` / `sync` | dispatch (input `target_sha`, optional), Monday 03:41 UTC; only on `main` | `contents: read` | no (uploads artifact `sync-artifact`, 7 days) |
| `sync` / `open-pr` | after `sync`, only if `changed == true`, only on `main` | `contents: write`, `pull-requests: write` | branch `sync/pstack-<sha12>` and one PR |
| `release` / `verify` | dispatch (`tag`, `dry_run` default true) | `contents: read` | no (build artifact) |
| `release` / `publish` | after `verify`, only if `dry_run == false`, environment `release` | `contents: write` | tag and GitHub release |

Pinned third-party actions (SHAs read from the official repos with `git ls-remote` and `gh api` on 2026-12-28; tag and SHA agree):

| Action | Version | SHA |
|---|---|---|
| `actions/checkout` | v7.0.1 | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| `actions/upload-artifact` | v7.0.2 | `cf430e030ddbb5b0abf93d22962f4752f3646cd9` |
| `actions/download-artifact` | v8.0.2 | `9000827ccba6bdab643e8b6fd33ac0654aef8333` |

No `setup-node`: the runner's preinstalled Node is used and `ci.yml` fails if it is below 20. Everything else is `gh`, `jq`, `git`, and bash on `ubuntu-latest`.

Deviation from ADR-0013 rule 3 (stricter): `open-pr` also checks out with `persist-credentials: false`. The token is passed only to the one publish step, as an `http.extraheader` for a single `git push`, and the PR is made with `gh pr create --body-file`. Titles and branch names are built only from a 40-hex SHA that is re-validated in that job.

Deviation from ADR-0013 table: `release.yml` is manual (`workflow_dispatch`), not a tag-push trigger, per the work order. It creates the tag through `gh release create --target`.

## sync.yml flow

1. `sync` job: resolve target (input, else head of `cursor/plugins` default branch; must be 40-hex), run the engine, run `npm test`, `npm run validate`, `generate --check`, then copy changed files (`git ls-files --modified --others --deleted`) into `artifact/files/`, write `artifact/deleted.txt` and `artifact/pr-body.md`, run `verify-artifact.sh`, upload. If nothing changed, `changed=false` and no PR.
2. `open-pr` job: download, `verify-artifact.sh` again, `apply-artifact.sh`, `npm test`, `npm run validate`, `generate --check` (offline, no upstream access), a final check that `git` sees changes only under the allowlist, commit as `github-actions[bot]`, push a new branch (no force), `gh pr create --body-file`. No merge, no approval, no auto-merge flag anywhere (`lint-workflows.sh` fails on it).

Artifact policy (`verify-artifact.sh`): top level only `files/`, `deleted.txt`, `pr-body.md`; every path must match `^(generated/[A-Za-z0-9._/-]+|upstream/lock\.json|NOTICE\.md|LICENSE-upstream-pstack)$`, no `.`/`..`/empty segments, nothing under `.github/` or `tools/`, only regular files (any symlink or special file rejects), at most 2000 entries, 2 MiB per file, 60000 bytes for the body, at least one entry.

## Contract for the sync engine and generator (written before they exist)

CI calls these; the other worker's tools must match, or this table and the workflow change together.

| Call | Where | Expectation |
|---|---|---|
| `node tools/sync.mjs <40-hex target>` | `sync.yml` | Reads `GH_TOKEN`. Writes `generated/`, `upstream/lock.json` (and `NOTICE.md`, `LICENSE-upstream-pstack` if it changes them) into the working tree only on success. May write `SYNC_REPORT.md` at the repo root (untracked; used as the PR body, ADR-0005 step 7, ADR-0013 rule 9). Exit codes per ADR-0005 (0, 1, 2, 3, 4). Writes nothing outside the allowlist. |
| `node tools/sync.mjs --dry-run` (no SHA) | `ci.yml` | Operates at the current pin, needs network read, exits 0 when lock and `generated/` agree (ADR-0005). The task text called this `--check`; ADR-0005 defines `--dry-run`, so CI uses that. |
| `node tools/generate.mjs --check` | `ci.yml`, `sync.yml`, `release.yml` | Offline, exit non-zero on any difference (ADR-0008 item 4). |
| `npm test`, `npm run validate` | all | Exist today (`package.json`). |
| `npm run lint` | `ci.yml` | Optional: `npm run --if-present lint`. No lint script exists today; `lint-workflows.sh` always runs. |

Until `tools/sync.mjs` and `tools/generate.mjs` exist, `ci.yml` prints a warning and skips those steps (`REQUIRE_TOOLS: "0"`). The `sync`, `open-pr` and `release` workflows set `REQUIRE_TOOLS: "1"` and fail instead. **When both tools are on main: set `REQUIRE_TOOLS: "1"` in `ci.yml`**, and optionally delete `run-tool.sh` and call `node` directly.

`ci.yml` path rule (ADR-0008 item 5): a diff that touches `generated/` must also touch `upstream/lock.json`, `NOTICE.md`, `rules/`, `adapter/`, or `tools/`. Base is the PR base SHA, or `github.event.before` for pushes.

## Repository settings the owner must do (not done, not verifiable from here)

Minimum privilege, following M5. Settings > Actions > General unless noted.

1. Enable Actions for the repository. Allow actions and reusable workflows: "Allow actions created by GitHub" is enough (only `actions/*` is used).
2. Workflow permissions: keep "Read repository contents and packages permissions" (the default read-only token). The workflows request write per job.
3. For `sync.yml` only: tick "Allow GitHub Actions to create and approve pull requests". This is a repo-wide switch; it also lets workflows approve PRs. No workflow here approves anything (lint enforces no `--approve` or auto-merge), but the owner should know the switch is broader than needed.
4. Settings > Rules > Rulesets: one ruleset targeting branch pattern `sync/*` only: require a pull request, require status check `checks` (from `ci.yml`), require 1 approval. Do not add a rule on `main` (the maintainer commits there directly). Add the maintainer to the bypass list if direct pushes to `sync/*` are ever needed. Sync PRs are authored by `github-actions`, so the maintainer can approve them (GitHub blocks self-approval only for the author).
5. Settings > Environments: create `release` with the maintainer as required reviewer. Needed only before the first real release; until then `publish` cannot run (`dry_run` defaults to true).
6. Settings > Security: enable Dependabot version updates (the config file is committed) and, if desired, Dependabot alerts.
7. Merge setting: leave "Allow auto-merge" off.
8. Push access: the Crew sandbox cannot push (HTTP 403). The maintainer pushes `.github/` from a local terminal. `GITHUB_TOKEN` pushes of workflow files are not needed because workflows are never edited by Actions.

## Not verified

- No workflow has run on GitHub. YAML parses (Ruby `YAML.load_file`) and `lint-workflows.sh` passes locally; `actionlint` and `shellcheck` were not available, so GitHub expression and shell lint is unchecked.
- `verify-artifact.sh`, `apply-artifact.sh` use GNU `find -printf`, `stat -c`, `cp --no-dereference`. They target `ubuntu-latest` and were not executed (no Linux, Docker unavailable here). First thing to do on a real run: dispatch `sync` with a fixture and check that a symlink and a `.github/` path are rejected.
- Whether PRs created with `GITHUB_TOKEN` trigger `ci.yml` (assumed no, as in ADR-0013). The sync job validates before the PR; the maintainer re-runs CI on the branch (for example by dispatching, which `ci.yml` does not support yet: add `workflow_dispatch` only if the owner wants it, or push an empty human commit to the branch).
- That the `sync/*` ruleset, "create pull requests" setting, and `release` environment behave as described.
- `upload-artifact` zips by default; symlinks may be altered in the zip. This is why `sync` verifies before upload and `open-pr` verifies after download.
- Engine facts (flag names, `SYNC_REPORT.md`, which files the engine writes) are the contract above, not code. Runner Node version is assumed to be >= 20 (checked at run time).
- `commits?path=pstack&per_page=100` in the watch: if the lock commit is more than 100 behind or history was rewritten, the report says so instead of a count. The compare API caps the file list at 300 files.
- `release.yml` was not exercised at all, including `gh release create --target` creating the tag.
