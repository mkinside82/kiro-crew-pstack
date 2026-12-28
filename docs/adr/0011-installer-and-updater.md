# ADR-0011: Installer and updater (Kiro Crew only, never overwrite)

- Status: Accepted (R2, 2026-12-28; revised per review M2, M3, M6, m8, m9, security 3/4)
- Date: 2026-12-28

## Context

Facts (Kiro Crew research):
- Crew rewrites built-in content: `kirocrew*` agent files have `.bak` copies and a lock; a user skill with a built-in's name is moved to `.<name>.user-backup`/`.superseded`.
- `~/.kiro/crew/skills/imported/` is tracked by Crew's import records.
- `~/.kiro/hooks` cannot be written by agents (0.15.0+); `config.json` and `config.local.json` are read-only to agents. `hooks.json` is shared and has a lock file.
- Project-scope skills load only after folder trust; Agent Plugins are not loaded in 0.17.0 (docs).
- Reference designs: orca-pstack `install|status|doctor|disable|enable`; `pstack-for-kiro` namespaced `pstack/` plus `--uninstall`.

Unknown: precedence between `~/.kiro/skills` and `~/.kiro/crew/skills`; whether Crew picks up non-`kirocrew*` agent JSON files from `~/.kiro/agents/` on load; behavior of Crew when a manifest-like file sits next to skills.

## Decision

Target: Kiro Crew only. The installer refuses to run if Kiro Crew's data home is not found (`KIROCREW_HOME` or `~/.kiro/crew`) and does not write to Kiro IDE/CLI-only locations. (`~/.kiro/skills` is shared with the Kiro IDE/CLI; it is not used.)

Default placement (research candidate A, user scope):
- Skills: `<crew-home>/skills/pstack/<name>/` (revised: upstream names) (never inside `imported/`, never any `kirocrew-*` name).
- Agents: `~/.kiro/agents/<name>.json` (revised: upstream names).
- Installer state, outside Crew-managed directories: `${XDG_DATA_HOME:-~/.local/share}/kiro-crew-pstack/` containing `manifest.json`, `backups/`, and `staging/`. Reason: avoids unknown effects of foreign files in Crew directories.

Commands (`node tools/install.mjs <cmd>`), run by the user in their own terminal, not from an agent session:
- `install [--release <version>]`, `update`, `pin <version> | --unpin`, `status`, `doctor`, `uninstall`, `rollback` (0012). `--dry-run` on every mutating command prints the plan and writes nothing. `--project <dir>` installs to `<dir>/.kiro/` instead (opt-in; requires user folder trust to take effect).

Safety rules:
1. **Never overwrite or modify anything not in the manifest.** If a target path already exists and is not listed in the manifest, abort that file and report; do not rename or back up foreign files into place either.
2. **Never modify `config.json`, `config.local.json`, `hooks.json`, or `~/.kiro/hooks`.** Hooks are not part of the default install. If ever added, it is a separate opt-in command with a printed diff, JSON validation, a backup, and entries identified by a pstack-specific marker.
3. **Manifest** records installer version, release, upstream commit, scope, and for each installed file: relative path, SHA-256, mode. Written last, atomically.
4. **Update** replaces only manifest files whose on-disk hash equals the recorded hash. A locally modified file is left in place, the new version is written beside it as `<file>.pstack-new`, and the run exits non-zero with a report. Files removed in the new release are deleted only if unmodified.
5. **Atomicity:** stage the complete new tree under `staging/`, verify against `release.json` hashes, then move into place per directory with a rename; take a lock file so two runs cannot overlap. On any error, restore from the backup taken for this run (0012).
6. **Version gate:** check `kirocrew --version`; if it cannot be read or is below the minimum recorded in `release.json`, stop (fail closed). Run `kirocrew agent validate` on installed agents when the command exists.
7. No network access; installs only from a local checkout or an unpacked release archive whose `release.json` hashes verify.
8. Installed files are made read-only (`0444`); `doctor` reports modified, missing and extra files.
9. Name collision handling for agents: if `<name>.json` exists and is not ours, abort. The user can resolve with Crew's `kirocrew agent pin` (docs only).

