# Troubleshooting

> Unofficial, independent port. Not affiliated with Cursor, Kiro, or the upstream author. Japanese: [docs/ja/troubleshooting.md](ja/troubleshooting.md).

Errors from the tools print one line: `STOP <name>: <reason> [<where>]` on stderr. Start with `node tools/install.mjs doctor` and `node tools/install.mjs status`; both accept `--json`.

## Installer

| Symptom | Cause and action |
|---|---|
| Exit 2, "foreign file" and a list of paths | A file already exists at a path the installer wants and it is not in the manifest. Nothing was written. Move or rename your file, or remove it yourself, then rerun. The installer never overwrites it. |
| Exit 2, Crew home does not exist | Install scope `user` needs the Crew home (`~/.kiro/crew` by default). Create it by using Kiro Crew, or pass `--crew-home <dir>` or set `KIROCREW_HOME`. |
| Exit 2, "pinned" | `update` refuses to move away from a pinned release. Run `pin --unpin` or pin the new version. |
| Exit 2, Crew too old or unreadable | The installed Crew is older than `min_crew_version` in the release (0.17.0), or `kirocrew --version` failed. Use `--crew-bin <path>` or `KIROCREW_BIN` to point to the binary. |
| Exit 2, "partial-install" | A previous run did not finish (`pending.json` exists). Run `rollback`, then retry. |
| Exit 2, lock held | Another run is active. A lock left by a dead process is reclaimed automatically. |
| Exit 5 after `update` | You edited an installed file. It was kept; the new version is next to it as `<file>.pstack-new`. Merge by hand, then delete the `.pstack-new` file. |
| `doctor` reports "archived" | Crew moved a managed file (for example into `archive/` or a `.superseded` directory). The installer does not recreate it. The list of such locations is a guess and not verified. |
| `doctor` reports near-duplicate descriptions | Two installed skills have very similar descriptions (similarity above 0.8, threshold not measured against real data). It is a warning. |
| `doctor` skips agent validation | `kirocrew` was not found. Pass `--crew-bin`. |
| Something went wrong and files look half-changed | `rollback` restores the previous state from `backups/<run-id>/`. `rollback --to <run-id>` goes back several runs. |
| State directory grows | `prune --keep N` is the only command that deletes backups. |

## Sync and validation

| Symptom | Cause and action |
|---|---|
| `sync:check` exits 3 | `generated/` differs from what the lock and rules produce (edited, missing or extra file, or a symlink). Never edit `generated/` by hand; change the rules or the adapter, then run `npm run sync`. |
| Exit 2, a substitution rule matched too few times | Upstream wording changed. Review the upstream diff and update `rules/substitutions.json`. |
| Exit 2, unclassified path | Upstream added a file with no matching rule. Add it to `rules/include.json` or `rules/exclude.json` after review. |
| Exit 2 for a deferred class | The input needs compose or override handling that no rule in `rules/compose.json` or `rules/overrides.json` covers. Add the rule after review. |
| Exit 4 | Network or GitHub API failure, or `gh` not signed in. Check `gh auth status`, or use `--source git:<dir>` with a local clone of `cursor/plugins`. |
| `npm run validate` prints `STOP validation-failure` | A data file breaks its schema in `schemas/`. The message names the JSON pointer. |
| A skill mentions a skill that is not installed | `SYNC_REPORT.md` lists dangling references. Check that the install was not partial: run `doctor`. |

## Node

`engines.node` is `>=20`. The tools check at startup and stop on an older Node. They have only been run on Node v26.

## Reporting a problem

Include the `STOP` line, the output of `doctor --json`, and your Crew version. Do not paste credentials or private code. For security problems follow [SECURITY.md](../SECURITY.md).
