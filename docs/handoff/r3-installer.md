# R3 handoff: installer (ADR-0011, ADR-0012)

Node >= 20, standard library only, no LLM, no network. Entry point `node tools/install.mjs <command>`; code in `tools/installer/`, tests in `tests/installer/`, fixtures in `tests/fixtures/installer/`.

## Commands

| Command | Effect |
|---|---|
| `install [--release <v>]` | Install the release in `--source` (default `generated/`). Refuses if already installed. `--release` must equal the source's release (no network, so it only asserts). Does not pin. |
| `update` | Move to the release in `--source`. Refuses if not installed, or if pinned and the source release differs from the pin. |
| `status [--json]` | Release, pin, upstream commit, `last_pstack_commit`, adapter version, Crew version, scope, counts (ok/modified/missing/archived/extra/pendingNew), `partial_install`, manifest path. |
| `doctor [--json]` | Node version, manifest validity, per-file state, `partial-install`, extras, `.pstack-new` leftovers, Crew version vs the installed release's `min_crew_version`, `kirocrew agent validate` on installed agents (skipped when the command is absent), near-duplicate skill descriptions (Jaccard > 0.8, threshold unmeasured). Exit 3 on problems, 0 on warnings only. |
| `uninstall` | Delete manifest files whose hash matches. Modified/archived files stay and remain in the manifest. `user-overrides/` is left and its path printed. A backup run is taken, so `rollback` undoes it. |
| `pin <version>` / `pin --unpin` | Writes or removes `pinned` in the manifest (a backup run is taken). |
| `rollback [--to <run-id>]` | Undo the newest run (default), or every run from newest down to `<run-id>`. Restores files and previous manifest with hash checks. Also clears a crashed run. |
| `prune [--keep N]` | Delete old backup runs (default keep 3). The only place backups are deleted. |

Options: `--dry-run` (every mutating command; writes nothing, not even the state dir), `--source <dir>`, `--prefix <dir>`, `--crew-home <dir>`, `--state-dir <dir>`, `--project <dir>`, `--crew-bin <path>` (or env `KIROCREW_BIN`), `--json`.

Exit codes (ADR-0005 format `STOP <name>: <reason> [<where>]` on stderr): `0` ok; `1` internal error or failed run (restored); `2` fail-closed stop (unsafe path, foreign file, pinned, Crew too old/unreadable, partial-install, lock held, usage); `3` validation failure (schema, hash, doctor problems); `5` finished but local files kept (modified or `.pstack-new` pending).

## Locations

- Skills `<crew-home>/skills/pstack-*/`, agents `~/.kiro/agents/pstack-*.json`; crew home = `--crew-home`, else `KIROCREW_HOME`, else `~/.kiro/crew`. Installer refuses if it does not exist (user scope).
- State `${XDG_DATA_HOME:-~/.local/share}/kiro-crew-pstack/`: `manifest.json`, `release.json` (copy of the installed release, source of the adapter version for `status`), `backups/<run-id>/`, `staging/`, `pending.json`, `lock`, `user-overrides/README.md`.
- `--prefix <dir>` makes HOME, crew home and state all live under `<dir>` and ignores HOME/KIROCREW_HOME/XDG_DATA_HOME. All tests use it with a temp dir.
- `--project <dir>`: `<dir>/.kiro/skills` and `<dir>/.kiro/agents`; state in `<state>/projects/<hash>/`; no Crew home check.

## Release input

`release.json` is validated with `validateRelease`; every listed file is read through `resolveInside` (no symlinks), regular file, size and SHA-256 checked, before anything is written. Release path mapping: `skills/pstack-*/…` and `agents/pstack-<name>.json` map directly; `licenses/<f>` maps to `skills/pstack-licenses/<f>` (ADR-0014; a plain directory without `SKILL.md`). Any other top-level directory stops the run (fail closed). Agent JSON must be an object whose `name` equals its file name, with no `*` in `allowedTools` and no absolute, `~` or `..` entries in `resources`.

## Behavior

