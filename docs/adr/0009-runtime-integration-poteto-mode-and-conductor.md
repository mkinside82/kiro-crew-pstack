# ADR-0009: Runtime integration: Poteto Mode and Conductor responsibility boundary

- Status: Proposed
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
1. **Poteto Mode is not an orchestrator in Kiro Crew.** Ported text must not start its own long-running loops, schedulers, or item queues. Upstream steps that do (`autopilot-full`, `autopilot-stack`, `autonomous-run`'s `/loop`) are either excluded or rewritten to say "ask the Conductor to schedule this" until a verified native mapping exists.
2. **Under a Conductor-dispatched item, the item's `title` and `acceptance` are the definition of done.** Poteto Mode content may shape how the work is done but must not widen the scope, add acceptance gates, or replace `work_report` reporting. The adapter's runtime text states this precedence explicitly (`adapter/runtime.md`).
3. **No duplicate decomposition.** If a Conductor item is already one unit, a playbook must not re-split it into a second tracked layer; fan-out inside an item uses subagents and returns results to that item.
4. **Autonomy rules are narrowed, never loosened, by Crew policy.** Pstack's "always pause" list (force-push to shared branches, deploys, data deletion, outbound messages) stays, and Kiro Crew approvals and sandbox rules always win over pstack prose.
5. **Entry point.** Skills are on-demand (`pstack-poteto-mode`, `pstack-poteto-help`). No hook, always-on skill or `config.json` edit is shipped by default (0007, 0011). A user or a Crew agent definition opts in by naming the skill.
6. **Independent verification** maps to a separate Crew subagent session that did not write the code. Maps of `Task` fields to `spawn_run` parameters are listed in the adapter capability table with their evidence status; unverified entries stop the sync (0005).
7. Cursor-only features (cloud agents, Automations/Benny, Bugbot specifics, `cursor-team-kit`) are dropped with an explicit visible note, not emulated.

## Consequences

- Positive: one owner for execution, so there is no conflict between a playbook's own loop and the Conductor's monitoring loop.
- Positive: Conductor acceptance stays authoritative, which matches how worker items are already evaluated.
- Negative: some upstream capabilities (autopilot, long unattended runs) are not available until native equivalents are verified. This is a feature loss relative to upstream, accepted for safety.
- Unverified: the exact subagent parameters in Kiro Crew that correspond to read-only and background semantics; whether a Crew agent can be told to honor a skill's autonomy rules beyond prose.

## Alternatives

- Poteto Mode as the top-level orchestrator, Conductor off: duplicates a native feature and bypasses the ledger.
- Always-on Poteto Mode via hook or always-on skill: crowds every session and edits shared state; rejected as default.
- Reimplement autopilot through Kiro workflows: possible later, needs its own design and ADR.