**`pin` (user-side release pinning).** `pin <version>` writes `pinned: "<version>"` into the installer manifest; `update` then refuses to move past that release and says so. `install --release <version>` installs a specific release and implies no pin. `--unpin` removes it. Two other things are called pin and are different: the upstream lock is changed only by a sync PR and has no installer command by design (0004); Crew's `kirocrew agent pin` resolves agent name collisions and is not used by this tool.

**`status` prints**: installed release, pinned version (if any), upstream commit and `last_pstack_commit` from `release.json`, adapter version, Crew version, scope, counts of ok / modified / missing / extra / archived files, and the manifest path.

**User overrides (where `reflect` writes).** User-authored changes never go into installed `pstack/` files. They live in one directory outside Crew-managed directories: `<state>/user-overrides/` (same state dir as `manifest.json`). A manifest-owned `port-only` skill `user-rules` (`<crew-home>/skills/user-rules/`) tells the agent to read that directory in addition to the pstack skills. `reflect` writes only there, or uses Crew's `learn_add` for preferences. The installer neither creates nor deletes files in `user-overrides/` except an initial empty `README.md`, never lists them as extra, and `uninstall` leaves them in place and reports the path. The earlier idea of a `pstack-<name>.user/` skill directory is rejected (duplicate names or descriptions in the Crew index, treated as a foreign file, `0444` blocks edits).

**Crew may touch installed skills.** Crew config has `skills.auto_refine_on_deviation`, `auto_create_from_sessions`, `stale_after_days`, `archive_after_days`, `lazy_load` (docs and key names; behavior [?]). `doctor` classifies each manifest file as ok, modified, missing, or **archived/moved** (not at the expected path but found under a Crew archive or `.superseded`/`.user-backup` path), and `update` and `uninstall` handle that state without deleting foreign files. The installer never edits `config.json`; the docs tell the user, as a manual step, to consider `skills.auto_refine_on_deviation=false` and a long `archive_after_days` for pstack skills.

**Path safety on read-back.** Every path read from `manifest.json` and `release.json` (the archive may be user-downloaded) must be a relative path without `..`, without a leading `/`, not a symlink, not case/Unicode-colliding, and resolve inside the target directory; otherwise the run stops with exit `2` (0005) before any write.

**Node check.** The first step of every command is `node --version` >= 20 with a clear message, as in 0002.

**Partial state.** Skills (`<crew-home>/skills/`) and agents (`~/.kiro/agents/`) are two separate rename sets, so a crash between them leaves a half install. The manifest is written last; a run that did not write it is by definition incomplete. `doctor` detects "files present, no matching manifest" and "manifest older than files" as `partial-install`, and `rollback` (0012) restores from the backup taken for that run.

**Agent file checks at install.** Besides `kirocrew agent validate`, the installer rejects an agent JSON whose `allowedTools` is broader than the template or whose `resources` globs leave the project, even if `generated/` passed CI.

**`doctor` warnings** also include near-duplicate skill descriptions among installed pstack skills (0007).

## Consequences

- Positive: uninstall and update are precise, and a user's own skills are never touched.
- Positive: working outside Crew-managed dirs for state reduces interference risk.
- Negative: Crew's skill index may rank or truncate many skills (60 upstream; fewer after exclusions); size budget check in 0010.
- Open: installing from a terminal means a Crew agent cannot install it on the user's behalf; intended.

## Alternatives

- Dashboard Discover import from GitHub (`owner/repo@ref:path`): native, pinned to a commit, but dashboard-only and re-import semantics unknown; compatible with this layout and may be offered as a second path once verified.
- `skills.extra_paths` pointing at a pstack-owned directory: keeps files outside Crew dirs, but needs a config edit and its semantics are undocumented; rejected until tested.
- Project scope as default: safe, but needs folder trust per project; kept as an option.
- Agent Plugin / Powers packaging: not loaded in 0.17.0 (docs).

## Open items

Unverified premises that remain open after acceptance. Each needs a Kiro Crew test or an owner action; none is assumed true.

- Agent file discovery in `~/.kiro/agents/` for non-`kirocrew*` names [?] (first spike item; default placement depends on it).
- Precedence of `~/.kiro/skills` versus `~/.kiro/crew/skills`; `skills.extra_paths` semantics.
- Whether Crew rewrites, refines or archives non-built-in skills (the "archived" state is a guess at the shape).
- Minimum Kiro Crew version and whether users have Node 20.
- Behavior of Crew with a foreign `manifest`-like file; avoided by keeping state outside Crew directories.
