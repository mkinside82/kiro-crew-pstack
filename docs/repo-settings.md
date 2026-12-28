# Repository settings (owner actions)

> Unofficial, independent port. Not affiliated with Cursor, Kiro, or the upstream author.

These GitHub settings can only be changed by the repository owner. The source is `docs/handoff/r3-ci.md` and [ADR-0013](adr/0013-ci-cd-least-privilege.md). Principle: every workflow requests `contents: read` at the top level, and write permission is requested only by the job that needs it.

Status as of 2026-12-28, as reported by the owner. The run results below were read with `gh run list -R mkinside82/kiro-crew-pstack`.

## Applied

| Setting | Where | Note |
|---|---|---|
| Allow only actions created by GitHub, and require actions to be pinned to a full commit SHA. | Settings > Actions > General | Only `actions/checkout`, `actions/upload-artifact` and `actions/download-artifact` are used, all pinned by SHA. |
| Default workflow permissions: read repository contents. | Settings > Actions > General | Jobs ask for write per job in the YAML. |
| "Allow GitHub Actions to create and approve pull requests": on. | Settings > Actions > General | Needed only by `sync.yml` to open the sync PR. The switch also lets workflows approve PRs; no workflow here does (the lint script fails on `--approve` or auto-merge). |
| Environment `release`, required reviewer = owner. | Settings > Environments | `publish` still defaults to `dry_run: true`. |
| "Allow auto-merge": off. | Settings > General | Sync PRs must never merge themselves. |

## Not applied

| Setting | Reason |
|---|---|
| Ruleset on `sync/*` (require PR, status check `checks`, 1 approval). | Sync PRs are created with `GITHUB_TOKEN`, and GitHub does not start workflows for events caused by that token. A required status check would never report, so it cannot be combined with the sync flow. Run CI by hand on `sync/*` instead. |
| Dependabot version updates and alerts (Settings > Security). | Not switched on by the owner. Note: `.github/dependabot.yml` exists and the run list shows one `Dependabot Updates` run (2026-12-28 03:13 UTC, success). |

Do not add a rule on `main`; the maintainer commits there directly.

## Workflow runs on GitHub

| Workflow | Trigger | Result | Run |
|---|---|---|---|
| CI (`ci.yml`) | push of `307e259` | success | 52215259597 |
| CI (`ci.yml`) | `workflow_dispatch` | success | 52246288433 |
| Upstream Pstack watch (`upstream-watch.yml`) | `workflow_dispatch` | success | 52246818560 |
| Sync (`sync.yml`) | `workflow_dispatch` on `307e259` | **failure** | 52246823018 |

The Sync failure is in the "Collect changes into artifact" step: `artifact rejected: path not allowed: artifact/deleted.txt`. The artifact directory was inside the checkout, so `git ls-files --others` listed the artifact's own files as changes. The `open-pr` job was skipped, so no PR was opened and nothing was written to the repository. A fix that moves the artifact to `$RUNNER_TEMP` is in progress but not yet committed or re-run.

## Secrets

None. Only the automatic `GITHUB_TOKEN` is used. Do not add personal access tokens or model credentials for upstream monitoring ([SECURITY.md](../SECURITY.md)).

## After applying

Remaining checks:

1. Done: `ci` passes on push and on `workflow_dispatch` (see above).
2. Unverified: Before enabling `sync.yml`, dispatch it with a fixture that contains a symlink and a `.github/` path, and confirm the artifact check rejects both.
3. PRs created with `GITHUB_TOKEN` do not trigger `ci.yml` (GitHub rule). For a `sync/*` PR, run CI by hand: Actions > CI > Run workflow on the `sync/*` branch. The `sync` job already ran the same checks before the PR was opened.
