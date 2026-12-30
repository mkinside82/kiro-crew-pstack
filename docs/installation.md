# Installation

> Unofficial, independent port. Not affiliated with Cursor, Kiro, or the upstream author. Japanese: [docs/ja/installation.md](ja/installation.md).

**Status: pre-release.** The installer is tested against temporary directories and a fake `kirocrew` binary. A minimal live check in a real Crew install passed for delegation to `poteto-agent` and for two parallel `spawn_run` calls ([result](reviews/live-verification.md)). A real `~/.kiro` install run from inside a Crew chat stopped with `EPERM` on `~/.kiro/agents` (the chat sandbox protects agent definitions) and was rolled back automatically; run `install` from your own terminal instead ([real-env check](reviews/real-env-check.md)). Slash prompt expansion and the other unverified items are listed in [known limitations](known-limitations.md).

## Requirements

- Node.js 20 or newer. Only Node v26 has been used so far; Node 20 is **not verified**.
- A Kiro Crew home directory. The installer refuses to run if it does not exist. Crew 0.17.0 and 0.17.1 were examined; `adapter/adapter.json` sets `min_crew_version` to `0.17.0`.
- macOS or Linux. Windows is not supported.
- GitHub CLI (`gh`) only for `sync`, not for the installer.

There is no npm package or release download yet. Install from a clone of this repository. The installer needs no network.

## Commands

All commands run as `node tools/install.mjs <command> [options]`.

| Command | Effect |
|---|---|
| `install` | Installs the release in `--source` (default `generated/`). Refuses if already installed. |
| `update` | Moves to the release in `--source`. Refuses if not installed, or if pinned to a different release. |
| `status [--json]` | Release, pin, upstream commit, file counts, manifest path. |
| `doctor [--json]` | Health checks: Node version, manifest, per-file state, leftovers, Crew version, `kirocrew agent validate` on installed agents, share of the 24,750-char skill index the pstack rows use (warns above 60%), and which runtimes (bun, bash, git, jq, gh, node, mise, java, ffmpeg) are present (installs none). Exit 3 on problems. |
| `uninstall` | Deletes only files whose hash matches the manifest. Modified files stay. A backup is taken first. |
| `adopt <path>` | Accepts the current content of a managed file as the installed version (for a file another tool changed, such as hooks added to an agent). Updates the manifest and deletes `<path>.pstack-new`. The file itself is never changed. |
| `pin <version>` / `pin --unpin` | Stops `update` from moving to another release. |
| `rollback [--to <run-id>]` | Undoes the newest run, or every run down to `<run-id>`. |
| `prune [--keep N]` | Deletes old backups (default: keep 3). |

Options: `--dry-run` (writes nothing), `--source <dir>`, `--prefix <dir>`, `--crew-home <dir>`, `--state-dir <dir>`, `--project <dir>`, `--crew-bin <path>` (or env `KIROCREW_BIN`), `--json`.

Exit codes: `0` ok, `1` internal error or failed run (restored), `2` stopped before writing (unsafe path, foreign file, pinned, Crew too old, partial install, usage), `3` validation failure, `5` finished but local files were kept.

## Try it safely first

A dry run writes nothing, not even the state directory:

```sh
node tools/install.mjs install --dry-run
```

To rehearse a full lifecycle without touching your home directory, use `--prefix`, which puts HOME, the Crew home and the state directory under one temporary folder:

```sh
mkdir -p /tmp/kcp-try/.kiro/crew
node tools/install.mjs install --prefix /tmp/kcp-try
node tools/install.mjs status --prefix /tmp/kcp-try
node tools/install.mjs uninstall --prefix /tmp/kcp-try
```

## Where files go

- Skills: `<crew-home>/skills/pstack/<name>/` (upstream names; Crew lists them as `pstack/<name>`, so `$poteto-mode` loads one, and `$pstack/poteto-mode` works when another skill shares the name). Crew home is `--crew-home`, else `KIROCREW_HOME`, else `~/.kiro/crew`.
- Agents (`poteto-agent`, `comment-sicko`, and `poteto`): `~/.kiro/agents/<name>.json`. `poteto` is the persistent mode: `/agent poteto` makes a chat follow the poteto-mode skill throughout. It is generated at install time because its prompt holds the absolute skill path.
- Slash commands: one saved prompt per skill, `~/.kiro/prompts/<name>.md` with `slash_command: true`, so `/poteto-mode`, `/why` and so on work in the dashboard, Telegram, cron and subagents (not Slack or Discord). Each reads `<pstack root>/<name>/SKILL.md`; text after the command replaces `{arg}`. User scope only: Crew reads slash prompts from `~/.kiro/prompts`. If a skill name is a built-in Crew command, or a prompt or agent with that name already exists, the install stops and lists the conflicts.
- If another tool changes a managed file (Orca adds `hooks` to agents), `update` keeps it when our new content equals the last install ("locally modified by another tool, kept"), writes no `.pstack-new`, and `doctor` warns instead of failing. `adopt <path>` makes that permanent.
- Scripts: allowlisted upstream scripts ship inside their skill folders (`rules/scripts-allow.json`). The installer runs nothing and installed files are not executable: call them as `bash ...`, `sh ...` or `bun ...`.
- Models: run `/setup-pstack` to write `~/.kiro/steering/pstack/models.md`. The installer does not create it.
- Licenses: `skills/pstack/licenses/` (a plain directory without `SKILL.md`).
- State: `${XDG_DATA_HOME:-~/.local/share}/kiro-crew-pstack/` holding `manifest.json`, `release.json`, `backups/`, `staging/` and `user-overrides/README.md`.
- `--project <dir>` installs into `<dir>/.kiro/skills` and `<dir>/.kiro/agents` instead.

## Safety behavior

- A target file that exists but is not in the manifest aborts the whole run before any write.
- Names are checked before every `install` and `update`: if any skill Crew lists (any folder, built-in or imported) or any agent already uses a name this release installs, the run stops, prints every colliding name, and writes nothing. Your files are never overwritten.
- Upgrading from 0.1.x (names with a `pstack-` prefix): `node tools/install.mjs update` removes the old `pstack-*` files listed in the old manifest (edited ones are kept, exit 5) and installs the new names. Files not in the manifest are never touched.
- Files you edited are kept on update; the new version is written next to it as `<file>.pstack-new` (exit 5).
- Crew's `config.json`, `config.local.json` and hooks are never opened.
- Every run is backed up and restored automatically on error.

## Opting in to the skills

Generated skills carry an opt-in description prefix because Crew has no per-skill switch that keeps the model from choosing a skill, so the upstream `disable-model-invocation` key has no equivalent. Whether this prefix stops Crew from selecting the skills on its own is **untested**.

## Uninstall and rollback

`node tools/install.mjs uninstall` removes unmodified managed files. `rollback` undoes the last run, including an uninstall. See [troubleshooting](troubleshooting.md).
