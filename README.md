# Kiro Crew Pstack

[日本語版 / Japanese](README.ja.md)

> **Unofficial, independent port.** This project is not affiliated with, endorsed by, or sponsored by Cursor, Kiro, or the author of the upstream project. It is a separate work that adapts [pstack](https://github.com/cursor/plugins/tree/main/pstack) (MIT, by Lauren Tan) for [Kiro Crew](https://kiro.dev/docs/crew). A reference implementation for another runtime, [chhoumann/orca-pstack](https://github.com/chhoumann/orca-pstack) (MIT), informed the design; no code from it is copied here. See [NOTICE.md](NOTICE.md) for attribution.

## Status: MVP, pre-release

Version `0.1.0-dev`. The sync engine, the generated skills and agents, and the installer work on a scratch machine (`npm test`: 192 pass on Node v26). A minimal live check in a real Kiro Crew install passed for delegation to `poteto-agent` and for two parallel `spawn_run` calls ([result](docs/reviews/live-verification.md)). See [Known limitations](#known-limitations).

## What you get

- 57 skills under `generated/skills/`: Poteto Mode (`poteto-mode`, 22 playbooks, worker contract), the principle skills and the other upstream skills listed in the [compatibility matrix](docs/compatibility-matrix.md).
- 2 agents under `generated/agents/`: `poteto-agent` and `comment-sicko`. Neither pins a model.
- Port-authored runtime text appended to `poteto-mode`: the Kiro Crew Conductor is the root orchestrator. Poteto Mode picks one playbook per task in one session and delegates with `spawn_run` (at most 3 helpers at once, depth 1, `max_turns` on every call). It runs no second orchestration layer. All helpers use the default model; another model only when you name one.

## Quick start

Requires Node.js 20 or newer (only Node v26 has been run) and a Kiro Crew home directory.

```sh
git clone https://github.com/mkinside82/kiro-crew-pstack.git
cd kiro-crew-pstack
node tools/install.mjs install --dry-run   # show what would change; writes nothing
node tools/install.mjs install             # install the skills (under skills/pstack/) and agents
node tools/install.mjs status              # check the install
node tools/install.mjs doctor              # health check, including name collisions
```

Use it by loading it explicitly in a Kiro Crew chat, for example: `$poteto-mode fix this bug` (naming it in plain words alone did not load it in one test). Poteto Mode starts only when named (there is no `disable-model-invocation` equivalent; generated descriptions carry an opt-in prefix, untested). The Conductor stays the root; Poteto Mode delegates to `poteto-agent` with `spawn_run`.

Try the whole lifecycle in a temporary folder first: see [installation](docs/installation.md).

Already installed an earlier version? Run `git pull`, then `node tools/install.mjs update` and `node tools/install.mjs doctor`. `update` replaces only files the installer recorded, including the old `pstack-*` names, and stops without writing if a name collides with one of your own skills or agents.

## Updates and upstream tracking

- `upstream/lock.json` pins one upstream commit of `cursor/plugins` (full SHA plus per-file blob hashes).
- `.github/workflows/upstream-watch.yml` runs daily and reports when upstream is ahead of the lock. `.github/workflows/sync.yml` runs weekly (and on demand), regenerates `generated/` with fixed rules (no LLM), validates it, and opens a pull request for human review. It never merges automatically. An unexpected upstream change stops the run instead of writing files.
- To update an install after merging a sync PR: `git pull`, then `node tools/install.mjs update`. `pin` and `rollback` are available.
- On GitHub, CI, the upstream watch and Sync have run successfully. Repository settings: [docs/repo-settings.md](docs/repo-settings.md).

## Known limitations

Not verified:

- Real Kiro Crew: `$poteto-mode` loads the skill only in a message typed in the dashboard. `spawn_run` children and skill text do not expand `$`, and `skill_search` is missing in some agents. Every skill now says how to load a skill (read `<pstack root>/<name>/SKILL.md` by file read, then `load_resource`, then `skill_search`), and delegation briefs must carry absolute paths, not `$<name>`. Naming it in plain words without `$` did not load it, and unnamed requests did not load it (3 of 3). PR polling with `cron_add` / `monitor_*` is untested. See [live check 2](docs/reviews/live-verification-2.md) and [live check 3](docs/reviews/live-verification-3.md).
- GitHub Actions: sync PR creation (`open-pr`), which runs only when upstream changes.
- Node 20 (only Node v26 was used).
- The opt-in description prefix (Crew has no `disable-model-invocation` equivalent), and the `.kiro/skills` project layout.

Not supported: `show-me-your-work` and `setup-pstack` are not ported (playbooks point to a plain log file instead); per-role models, Cursor cloud agents, Automations and Cursor built-in skills are removed because Kiro Crew has no equivalent; Windows. Per-item reasons are in [compatibility matrix](docs/compatibility-matrix.md) and `rules/exclude.json`.

Parity with upstream: [docs/reviews/parity-gaps.md](docs/reviews/parity-gaps.md) lists every upstream part that is not yet reproduced or behaves differently, with the Kiro Crew feature that can reproduce it and a verdict. Parts marked `partial` there are limited by Kiro Crew itself (for example, no per-skill switch that hides a skill from the model, no Gemini in the model list, no Cursor cloud agents).

Details: [docs/known-limitations.md](docs/known-limitations.md).

## Documentation

- [Installation](docs/installation.md)
- [Architecture](docs/architecture.md) and the [ADRs](docs/adr/README.md)
- [Upstream sync](docs/upstream-sync.md)
- [Evaluation and testing](docs/evaluation.md)
- [Troubleshooting](docs/troubleshooting.md)
- [Known limitations](docs/known-limitations.md)
- [Repository settings](docs/repo-settings.md)
- [Compatibility matrix](docs/compatibility-matrix.md)
- [Contributing](CONTRIBUTING.md), [Changelog](CHANGELOG.md), [Security](SECURITY.md)
- Japanese: [README.ja.md](README.ja.md), [docs/ja/](docs/ja/)

## License and attribution

This repository is MIT licensed ([LICENSE](LICENSE)). The generated skills are derived from pstack, MIT, copyright 2026 Lauren Tan; the verbatim upstream license ships in `generated/licenses/LICENSE-upstream-pstack`. See [NOTICE.md](NOTICE.md).
