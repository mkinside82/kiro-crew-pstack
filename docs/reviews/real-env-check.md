# Real-environment check (2026-12-28)

> Unofficial, independent port. Not affiliated with Cursor, Kiro, or the upstream author.

Run from a Kiro Crew 0.17.0 worker chat (`KIROCREW_SANDBOX_LEVEL=standard`), Node 26.12.1, repo at `307e259`.

## 1. Install into the real `~/.kiro`

| Command | Result |
|---|---|
| `node tools/install.mjs install --dry-run` | exit 0. Plans 91 writes (89 skill files under `~/.kiro/crew/skills/pstack-*`, 2 agents under `~/.kiro/agents/pstack-*.json`, state files). No foreign-file conflict: no `pstack-*` file existed before. |
| `node tools/install.mjs install` | exit 1. `STOP internal: Error: EPERM: operation not permitted, open '/Users/mk/.kiro/agents/.pstack-comment-sicko.json.pstack-tmp-…'; restored from backup …`. |
| `ls -a ~/.kiro/agents ~/.kiro/crew/skills \| grep pstack` | Nothing. The automatic restore left no files. |
| `touch ~/.kiro/crew/skills/.pstack-probe` (then removed) | Succeeds. Only `~/.kiro/agents` is write-protected. |
| `node tools/install.mjs status` | `installed: false`, `crew_version: 0.17.0`. |
| `node tools/install.mjs doctor` | `ok node 26.12.1`, `ok kirocrew 0.17.0`, `healthy`. |
| `kirocrew agent validate generated/agents/pstack-poteto-agent.json` and `…/pstack-comment-sicko.json` | `Checked 1 agent spec(s): 0 problem(s).` each. |
| `kirocrew skills list --live \| grep -c pstack` | `0` (not installed). |

Cause: the Crew chat sandbox denies writes to `~/.kiro/agents`, where Crew keeps agent definitions. This is a sandbox protection, not an installer bug. The installer behaved as designed: it wrote nothing outside its state directory and rolled back. Writing the agents another way from inside the chat would be the same blocked action, so it was not tried. `config.json` was not opened.

Left behind (installer state only): `~/.local/share/kiro-crew-pstack/backups/` with three run backups (one per attempt) and an empty `staging/`. `prune` or deleting that directory removes them.

To install for real, the owner runs from a local terminal (outside Crew):

```sh
cd /Users/mk/dev/personal/kiro-crew-pstack
node tools/install.mjs install
node tools/install.mjs doctor
kirocrew skills list --live | grep pstack
```

## 2. Delegation with `spawn_run`

| Step | Result |
|---|---|
| `kirocrew usage --days 1` before | `2026-12-28  228.54 credits  129 turns` |
| `spawn_run` with `agent: pstack-poteto-agent`, task "List the playbook names only." | Refused before start: `agent 'pstack-poteto-agent' not found; available: kirocrew-dashboard-author, …, kirocrew-worker`. No sub-agent started. |
| `kirocrew usage --days 1` after | `2026-12-28  232.17 credits  130 turns` |

The +3.63 credits / +1 turn is this worker chat's own turn; the refused spawn started no model run. Unknown agent names are refused, never replaced by a default, so delegation needs the agent file installed in `~/.kiro/agents` first.

How to call it once installed (unverified): from a Conductor or any Crew chat, `spawn_run` with `agent: "pstack-poteto-agent"`; or select the agent for a new chat in the dashboard.

## 3. Uninstall

Not needed: nothing was installed. The installer's own restore already returned `~/.kiro` to its prior state (checked with `ls` above). `uninstall` on the real home was not run.

## Not verified

- Real install and `kirocrew skills list --live` showing `pstack-*` skills.
- A started `spawn_run` on `pstack-poteto-agent` and its output.
- Parallel delegation (not attempted, by design).
- Whether the opt-in description prefix stops Crew from selecting the skills on its own.
- `uninstall` / `rollback` against the real home.

## GitHub settings and runs

Recorded in [repo-settings.md](../repo-settings.md). Summary: CI (push and manual) and the upstream watch succeeded; the first manual Sync run (52246823018) failed in "Collect changes into artifact" with `path not allowed: artifact/deleted.txt`, before any PR step. Uncommitted edits to `.github/workflows/sync.yml` and a new `.github/scripts/collect-artifact.sh` were present in the working tree during this check; they are not part of this change.
