# Known limitations

> Unofficial, independent port. Not affiliated with Cursor, Kiro, or the upstream author. Japanese: [docs/ja/known-limitations.md](ja/known-limitations.md).

Each item is one of: **Not implemented** (planned, no code), **Not verified** (code or config exists, never run in the real environment), or **Constraint** (a fact about the platform).

## Not implemented

- **Poteto Mode itself.** The `poteto-mode` skill (25 upstream files), its playbooks and the worker contract are not generated. The same holds for `poteto-help`, `figure-it-out`, `automate-me`, `swarm`, `arena`, `interrogate`, `how`, `recall`, `ketchup`, `no-comments`, the four verification skills, `reflect`, `no-prose`, `show-me-your-work` and `setup-pstack`. Today only the 38 class C1 skills are generated.
- **Port agents.** Upstream `agents/` and `pstack-*.json` are not generated; there is no agent template.
- **Compose and override handling.** Any entry in `rules/compose.json` or `rules/overrides.json` stops the sync run.
- **Runtime text** (`adapter/append/runtime.md`, worker contract split, `pstack-user-rules`, `pstack-doctor` notes).
- **Root `NOTICE.md` and `LICENSE-upstream-pstack` generation** by the sync engine. Only `generated/licenses/` is produced by it.
- **`tools/generate.mjs`.** CI refers to it; it does not exist.
- **Windows support.**
- **Behavior evaluations** of skills.
- **Release process.** `release.yml` is a skeleton; no release exists.

## Not verified

- **Install into a real Kiro Crew** (`~/.kiro`). Only temporary directories and a fake `kirocrew` were used.
- **Selecting an installed `pstack-*` agent in a live chat.**
- **Node 20.** Only Node v26 was used.
- **GitHub Actions.** Nothing has run on GitHub. The workflows call `tools/sync.mjs` and `tools/generate.mjs`, which do not exist (the engine is `tools/sync/index.mjs`, and its update mode is `--update <sha>`). `ci.yml` skips those steps (`REQUIRE_TOOLS: "0"`); `sync.yml` and `release.yml` would fail. Also unverified: GNU-specific flags in the artifact scripts, whether PRs created with `GITHUB_TOKEN` trigger CI, and the ruleset and environment settings in [repo-settings.md](repo-settings.md).
- **Opt-in description prefix.** Crew has no `disable-model-invocation` equivalent. The prefix on generated descriptions may not stop Crew from selecting skills on its own.
- **Crew behavior while files change during an update**, and the list of locations where Crew may move installed files.
- **`kirocrew agent validate` on the real binary** inside `doctor`. Only the fake binary was tested; the wording of the real "command missing" message is unknown.
- **Whether `lock_sha256` in `release.json`** is checked at install time (it is not).

## Constraints and defects of the current output

- **Dangling references.** Some generated skills (`teach`, `blast-radius`, `architect`, `why`) refer to `pstack-how` and `pstack-arena`, which are not generated. Installing the C1 set alone leaves those names unresolved.
- **Denylist gaps.** The tokens `Task` and `readonly` are not on the denylist because a substring match would hit normal text.
- **`typescript-best-practices`** drops the upstream `paths:` auto-activation key because Crew has no verified equivalent.
- **Crew version.** Only Crew 0.17.0 was examined. `min_crew_version` is set to that.
- **Push access.** The Crew sandbox used for development cannot push to GitHub; the maintainer pushes from a local terminal.
- **Crew platform facts** relevant to the port ([spike](research/kiro-crew-spike.md), Crew 0.17.0): unknown frontmatter keys are ignored; descriptions in the skill index are cut at 300 characters; `session_create` is not exposed to agents, so only `spawn_run` is used; Crew does not archive skills outside `skills/auto/`.