- Foreign files: a target that exists and is not in the manifest aborts the whole run before any write (exit 2, lists the paths). Nothing outside the manifest is modified, renamed or backed up into place. `config.json`, `config.local.json`, `hooks.json` and `~/.kiro/hooks` are never opened.
- Update per file: unmodified and changed -> replaced; unchanged -> skipped; locally modified -> kept, new content written to `<file>.pstack-new`, exit 5; locally modified but equal to the new content -> adopted; removed upstream -> deleted if unmodified, else kept; missing -> restored; moved by Crew (`.<dir>.superseded`, `.<dir>.user-backup`, `auto/<dir>`, `archive/<dir>`, agent `.bak*`) -> counted as archived and not recreated.
- Atomicity: lock file (stale pid reclaimed) -> `pending.json` -> backup of everything to be replaced/deleted into `backups/<run-id>/files/` plus `manifest.before.json` and `run.json` (before/after hashes) -> stage and verify in `staging/` -> per-file temp file + rename, skills, then agents, then `release.json`, `manifest.json` last -> remove `pending.json`. Any error triggers an automatic restore from that run's backup, then exit 1; if that also fails the backup path is printed and nothing more is attempted.
- Partial state: `pending.json` without completion means the run is incomplete. `doctor` reports `partial-install`, `install`/`update`/`uninstall`/`pin` refuse, `rollback` restores (entries already in the before-state are skipped; entries changed by someone else are left and reported, exit 5).
- Read-back safety: manifest and release paths pass `checkPathSet`, `unsafePathReason` and name rules (`pstack-` prefix, agents are one segment `*.json`); scope must match; every write path is re-resolved with `resolveInside` immediately before writing. Run ids and backup entries read from disk get the same checks; absolute paths are never read from disk.
- Installed files are `0444`; state files `0644`.
- Pin: `update` proceeds only when the source release equals the pin. Rollback restores the previous manifest including `pinned`.

## Tests

`npm test` now includes `tests/installer/*.test.mjs` (package.json glob edited, one line). Result on Node v26.12.1 (Node 20 not available locally):

```
$ npm test
ℹ tests 83
ℹ pass 83
ℹ fail 0
```

19 installer tests, each against a temp `--prefix` with a fake `kirocrew` (`tests/fixtures/installer/bin/kirocrew`, env `FAKE_CREW_VERSION`, `FAKE_CREW_NO_VALIDATE`): full lifecycle (install, status, update, pin refuse/unpin, 3x rollback, uninstall, rollback of uninstall), `rollback --to`, `--release` mismatch, prune, foreign files coexisting and conflicting, modified file kept with `.pstack-new`, missing and archived files, doctor warnings and agent-validate failure/unavailable, version gate (too old, unreadable), missing Crew home, crash mid-update and mid-install (hook `PSTACK_TEST_CRASH_AFTER`), automatic restore on failure (`PSTACK_TEST_FAIL_AFTER`), 10 hostile releases (traversal, absolute, backslash, no prefix, outside roots, nested agent, wildcard tools, escaping resources, name mismatch, case collision), symlinked and tampered release files, 7 hostile manifests (traversal, absolute, no prefix, bad agent path, bad root, bad sha, scope) against `uninstall`/`update`/`status`, symlink in the install tree, `config.json`/hooks untouched, `--prefix` ignoring HOME.

Extra check: a dry run, install, doctor and uninstall of the real `generated/` (41 files) into a temp prefix succeeded.

Fixtures: `tests/fixtures/installer/release-1.0.0`, `release-1.1.0` (regenerate with `node tests/fixtures/installer/build.mjs`; the tests build equal releases in temp dirs through `tests/installer/helpers.mjs`).

## Not verified / known gaps

- **No real Kiro Crew install was done.** Nothing touched the real `~/.kiro`. Whether a live chat can select an installed `pstack-*` agent (spike item 1d) is still open.
- Crew behavior while files are swapped during an update (ADR-0012 open item) is untested.
- The "archived/moved" locations are a guess (ADR-0011 open item); `doctor` near-duplicate threshold 0.8 is unmeasured.
- `kirocrew agent validate` was exercised only against the fake binary. Absence is detected by ENOENT or an "unknown command"-like message; real wording is unknown.
- Agent check "broader than the template" is implemented as "no wildcard in `allowedTools`" because `adapter/agent.template.json` does not exist yet.
- `lock_sha256` in `release.json` is not checked (needs the generator's byte rule); `adapter_version` is read from the saved `release.json` copy because the manifest schema has no field for it.
- The `licenses/` mapping to `pstack-licenses/` is the installer's choice; ADR-0014 suggests a path under a skill. If the generator emits it under `skills/`, no installer change is needed.
- No Windows support; project scope (`--project`) is only lightly exercised by design and not covered by a test.
- Not run on Node 20.
