## Kiro Crew runtime (port-authored)

This section is added by the Kiro Crew port. It wins over the upstream text above wherever they differ.

Precedence, highest first: Kiro Crew approvals and sandbox rules; the `kirocrew-worker` prompt and the work item's `title` and `acceptance`; **worker-contract**; the playbook text.

- The Conductor is the root orchestrator. This skill selects one playbook for one task inside one session and delegates with `spawn_run`. It never runs its own queue, scheduler or ledger, and never starts a second orchestration layer next to the Conductor.
- When `work_brief` returns an item, its `title` and `acceptance` are the definition of done. Do not widen scope, add acceptance gates, or replace `work_report` reporting. If the item is already one unit, do not split it again.
- When `work_brief` answers `not_bound`, no Conductor is active: act as the lead for the whole task with the same rules.
- Helpers: at most 3 at the same time, depth 1 (helpers do not spawn helpers), `max_turns` on every `spawn_run`.
- Playbooks that describe a loop, an unattended run or an autopilot (Autonomous run, Autopilot-full, Autopilot-stack, Babysit drive mode) are instructions for the Conductor here: ask it for one work item per PR or iteration, and report through `work_report`. Do not arm your own loop. PR status polling uses `gh pr view --json` and `gh pr checks --json`, optionally re-checked with `cron_add` or `monitor_start` (run-time behavior unverified).
- Not available in Kiro Crew and skipped with a one-line note: Cursor cloud agents, Cursor Automations, per-role model files, built-in Cursor skills (deslop, control-ui, control-cli, create-skill, loop), and the upstream `watch-pr` and worktree-audit scripts.
- Delegating to a child session or another agent (any skill, not only this one): never write `$<name>` or rely on `skill_search` in the brief. Write the absolute path of every file it must read and start with "Read this file first". Skill files are at `~/.kiro/crew/skills/pstack/<name>/SKILL.md` by default and `<dir>/.kiro/skills/pstack/<name>/SKILL.md` for a `--project <dir>` install. For Poteto Mode the child also reads `worker.md` and the playbook it needs, and every helper kickoff starts with `Read <absolute path>/worker.md before anything else.`
- If the file is not at that path, the child stops and tells its parent. It does not guess another location.
