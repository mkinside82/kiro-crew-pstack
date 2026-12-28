# ADR-0009: Runtime integration: Poteto Mode and Conductor responsibility boundary

- Status: Accepted (R2, 2026-12-28; revised per review B2, M8, section 7)
- Date: 2026-12-28

## Context

Facts:
- Poteto Mode (upstream `skills/poteto-mode`) is a router and policy: restate the goal, pick one of 22 playbooks, name principles, apply autonomy rules, delegate with a fixed subagent contract (`worker.md`), and require independent verification (research A, section 4).
- Its parallelism rests on Cursor's `Task` tool (`run_in_background`, `readonly`, `environment: "cloud"`, `resume`) and `/loop` for wake-ups. Two playbooks assume Cursor cloud agents (`autopilot-full`, `autopilot-stack`).
- Kiro Crew's Conductor (docs) decomposes a goal into work items, starts one session per item, checks acceptance per item, decides retry or finish, and runs a monitoring loop. Subagents are short-lived isolated sessions (`spawn_run`). Workflows are authored Python scripts. This session itself is a Conductor-dispatched worker (`work_brief`/`work_report`).
- `docs/design.md`: "Conductor owns execution coordination; Poteto Mode selects playbooks. Avoid duplicate orchestration."

## Decision

Boundary:

| Concern | Owner |
|---|---|
| Goal decomposition into work items, session dispatch, acceptance check, round decisions, monitoring loop, escalation to the human | **Conductor** (Kiro Crew native) |
| Which playbook fits one task, the principles to apply, the quality bar, autonomy rules ("just do it" vs "always pause"), the per-task worker contract (PR text, verification by someone who did not write the code) | **Poteto Mode** (pstack skills) |
| Spawning subagents inside one task | Poteto Mode requests, Kiro Crew's native subagent facility executes |
| Persistent state of what is done | Conductor's work ledger. Poteto Mode never writes its own ledger or edits Crew memory files |

Rules:
1. **Poteto Mode is not an orchestrator in Kiro Crew.** Ported text must not start its own long-running loops, schedulers, or item queues. Upstream steps that do (`autopilot-full`, `autopilot-stack`, `autonomous-run`'s `/loop`, `babysit` drive mode) ship as **prose only**: a procedure that tells the lead to ask the Conductor for work items (one per PR or iteration, with a per-item acceptance template given as a documentation snippet) and to report status through `work_report`. No code, tool call sequence or Crew mechanism is encoded for them. The only monitoring prose is PR status polling through `gh` plus `cron_add` or `monitor_*` (matrix P7), whose run-time behavior stays [?].
2. **Under a Conductor-dispatched item, the item's `title` and `acceptance` are the definition of done.** Poteto Mode content may shape how the work is done but must not widen the scope, add acceptance gates, or replace `work_report` reporting. The adapter's runtime text states this precedence explicitly (`adapter/runtime.md`).
3. **No duplicate decomposition.** If a Conductor item is already one unit, a playbook must not re-split it into a second tracked layer; fan-out inside an item uses subagents and returns results to that item.
4. **Autonomy rules are narrowed, never loosened, by Crew policy.** Pstack's "always pause" list (force-push to shared branches, deploys, data deletion, outbound messages) stays. Precedence, stated once and used verbatim in `adapter/append/runtime.md` and the matrix section 5: Kiro Crew approvals and sandbox rules win over everything; the `kirocrew-worker` prompt and the item's `acceptance` win over the pstack worker contract; the pstack contract wins over upstream playbook text.
5. **Entry point.** Skills are on-demand (`pstack-poteto-mode`, `pstack-poteto-help`). No hook, always-on skill or `config.json` edit is shipped by default (0007, 0011). A user or a Crew agent definition opts in by naming the skill.
6. **Independent verification** maps to a separate Crew subagent session that did not write the code. Maps of `Task` fields to `spawn_run` parameters follow the evidence rule of 0007: only parameters verified by schema text are encoded; run-time behavior claims stay [?]; an unverified parameter that a rule needs stops the sync (0005). The check "verifier session id differs from the author's" is prose; whether `spawn_run` returns a session id is on the spike list.
8. **Helper cap in the worker contract.** The generated `pstack-worker-contract` states: at most 3 concurrent helpers by default, 0 when the item brief says so; helpers do not spawn helpers (depth 1); every `spawn_run` for `arena`, `interrogate` and `swarm` sets `max_turns`; credit or free-tier limits named by the user or the item are a hard stop for new helpers. ADR-0010 has an eval for the cap.
9. **Isolation of uncommitted work.** `spawn_run isolate: "worktree"` starts at HEAD without uncommitted changes (schema text). The playbooks tell the lead to commit a WIP commit on a throwaway branch before fan-out. No snapshot helper script is shipped (0003).
10. **Plain chat.** When `work_brief` answers `not_bound` no Conductor is active: Poteto Mode acts as the lead for the whole task with the same rules and its own `spawn_run` calls. The bound/unbound check reuses the `kirocrew-worker` rule and needs no new mechanism.
7. Cursor-only features (cloud agents, Automations/Benny, Bugbot specifics, `cursor-team-kit`) are dropped with an explicit visible note, not emulated.

## Consequences

- Positive: one owner for execution, so there is no conflict between a playbook's own loop and the Conductor's monitoring loop.
- Positive: Conductor acceptance stays authoritative, which matches how worker items are already evaluated.
- Negative: some upstream capabilities (autopilot automation, long unattended runs, the `watch-pr` helper) are available only as instructions to the Conductor or as `gh` prose until native equivalents are verified. This is a feature loss relative to upstream, accepted for safety.
- Unverified: the exact subagent parameters in Kiro Crew that correspond to read-only and background semantics; whether a Crew agent can be told to honor a skill's autonomy rules beyond prose.

## Alternatives

- Poteto Mode as the top-level orchestrator, Conductor off: duplicates a native feature and bypasses the ledger.
- Always-on Poteto Mode via hook or always-on skill: crowds every session and edits shared state; rejected as default.
- Reimplement autopilot through Kiro workflows: possible later, needs its own design and ADR.

## Open items

Unverified premises that remain open after acceptance. Each needs a Kiro Crew test or an owner action; none is assumed true.

- Whether the Conductor can inject `pstack-worker-contract` into every worker kickoff automatically; otherwise kickoff text must name the skill. A hook with a "load Skills" action [D] stays opt-in.
- Run-time behavior of `spawn_run` async execution, worktree contents, and return fields.
- Behavior of `cron_add` and `monitor_*` for PR status polling; needs a spike.
- Whether a Crew agent can be made to honor a skill's autonomy rules beyond prose.
