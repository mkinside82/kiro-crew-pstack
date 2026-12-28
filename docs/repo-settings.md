# Repository settings (owner actions)

> Unofficial, independent port. Not affiliated with Cursor, Kiro, or the upstream author.

These GitHub settings can only be changed by the repository owner. **None has been applied or verified**, and no workflow has run on GitHub. The source is `docs/handoff/r3-ci.md` and [ADR-0013](adr/0013-ci-cd-least-privilege.md). Principle: every workflow requests `contents: read` at the top level, and write permission is requested only by the job that needs it.

Settings > Actions > General unless noted.

| # | Setting | Why it is needed | Least-privilege note |
|---|---|---|---|
| 1 | Enable Actions for the repository. Allow actions and reusable workflows: "Allow actions created by GitHub". | Workflows cannot run otherwise. | Only `actions/checkout`, `actions/upload-artifact` and `actions/download-artifact` are used, all pinned by commit SHA. |
| 2 | Workflow permissions: keep "Read repository contents and packages permissions". | Default token stays read-only. | Jobs ask for write per job in the YAML. |
| 3 | Tick "Allow GitHub Actions to create and approve pull requests". | Only `sync.yml` needs it, to open the sync PR. | This is a repo-wide switch and also lets workflows approve PRs. No workflow here approves anything (the lint script fails on `--approve` or auto-merge), but the switch is broader than needed. Skip it if you prefer to open sync PRs by hand from the uploaded artifact. |
| 4 | Settings > Rules > Rulesets: one ruleset on branch pattern `sync/*` only. Require a pull request, require the status check `checks`, require 1 approval. | Keeps bot-authored branches reviewed. | Do not add a rule on `main` (the maintainer commits there directly). Add the maintainer to the bypass list only if direct pushes to `sync/*` are ever needed. Sync PRs are authored by `github-actions`, so the maintainer can approve them. |
| 5 | Settings > Environments: create `release` with the maintainer as required reviewer. | Needed only before the first real release. | Until then `publish` cannot run (`dry_run` defaults to true). |
| 6 | Settings > Security: enable Dependabot version updates; optionally Dependabot alerts. | `.github/dependabot.yml` bumps pinned actions weekly with a 7-day cooldown. | Updates arrive as PRs; review them. |
| 7 | Leave "Allow auto-merge" off. | Sync PRs must never merge themselves. | |
| 8 | Push `.github/` from a local terminal. | The Crew sandbox used for development cannot push (HTTP 403). | Workflows are never edited by Actions, so no workflow-write token is needed. |

## Secrets

None. Only the automatic `GITHUB_TOKEN` is used. Do not add personal access tokens or model credentials for upstream monitoring ([SECURITY.md](../SECURITY.md)).

## After applying

Run these first checks on GitHub and record the results; they are **unverified**:

1. Push a branch or open a PR and confirm `ci` passes (`ci.yml` has no manual trigger). Note that `ci.yml` skips steps that call `tools/sync.mjs` and `tools/generate.mjs` because those files do not exist (see [known limitations](known-limitations.md)).
2. Before enabling `sync.yml`, align the workflow calls with the real tool paths, then dispatch it with a fixture that contains a symlink and a `.github/` path, and confirm the artifact check rejects both.
3. Confirm whether PRs created with `GITHUB_TOKEN` trigger `ci.yml`. The design assumes they do not; if so, re-run CI on the branch another way.
