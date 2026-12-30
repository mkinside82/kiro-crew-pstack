# Parity: agents and loops line

Rows from `docs/reviews/parity-gaps.md`. Only `adapter/append/runtime.md` changed (plus `generated/` regenerated from it).

| Row | Result |
|---|---|
| 13 `/loop` | Runtime text maps it to `monitor_start`/`cron_add`. Under a Conductor, the Conductor owns loops. With `work_brief` = `not_bound`, poteto-mode may arm one loop itself. |
| 14 Babysit / Autopilot | Same mapping. PR watch uses `monitor_start` review-ready watch (no turn per poll); `cron_add` for fixed-time or no-LLM polling; `gh pr view/checks --json` without a loop. |
| 15 `is_background` | Not needed: `spawn_run` returns at once, results arrive as events. Stated in runtime.md. No agent-spec field exists (`agent-spec-fields.md`). |
| 16 model pin | Agents stay unpinned. runtime.md says the caller may pass `model`, `reasoning_effort`, `backend` on `spawn_run`. Per-role pins are the next line. |
| 17 `subagent_type` | Already `spawn_run` with `agent`; no change. |
| 18 resume | runtime.md documents `spawn_continue`, `keep: true`, `spawn_release`. |
| 31 isolation | runtime.md documents `isolate: "worktree"` (needs `cwd`, detached at HEAD, uncommitted changes not carried, `<repo>-wt-<run id>`). |
| 21 rest | The "not available" line no longer lists deslop as skipped; it says use `unslop` for prose. |

Agent definitions (`generated/agents/poteto-agent.json`, `comment-sicko.json`) are produced by `tools/sync/generate.mjs`, which is not in this line's ownership. They already drop `is_background` and `model`, so no edit was needed.

## Evidence (Crew docs, kirocrew 0.17.1 bundle)
- `monitor-loops.md`: one automation per session; refused in cron, webhook and subagent; works in dashboard, Slack, Discord, Webex; 24-cycle default cap for ungated loops; `monitoring.max_runtime_secs`.
- `monitoring.md`: structured PR watch providers.
- `subagents.md` lines 34-47, 125-127: `keep`, `isolate`, `spawn_continue`, `spawn_release`, dedicated-process cost.

## Tests
See the final command output in the commit: `npm test`, `generate --check`, `validate`, `sync --check`, `kirocrew agent validate`.

## Not verified
No live run of `monitor_start`, `cron_add`, `spawn_continue` or `isolate` with pstack playbooks. Whether `spawn_continue` works on a run without `keep` after retention expiry is only as the docs say.
