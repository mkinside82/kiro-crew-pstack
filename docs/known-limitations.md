# Known limitations

> Unofficial, independent port. Not affiliated with Cursor, Kiro, or the upstream author. Japanese: [docs/ja/known-limitations.md](ja/known-limitations.md).

Each item is **Not verified** (code or config exists, never run in the real environment), **Not supported** (left out on purpose), or a **Constraint** (a fact about the platform or the output).

## Not verified

- **Delegation in a real Kiro Crew chat.** `spawn_run` with `pstack-poteto-agent`, the helper cap of 3, `isolate: "worktree"`, and the Conductor kickoff naming `pstack-worker-contract`. A `spawn_run` call before install was refused because the agent did not exist yet; nothing more was learned.
- **PR polling** with `gh` plus `cron_add` / `monitor_start`.
- **Install into a real Kiro Crew** (`~/.kiro`). Only temporary directories and a fake `kirocrew` were used; `kirocrew agent validate` passes on both agents.
- **GitHub Actions.** `ci.yml` (push and manual) and `upstream-watch.yml` (manual) succeeded on GitHub. The first manual `sync.yml` run failed in artifact collection before opening a PR; a fix is pending. Unverified: a successful sync run, GNU-specific flags in the artifact scripts, whether PRs created with `GITHUB_TOKEN` trigger CI (assumed not; run CI by hand on `sync/*`), and the ruleset and environment settings in [repo-settings.md](repo-settings.md).
- **Node 20.** Only Node v26 was used.
- **Opt-in description prefix.** Crew has no `disable-model-invocation` equivalent. The prefix may not stop Crew from selecting skills on its own.
- **Project layout.** `.kiro/skills/` (verification skills) and `.kiro/steering/` (`no-prose`) are guesses of the Kiro layout.
- **Crew behavior while files change during an update.**

## Not supported

- **`show-me-your-work` and `setup-pstack`** are not ported. Playbooks and skills that used `show-me-your-work` now say to keep a plain log file.
- **Per-role models.** All helpers use the default model; a second model family only when the user names one.
- **Cursor cloud agents, Automations, built-in Cursor skills** (deslop, control-ui, control-cli, create-skill), `/loop`, Custom Modes. Removed or rewritten with a "not available" note.
- **Upstream scripts** (`watch-pr`, `worktree-audit.sh`, `bootstrap.ts`). Playbooks use `gh` and `git` instead.
- **Windows.**
- **Signed releases.** `release.json` is trusted through the lock in the same tree; there is no signature.

## Constraints

- **Crew version.** Only Crew 0.17.0 was examined. `min_crew_version` is set to that.
- **Push access.** The Crew sandbox used for development cannot push to GitHub; the maintainer pushes from a local terminal.
- **`typescript-best-practices`** drops the upstream `paths:` auto-activation key because Crew has no verified equivalent.
- **Denylist gaps.** The tokens `Task` and `readonly` are not on the denylist because a substring match would hit normal text. A human read of every playbook for leftover Cursor wording was not done.
- **Crew platform facts** ([spike](research/kiro-crew-spike.md), Crew 0.17.0): unknown frontmatter keys are ignored; descriptions in the skill index are cut at 300 characters; `session_create` is not exposed to agents, so only `spawn_run` is used; Crew does not archive skills outside `skills/auto/`.
