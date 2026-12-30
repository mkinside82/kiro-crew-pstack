# Kiro Crew Pstack

[日本語版 / Japanese](README.ja.md)

> **Unofficial, independent port.** This project is not affiliated with, endorsed by, or sponsored by Cursor, Kiro, or the author of the upstream project. It is a separate work that adapts [pstack](https://github.com/cursor/plugins/tree/main/pstack) (MIT, by Lauren Tan) for [Kiro Crew](https://kiro.dev/docs/crew). A reference implementation for another runtime, [chhoumann/orca-pstack](https://github.com/chhoumann/orca-pstack) (MIT), informed the design; no code from it is copied here. See [NOTICE.md](NOTICE.md) for attribution.

## Status: pre-release

Version `0.1.0-dev`. The sync engine, generator and installer pass `npm test` (235 tests, Node v26). A minimal live check in a real Kiro Crew install passed for delegation to `poteto-agent` and for two parallel `spawn_run` calls ([result](docs/reviews/live-verification.md)). Most features added for full parity have not run in a live Crew session; see [Known limitations](#known-limitations).

## What you get

- 61 skills under `generated/skills/`: Poteto Mode (`poteto-mode`, 22 playbooks, worker contract), the principle skills, the other upstream skills ([compatibility matrix](docs/compatibility-matrix.md)), and the ported `setup-pstack`, `show-me-your-work`, `statechart` and `ketchup-video`.
- Agents: `poteto-agent` and `comment-sicko` (generated, no model pinned) and `poteto` (written by the installer; a chat agent that follows Poteto Mode for the whole chat).
- 55 slash prompts in `~/.kiro/prompts/`, one per upstream skill, with upstream names (`/poteto-mode`, `/why`, ...).
- Scripts from upstream, shipped from a hash-pinned allowlist (`rules/scripts-allow.json`).
- Runtime text for Kiro Crew: the Conductor is the root orchestrator. Poteto Mode picks one playbook per task and delegates with `spawn_run` (at most 3 helpers at once, depth 1, `max_turns` on every call). Loops map to `monitor_start` and `cron_add`, resume to `spawn_continue`, isolation to `isolate: "worktree"`.

## Quick start

Requires Node.js 20 or newer (only Node v26 has been run) and a Kiro Crew home directory.

```sh
git clone https://github.com/mkinside82/kiro-crew-pstack.git
cd kiro-crew-pstack
node tools/install.mjs install --dry-run   # show what would change; writes nothing
node tools/install.mjs install             # skills (under skills/pstack/), agents, slash prompts
node tools/install.mjs status
node tools/install.mjs doctor              # health check: name collisions, index size, runtimes
```

Try the whole lifecycle in a temporary folder first: see [installation](docs/installation.md).

## Usage

- **Slash command.** Type `/poteto-mode fix this bug`, or `/why`, `/arena` and so on. Each prompt tells the agent to read the skill file and treats your text as the request. The installer stops, writing nothing, if a name collides with a built-in command or one of your own prompts or agents. `$poteto-mode` also works in a message typed in the dashboard.
- **Agent.** Choose the `poteto` agent for a chat that follows Poteto Mode from the first message. `poteto-agent` is the helper that Poteto Mode delegates to.
- **Models.** Run `/setup-pstack`. It lists models from `kirocrew models --json`, asks your budget, and writes `~/.kiro/steering/pstack/models.md`. Poteto Mode, `arena`, `swarm` and `interrogate` then pass `model` and `reasoning_effort` on each `spawn_run`. Without the file, every helper uses the default model.
- **Scripts.** Only allowlisted upstream scripts (and port-authored ones pinned to an upstream blob) ship; sync stops if one changes. The installer runs nothing, and installed files are not executable: call them as `bash ...`, `sh ...` or `bun ...`. They include `watch-pr`, `worktree-audit.sh`, the `show-me-your-work` log script and the `statechart` runtime. `watch-pr` and `statechart` download dependencies on first run; `statechart` with TLA+ also downloads Java and `tla2tools.jar`. `doctor` lists which runtimes (bun, bash, git, jq, gh, node, mise, java, ffmpeg) are present and installs none.
- **Update.** `git pull`, then `node tools/install.mjs update --dry-run`, `update`, `doctor`. `update` replaces only files the installer recorded (including old `pstack-*` names) and stops without writing on a name collision. If another tool (for example Orca hooks) edited an installed agent, `update` keeps your file and `doctor` warns. To accept your file as is, run `node tools/install.mjs adopt <path>`; it records the current hash and never overwrites the file. `pin` and `rollback` are available.

## Updates and upstream tracking

- `upstream/lock.json` pins one upstream commit of `cursor/plugins` (full SHA plus per-file blob hashes).
- `.github/workflows/upstream-watch.yml` runs daily and reports when upstream is ahead of the lock. `.github/workflows/sync.yml` runs weekly (and on demand), regenerates `generated/` with fixed rules (no LLM), validates it, and opens a pull request for human review. It never merges automatically. An unexpected upstream change stops the run instead of writing files.
- On GitHub, CI, the upstream watch and Sync have run successfully. Repository settings: [docs/repo-settings.md](docs/repo-settings.md).

## Not fully reproduced

Full audit: [docs/reviews/parity-gaps.md](docs/reviews/parity-gaps.md). No upstream item was found to be impossible on Kiro Crew; these are only partly reproduced.

| Item | Why |
|---|---|
| `disable-model-invocation` (and `poteto-mode` listed as explicit-only) | Kiro Crew has no per-skill switch that keeps the model from choosing a skill and its trigger settings cannot hide a skill from the index, so skills carry an opt-in description prefix. |
| `paths:` auto-activation of `typescript-best-practices` | Kiro Crew `triggers` and `repo_scope` match phrases or project paths, not file globs, so the skill does not switch on when a `.ts` file opens. |
| Gemini in the reviewer panel | Kiro Crew's model list has no Gemini, so panels mix Claude, GPT, Grok and DeepSeek families. |
| Cursor model slugs such as the `-fast` variants | They do not exist in Kiro Crew, where effort is the separate `reasoning_effort` parameter. |
| Model pin on another backend | A pin works only on the default backend; on another backend only effort applies. |
| Cursor cloud agents | Kiro Crew has none; the nearest, `kirocrew cloud`, runs on your own AWS instance at your cost. |
| Cursor Automations (Benny bots) and `make-bot-ui` | Kiro Crew has cron and inbound webhooks, but these are Cursor products that would need a rewrite, so they are not shipped. |
| `statechart` | It needs Bun or a recent Node, and TLA+ needs mise plus a first-run download of Java and `tla2tools.jar`; the skill asks before running it. |
| `ketchup-video` | It needs `ffmpeg` and a slide source outside Crew and falls back to the text `ketchup` skill if they are missing. |

## Known limitations

Not verified in a live Kiro Crew session (documentation, source and command output only):

- Slash prompts: whether Crew expands `/why` and `/poteto-mode` (including inside a Conductor chat). The built-in command list is a static copy of Crew 0.17.1 and a newer Crew may reserve more names.
- Whether sessions load `~/.kiro/steering/pstack/models.md` and whether helpers follow it.
- Loops and PR watching (`monitor_start`, `cron_add`), `spawn_continue` and `isolate`.
- The allowlisted scripts: only `worktree-audit.sh` was run. `watch-pr`, `statechart`, the log script and `ffmpeg` slides were not. Script review was a static read by an agent; owner review is pending.
- Transcript lookups (`list_sessions`, `search_chat_history`, `get_chat_session`): return formats unverified.
- Model-invocation guard: the opt-in prefix is untested beyond three unnamed requests that did not load Poteto Mode.
- No LLM flow of any playbook has been run end to end.
- `$name` expands only in a message typed in the dashboard, not in `spawn_run` children, so briefs carry absolute skill paths. See [live check 2](docs/reviews/live-verification-2.md) and [live check 3](docs/reviews/live-verification-3.md).

Other limits:

- The pstack skill descriptions use about 65% of Crew's skill index (cap 24,750 characters). `doctor` warns above 60%; it counts only pstack rows.
- Slash prompts are user scope only (`~/.kiro/prompts`).
- Sync PR creation (`open-pr`) in GitHub Actions, Node 20 and the `.kiro/skills` project layout are untested. Windows is not supported.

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
