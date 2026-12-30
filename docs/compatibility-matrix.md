# Compatibility matrix: upstream pstack to Kiro Crew

Status: draft 2 (R2, 2026-12-28), revised per `docs/reviews/r1-design-review.md`; resolution table in `docs/reviews/r1-resolution.md`. This is the design-time matrix. Rows whose Status cell still says `not-started` were not updated after implementation; what ships now is described in the [README](../README.md) and `docs/handoff/parity-*.md`. Rows updated so far: agents, `setup-pstack`, `ketchup-video`, `statechart`, `show-me-your-work`, `worktree-audit.sh`, `watch-pr`.

This matrix covers every file of upstream `cursor/plugins` `pstack/` at commit `3f7f415a493a0d5d42c8a178469f0146e8e7f6a1` (pstack 0.15.51, 643 files, MIT, Lauren Tan). Re-pin before porting; upstream churns quickly.

Inputs: `docs/research/upstream-pstack.md` (U), `docs/research/kiro-crew-native.md` (K), `docs/research/orca-pstack.md` (O). Upstream file names and counts were rechecked on a shallow clone in `/tmp/pst-up` (read only, nothing executed). No Kiro Crew feature was exercised for this document.

## 1. How to read this document

### 1.1 Classes

| Class | Meaning |
|---|---|
| **C1** | Use as is. Content copied with its license; at most the install prefix changes. |
| **C2** | Kiro Crew native replacement. Upstream mechanism is dropped and a native Crew feature does the job. |
| **C3** | Adapter conversion. Upstream text or code is kept and a deterministic, rule-based rewrite (substitution rule with rationale) maps Cursor names to Kiro Crew names. |
| **C4** | Kiro Crew specific implementation. New port-authored code or skill text, because nothing upstream or native covers it. |
| **C5** | Not reproducible now. Dropped, or **C5-deferred** (may be shipped later through a reviewed route, ADR-0015), with the reason recorded. |

### 1.1a Owner kinds (suffix in the Class column)

The Class column also names who owns the generated file (ADR-0006, ADR-0001). A class without a suffix means `[rules]`.

| Suffix | Meaning |
|---|---|
| `[rules]` | Upstream bytes plus substitution rules and adapter normalization. |
| `[append]` | Upstream bytes plus an adapter-owned file appended or prepended (`adapter/append/*`). No `base_blob` stop. |
| `[split]` | New generated skill derived from named upstream sections. |
| `[port-only]` | No upstream source; owned by `adapter/port-only/*`. |
| `[override]` | Full hand-authored replacement with `base_blob`; last resort. None is planned. |

This matrix is the source of truth for class and owner. `rules/exclude.json` is checked against it (`tests/matrix-vs-rules`, ADR-0010).

A row may carry two classes (for example `C3+C2`) when parts differ. The first is the dominant one.

### 1.2 Evidence tags for claims about Kiro Crew

| Tag | Meaning |
|---|---|
| **[V]** | Verified: seen on disk in K, or present in this worker session's tool list/schema (spawn, cron, monitor, workflow, ask_question, memory, work ledger tools). Presence of a tool is not proof it behaves as the port needs. |
| **[V-schema]** | Tool and parameter named in a schema text. A mapping may be encoded on this evidence (ADR-0007). Run-time behavior stays [?] or [D]. Where a row below says [V] for a tool or parameter, it means this level only. |
| **[D]** | Docs only (kiro.dev/docs/crew, as recorded in K). Not exercised. |
| **[?]** | Unknown. Not found in docs or on disk. Must be tested before relying on it. |

Claims about upstream carry no tag; they come from U or from the shallow clone. Where a row says "inference" it is my reading, not a fact.

### 1.3 Verification codes (column "Verify")

| Code | Method |
|---|---|
| `V-lint` | Static check: frontmatter parse, relative links, denylist of Cursor tokens (see 2.3), `kirocrew agent validate <file>` for agent JSON [D]. |
| `V-list` | `kirocrew skills list --live` shows the skill [D]. |
| `V-diff` | Sync dry-run at the pinned SHA shows the derived file equals the expected output (proposal from O section 3). |
| `V-run` | A scripted smoke run inside a Crew session, result recorded. Needs a real Crew install. |
| `V-unit` | Unit test of port code (`bun test`/`node --test`). |

Row-level "Verify" entries name the specific check beyond `V-lint`.

### 1.4 Platform facts the matrix relies on

| Fact | Evidence |
|---|---|
| Skills load from `~/.kiro/crew/skills/<name>/SKILL.md`; on-demand index by default, optional `triggers`/`always` frontmatter; startup index budget 24,750 chars; always-on body read up to 24,750 bytes. | [D] + frontmatter keys [V] (K 2.2) |
| Agents are JSON in `~/.kiro/agents/` with keys `name, description, model, tools, allowedTools, resources, includeMcpJson, hooks, prompt, mcpServers, permissions`; `kirocrew agent validate` exists (0.13.0+). | keys [V]; validate command [D] (K 2.8) |
| `kirocrew*` names are owned by Crew and rewritten by it. Same-name user skills are moved to `.superseded`/`.user-backup`. Install under the upstream names (revised: the `pstack-` prefix was withdrawn); a name collision stops the installer. Japanese docs are created in round R4 under `docs/ja/`; this matrix and the ADRs stay English-only. | [V] (K 2.8, 3) |
| Agent Plugins (and Powers) are not loaded by Crew 0.17.0; a plugin with hooks is invalid. No plugin-style packaging. | [D] (K 2.7) |
| Subagent tool `spawn_run`: `agent`, `model`, `reasoning_effort`, `backend`, `cwd`, `isolate: "worktree"`, `tasks[]`, `silent`, `max_turns`, `keep`; plus `spawn_continue`, `spawn_status`, `spawn_steer`, `spawn_stop`. Results return as completion events. Concurrency ceiling is configurable (shown as 32 here; the effective cap can be lower). No `readonly` parameter. | [V] tool schema in this session |
| Conductor: built-in, decomposes goal into work items, one session per item, checks acceptance per item, decides next round. Work items use `work_brief`/`work_report`; `accept_eval` exists. | loop behavior [D]; tools [V] |
| Scheduling and watching: `cron_add`/`cron_trigger`/`cron_update`, `monitor_start`/`monitor_watch`, `autonudge_stop`. | tools [V]; behavior beyond tool descriptions [?] |
| User questions: `ask_question` blocks until the user answers. | [V] |
| Workflows: Python script orchestrating many agents (`workflow_author`, `workflow_run`). On-disk format unknown. | tools [V]; format [?] |
| Memory/lessons: `learn_add`, `learn_list`, `learn_update`, `learn_remove`; chat history via `search_chat_history`, `get_chat_session`. | tools [V]; transcript file format [?] |
| Hooks: `~/.kiro/crew/hooks.json`, events `AgentSpawn`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `Stop`; file in `~/.kiro/hooks` is not agent-writable. Upstream pstack has no hooks, so none are needed for parity. | [D]; empty `hooks.json` [V] |
| Host tools on this machine: `bun`, `node`, `gh`, `mise`, `java` are on `PATH`. A user's machine may differ. | [V] on this host only |
| Slash-command custom modes (Cursor "custom mode"): no Crew equivalent found. The system prompt of this session mentions that `$skillname` loads a skill explicitly. | `$skillname` [V] observed; any slash-command mechanism [?] |

## 2. Cross-cutting rules for the port

### 2.1 Install layout (follows K section 3, option A)

Skills go to `~/.kiro/crew/skills/pstack/<upstream-name>/` and agents to `~/.kiro/agents/<name>.json`, with a manifest of file hashes and the upstream pin. Upstream names already starting with `principle-` become `pstack-principle-...`. Upstream-internal references such as `../<name>/SKILL.md` and "run the **name** skill" need the prefix applied (C3 substitution, applies to every skill row below). Model config lives in one data file, not in skill bodies (O proposal 8).

### 2.2 Model mapping

Upstream pins Cursor slugs (`claude-opus-5-5-xhigh-fast`, `gemini-4-neon-xhigh`). Kiro Crew agents use `model: "auto"` or a model id [V]; spawn accepts `model`, `reasoning_effort`, `backend` [V]. Rule: installed agents and skills omit slugs (`auto`/inherit). Cross-vendor needs (arena judge, interrogate panel) are expressed as a list of `backend`+`model` candidates in the port's model data file, resolved at run time; spawn refuses an unavailable backend [V schema statement], so the fallback is "same vendor, state it in the report". Which models a given Crew install exposes is [?].

### 2.3 Denylist for derived files

`Task`, `subagent_type`, `AskQuestion`, `run_in_background`, `readonly`, `environment: "cloud"`, `cloud_base_branch`, `.cursor`, `cursor-team-kit`, `pstack-models.mdc`, `/loop`, `agent-transcripts`, `Bugbot` (outside watch-pr policy), Cursor model slugs. The list is `rules/denylist.json` (single source; this section only describes it). A hit in a derived file fails `V-lint` unless the file has a declared override entry that names the token. This includes `/loop`: there is no "unless mapped" exception (ADR-0006).

### 2.4 Orchestration boundary (proposal)

See section 5 (a summary; ADR-0009 is the policy and `adapter/append/runtime.md` is the text).

## 3. Priority rows (P1 to P7)

These come first. Each is a separate row because the whole port is judged on them.

### P1. Poteto Mode (router, worker contract, `poteto-agent`)

| Field | Content |
|---|---|
| Upstream files | `skills/poteto-mode/SKILL.md` (11,238 bytes), `skills/poteto-mode/worker.md`, `agents/poteto-agent.md`. Playbooks are P1a below. |
| Function and duties | Main router. Restates goal, matches task to one of 22 playbooks, copies steps into the todo tool, enforces non-negotiable triggers (architect, swarm, arena, interrogate, unslop, no-comments, benchmark-checklist, ...), autonomy rules ("just do it" for reversible work; pause only for force-push to shared branch, deploy, data deletion, outside messages), subagent defaults and model roles, 24-principle index. `worker.md`: every started agent first reads it; no extra gates, PRs ready not draft, body at most 40 lines with fixed headings. `poteto-agent`: background code-writing subagent whose first duty is to read `poteto-mode/SKILL.md`. |
| Class | `poteto-mode/SKILL.md`: **C3 [rules]+[append]** (runtime and Conductor rule from `adapter/append/runtime.md` appended). `worker-contract` (from `worker.md`): **C3 [split]** (upstream `worker.md` body, adapter-owned frontmatter, helper-cap text appended). `poteto-agent`: **C2+C3**, agent JSON from the adapter template. Activation: documentation only, no code. |
| Port method | Install as `poteto-mode` plus `worker-contract` (worker.md body). Substitutions: `Task` to `spawn_run` using only the parameters verified by schema text (see P2); todolist tool to an inline checklist in the reply (Crew todo tool unknown [?]); `AskQuestion` is already forbidden for workers and maps to `ask_question` only for the lead; model section replaced by pointer to the model data file; "put this file's absolute path in every poteto-agent prompt" becomes "name the skill `worker-contract` in the spawn task". `poteto-agent` becomes agent JSON `poteto-agent` with `model: "auto"`, prompt that loads the worker contract; no `is_background` (Crew spawn runs async by default [D]). `disable-model-invocation` is dropped (no Crew equivalent known [?]) and replaced by the control in ADR-0007: the generated description starts with a neutral opt-in phrase ("Use only when the user names poteto-mode") and an eval checks that an unrelated prompt does not trigger it (ADR-0010). Entry is by naming the skill. Section 5 boundary text is the `[append]`. The worker contract states a hard cap of 3 concurrent helpers by default (0 if the brief says so), depth 1, and `max_turns` on every spawn (ADR-0009 rule 8). |
| Kiro Crew counterpart | Skills [V], agents JSON [V], `spawn_run` with `agent` [V], `kirocrew-worker` as the stock worker [V]. |
| Constraints | (1) No slash command or custom mode known [?]; entry is by naming the skill or by `triggers` (only effective if `skills.max_triggered > 0`, default 0 [D]). (2) Size: 11 KB body fits the always-on limit, but making it always-on competes with Conductor/work-ledger prompts [?]; default on-demand. (3) The `kirocrew-worker` prompt already says to call `work_brief` first; the worker contract must not contradict it (see 5). (4) Cursor "agent mode vs readonly strips MCP" defaults have no equivalent. |
| Verify | `V-lint`, `V-list`, `V-run`: in a Crew chat, name the skill with a "fix a typo" task and check the first reply restates the goal and that a spawned worker's first action cites the contract; a second run with an unrelated prompt must not load the skill (M1); a third checks the helper cap. |
| Status | not-started |
| Evidence | Skill/agent formats [V]; activation [?]; todo tool [?] |

### P1a. Playbooks, all 22 (row group, detail in section 4.1)

Poteto Mode depends on them. See 4.1 for each playbook; priority playbooks are P5 (autopilot), P7 (babysit, shipping), and `feature`/`bug-fix` (P2, P3, P4 users).

### P2. Parallel execution (`swarm`, Task fields, worktree isolation, `poteto-agent` fan-out)

| Field | Content |
|---|---|
| Upstream files | `skills/swarm/SKILL.md`; the "Subagents" section of `poteto-mode/SKILL.md`; `feature.md` "throughput checkpoint"; `arena` Phase A isolation. |
| Function and duties | Spawn all workers in one message with background execution; workers return `PASS`/`ISSUES`/`BLOCKED`; the lead drops results that lack named SHAs/methods and respawns once; a gap is never a pass; each parallel candidate gets its own worktree or `/tmp` path. |
| Class | **C2** for the mechanism (native `spawn_run`), **C3 [rules]** for the skill text. |
| Mapping of Task fields | Encoded only where tool and parameter are verified by schema text [V-schema]: `agent`, `tasks`, `cwd`, `isolate: "worktree"`, `silent`, `max_turns`, `model`, `reasoning_effort`, `backend`, `keep`, and the tools `spawn_continue`/`spawn_status`/`spawn_steer`/`spawn_stop`. Run-time behavior (async default, return fields, worktree contents) is [?]/[D] and is written as a caveat, not a guarantee. `run_in_background: true` to default async [D]; `subagent_type: generalPurpose` to `agent: "kirocrew-worker"` (or omit); `poteto-agent` to `poteto-agent`; `comment-sicko` to `comment-sicko`; `model` to `model`/`reasoning_effort`/`backend` [V]; `environment: "cloud"` to `isolate: "worktree"` with `cwd` (git repo required) [V-schema]; `resume` to `spawn_continue` [V tool] (state kept, unlike upstream's "new agent with pasted result" in the Claude Code map); `file_attachments` to paths in the brief; `readonly: true` has no field, so the brief says "do not edit files" and the lead checks `git status` afterwards (same workaround as upstream's Claude Code map); `cloud_base_branch` to "check out `<b>` first" in the brief. |
| Constraints | Cap of concurrent subagents is adaptive and may be below the nominal ceiling [V schema text]. Worktree isolation: "detached at HEAD; uncommitted changes are not copied" [V schema], so a swarm over uncommitted work starts with a WIP commit on a throwaway branch made by the lead (prose in the playbook; no helper script, ADR-0003). Upstream's interrogate copies uncommitted changes; see P4. Worktree isolation requires `cwd`. Subagents have "full memory injection" [D]; this can leak user memory into worker prompts, so briefs stay self-contained. If a Conductor is active, nested fan-out by a worker multiplies sessions, so the worker contract fixes a cap of 3 concurrent helpers (default; 0 when the brief says so), depth 1, `max_turns` on every `arena`/`interrogate`/`swarm` spawn, and a stop on any free-tier limit the user named (ADR-0009 rule 8; eval in ADR-0010). |
| Alternative | `workflow_author`/`workflow_run` for fan-out/judge pipelines [V tools, format ?]. Not adopted in v1: format unknown. |
| Verify | `V-run`: spawn 3 workers on a tiny partition task, one deliberately omitting the SHA, confirm the lead respawns once and reports a gap. |
| Status | not-started |
| Evidence | spawn params [V]; results behavior [D]; worktree behavior from schema only [V text, not run] |

### P3. Independent review (verifier that did not write the code; `arena` cross-judge)

| Field | Content |
|---|---|
| Upstream files | `playbooks/shipping.md`, `playbooks/autopilot-full.md`, `playbooks/feature.md` (steps), `skills/arena/SKILL.md` (Phase C), swarm verdict. |
| Function and duties | The lead owns design and verdicts; implementation is delegated; only a verdict from an agent that did not write the code counts; arena uses one read-only cross-judge from a different vendor than the parent; verdict is bound to a head SHA (`git patch-id` compare). |
| Class | **C3+C2 [rules]** (text rewrite, native spawn); cross-vendor part **C5** as a guarantee (best effort only). |
| Port method | Verifier = a fresh `spawn_run` (never `spawn_continue` of the author), brief names the head SHA and the intent. Authorship is checked by session id: the port's text says "the verifier session id must differ from the author's". This is prose only; whether `spawn_run` returns a session id is [?] and is on the spike list (ADR-0010). The Conductor's acceptance evaluator (`accept_eval`, runs after `work_report done`) is a second, native independent check on work items [V tool; semantics D]; it does not replace per-PR verifier verdicts, it sits above them. Cross-judge: pick the first available entry of the model data file whose vendor differs; if none, run a same-vendor judge and state "single vendor" in the verdict. |
| Constraints | Whether the host exposes a second vendor depends on installed backends (`spawn_run` lists `claude`, `codex` as example backends [V text]; availability [?]). A verifier cannot be made read-only by tool; trust relies on the brief plus a `git status` check. |
| Verify | `V-run`: author session makes a deliberate bug; verifier session on a different session id must find it; check the report quotes the head SHA. |
| Status | not-started |
| Evidence | tools [V]; vendor availability [?]; evaluator semantics [D] |

### P4. Adversarial review (`interrogate`, `comment-sicko`)

| Field | Content |
|---|---|
| Upstream files | `skills/interrogate/SKILL.md` (no Cursor tokens, but depends on `arena` Phases A, B, F and on the model list), `agents/comment-sicko.md`, `skills/no-comments/SKILL.md`, `references` in arena. |
| Function and duties | Adversaries each try to break a diff in their own worktree (uncommitted changes copied); the lead reruns every claimed finding; only reproduced findings survive; reports, never fixes. Default panel is three runners of different models/vendors. `comment-sicko` is a read-only comment reviewer; `no-comments` spawns it and applies accepted findings. |
| Class | **C3 [rules]** (interrogate, no-comments); `comment-sicko` agent JSON **C3** from the adapter template. No helper script (the former `pstack-snapshot-diff` is dropped, ADR-0003). |
| Port method | Rewrite arena Phase A/B/F spawn steps to `spawn_run` with `isolate: "worktree"`. Because Crew worktrees start at HEAD without uncommitted changes [V-schema], the lead first makes a WIP commit on a throwaway branch (prose) so each adversary's worktree contains the change; no script is shipped. Panel size comes from the model data file; with one vendor available the panel is N runs of that vendor with different reasoning effort, flagged in the report. `comment-sicko` becomes `comment-sicko.json` with a prompt that forbids edits; `readonly` is only prompt-enforced, and `permissions.rules` in the agent JSON may restrict writes [V key, semantics ?]; added to the spike list. |
| Constraints | Rerun discipline needs the adversary to print exact commands; unchanged. No known hard limits beyond P2. Multi-vendor diversity is the point of the skill, so a single-vendor panel is weaker. |
| Verify | `V-run`: plant a boundary bug in a fixture repo with an uncommitted change; panel must find and the lead must rerun it; a bogus finding must be dropped. |
| Status | not-started |
| Evidence | spawn/worktree [V schema]; permissions semantics [?]; vendor availability [?] |

### P5. Autopilot (`autopilot-full`, `autopilot-stack`): prose only

| Field | Content |
|---|---|
| Upstream files | `playbooks/autopilot-full.md`, `playbooks/autopilot-stack.md`, with `shipping.md`, `autonomous-run.md`, `swarm`. |
| Function and duties | One owner per PR, in parallel off trunk. Each owner builds, opens a PR early, runs deslop and no-comments, rebases, proves on the real artifact, babysits to green, merges only after a swarm verdict at the code-ready head. Root layer arms `/loop 1h` to audit stuck owners. `-stack` stops at "verified" without merge. Each owner is a Cursor cloud agent. Forge-enforced approvals are never bypassed. |
| Class | **C3 [rules]+[append]**, prose only. The cloud-agent part is **C5**. No code, no workflow, no cron job is encoded for autopilot, `autonomous-run`, or `babysit` drive mode (ADR-0009 rule 1). |
| Port method | The playbook text tells the lead: "Ask the Conductor to create one work item per PR, with this acceptance template: PR at verified head, checks green, verifier verdict at that head SHA, nothing merged unless the user approved." The acceptance template is a documentation snippet in the playbook, not a mechanism. Hourly audit, loop and merge gating are the Conductor's own responsibilities [D]; the playbook does not arm a second loop. PR status polling is P7 (prose). Cursor-cloud-only steps are dropped with a visible note. `autopilot-stack` is the default text; `autopilot-full` merge text needs an explicit per-run user go. Because this project's policy forbids pushing from the Crew sandbox, the port can verify but not publish; the playbook says so. |
| Kiro Crew counterpart | Conductor [D]; `work_report` and work-item tools [V] (workers cannot create items, only the Conductor can). |
| Constraints | (1) No cloud VM workers. (2) Sandbox may block push and `gh` writes [?]. (3) Durability across Crew restarts is [?]. (4) Whether the Conductor honors an acceptance template written by a skill is [?]. |
| Verify | `V-lint` (denylist; no `cron_add`/`spawn_run` sequence encoded). `V-run` (manual, with a Conductor): ask for two PR items and check that the Conductor's items carry the template; nothing merges. |
| Status | not-started |
| Evidence | Conductor behavior [D]; everything else prose |

### P6. Reflect (`reflect`, plus `correct`, `no-prose`, `automate-me`, `show-me-your-work` log)

| Field | Content |
|---|---|
| Upstream files | `skills/reflect/SKILL.md` (and, as related, `skills/correct`, `skills/no-prose`, `skills/automate-me`, `skills/show-me-your-work`). |
| Function and duties | Explicit-only. Reads the whole transcript, keeps learnings that will hold in six months, routes each to an existing skill the session used, presents Accepted/Rejected/Backlog, waits for approval, then edits. Never edits skills under the plugin cache; edits a copy under `.cursor/skills/` or `~/.cursor/skills/`. Never opens a PR or pushes. |
| Class | **C3+C2 [rules]**, plus `user-rules` **[port-only]** (ADR-0011). |
| Port method | Transcript source: this chat's history via `get_chat_session`/`search_chat_history` [V tools; returned format ?], not a jsonl path. Approval step: `ask_question` [V]. Where learnings go: (a) Crew lessons via `learn_add` for user preferences [V tool; native, preferred for cross-session rules], (b) a user rule written to the single user-override directory `<state>/user-overrides/` (outside Crew-managed directories), which the manifest-owned `user-rules` skill tells the agent to read in addition to the pstack skills (ADR-0011). `reflect` never edits installed `pstack/` files and never creates a second skill directory; the rejected `pstack-<name>.user/` idea would add duplicate names or descriptions to the Crew index. Crew's own `skills.auto_create_from_sessions`/`auto_refine_on_deviation` and pending-approval queue [V config keys] overlap; the port skill must say "leave Crew auto-refine alone"; whether Crew rewrites or archives installed skills is a spike item and the installer reports it (ADR-0011). |
| Constraints | Crew memory writes may be consolidated or capped (lessons max 50 [D]), so rules that must survive go into a skill edit, not only a lesson. Upstream's rule "never edit the plugin copy" maps to the manifest rule. `agent-transcripts` path text is dropped. |
| Verify | `V-run`: give a session one correction; run reflect; confirm no file changed before approval, then exactly one `learn_add` or one file in `user-overrides/` after approval, and no change under `pstack/` skill directories. |
| Status | not-started |
| Evidence | tools [V]; transcript format [?]; `user-rules` reading the directory [?] until tested |

### P7. PR monitoring (`babysit`, `shipping`, `opening-a-pr`, `bugbot-triage`; `watch-pr` deferred)

| Field | Content |
|---|---|
| Upstream files | `skills/poteto-mode/scripts/watch-pr/` (12 files), `scripts/bootstrap.ts`, `scripts/package.json`, `scripts/bun.lock`, `playbooks/babysit.md`, `playbooks/shipping.md`, `playbooks/opening-a-pr.md`, `references/bugbot-triage.md`. |
| Function and duties | `watch-pr`: GitHub-only status watcher over `gh`. `bootstrap.ts`: one-time `bun install`. `babysit`: modes `drive`/`threads-only`/`check`; order conflicts, threads, CI; never rebase/retarget/force-push; one fresh build for a flake; reply via `gh api` JSON payload, never shell built from comment text; owner approval is a wait. `shipping`: per-PR verifier, land verified run bottom-up, `patch-id` compare, read PR back after merge. `bugbot-triage`: Bugbot comment triage. |
| Class | `watch-pr/*`, `bootstrap.ts`, `package.json`, `bun.lock`: **C5-deferred** (ADR-0003, ADR-0015; excluded by `exclude.json`). PR monitoring: **C4 [append]**, port-authored prose in `adapter/append/` that tells the agent to call `gh pr view --json ...` and `gh pr checks --json ...` and to schedule re-checks with `cron_add` or `monitor_start`/`monitor_watch`; no code. `babysit`, `shipping`, `opening-a-pr`, `bugbot-triage`: **C3 [rules]**; `babysit` drive mode is prose that asks the Conductor (P5, ADR-0009 rule 1). `bugbot-triage` is renamed to review-bot comments because Cursor Bugbot may be absent. |
| Kiro Crew counterpart | `cron_add`/`cron_trigger`/`monitor_*` and `send_notification` [V-schema]; `gh` on the user's machine [?]. Behavior of cron/monitor for polling is [?] and is on the spike list. |
| Constraints | (1) No Bun dependency is introduced. (2) `watch-pr` features not reproduced by the prose: queued stacks (`--queued-stack`), bot-reviewer policy list, rendered status. (3) Sandbox may deny `gh` writes and push [?]. (4) GitHub only. (5) `origin` CLI branches are dropped (C5). (6) The prose never builds a shell command from comment text; replies use a JSON payload file. |
| Verify | `V-lint` (no script files shipped; denylist). `V-run`: against a public PR, the agent reads status through `gh`, a `cron_add` or `monitor_*` job fires and notifies once on a state change (the spike decides whether this passes). |
| Status | not-started |
| Evidence | tools [V-schema]; cron/monitor semantics [?]; upstream `watch-pr` behavior from U (not run) |

## 4. Full component matrix

Generic columns for groups: the "Verify" column gives only what is specific beyond `V-lint` + `V-list` (skills) or `V-lint` (agents).

### 4.1 Playbooks (22 files in `skills/poteto-mode/playbooks/`)

Each playbook begins with an "You own X" line and its steps are copied into a todo list by Poteto Mode. All are prose. Port: install under `poteto-mode/playbooks/` (kept as sub-files of the router skill, as upstream does) so the file reads stay relative. Evidence of Crew support for `references/` subfolders in skills: [V] (K 2.2).

| Playbook | Upstream duty | Class | Port notes and Crew counterpart | Constraints | Verify |
|---|---|---|---|---|---|
| `investigation` | Find out; produce findings, no change | C1 | Pure reasoning; light Task wording | none known | `V-run` smoke |
| `bug-fix` | Reproduce, confirm mechanism, fix root cause; invokes `interrogate` and `/loop` | C3 | `/loop` step becomes prose (re-check by hand or ask the Conductor); `control-*` and `deslop` references dropped or replaced | none encoded | `V-diff` |
| `perf-issue` | Measure, explain the number, fix | C3 | Subagent wording; uses `benchmark-checklist` | none beyond P2 | `V-diff` |
| `hillclimb` | Iterative metric improvement | C3 | Subagent/model wording | needs a measurable metric | `V-diff` |
| `runtime-forensics` | Debug live runtime behavior | C3 | Subagent wording | tools of target app | `V-diff` |
| `trace-forensics` | Debug from traces/logs | C3 | Subagent wording | none | `V-diff` |
| `feature` | Own design; plan, review, verify; arena mandatory when shapes differ; throughput checkpoint; interrogate if contested | C3 | Task/arena/interrogate mapping from P2 to P4 | arena needs worktrees and multi-model (P3) | `V-run` |
| `refactoring` | Behavior-preserving change | C3 | Subagent wording | none | `V-diff` |
| `prototype` | Settle a fork by running something | C1 | Prose | none | `V-run` smoke |
| `visual-parity` | Match a visual reference; uses `/loop` | C3+C5 | `/loop` step becomes prose; visual diff tools (`control-ui`) not shipped | needs a UI driver; Crew has `browser` tool [V tool list; fitness ?] | `V-run` |
| `authoring-a-skill` | Write a skill | C3 | Replace Cursor `/create-skill` with Crew skill layout and `skills` rules (frontmatter `name`, `description`, `triggers`, `always`) | Crew approval flow for skills [D] | `V-diff` |
| `eval` | Evaluate agent behavior from transcripts | C3 | Transcript source mapped as in P6 | transcript format [?] | `V-run` |
| `babysit` | See P7 | C3 | P7 | P7 | P7 |
| `shipping` | See P7 and P3 | C3 | P7 | P7 | P7 |
| `autonomous-run` | Exit predicate, loop iterations, `show-me-your-work` row per iteration | C3 [rules]+[append], prose only | Procedure tells the lead to ask the Conductor to schedule iterations (ADR-0009 rule 1); no `cron_add` sequence encoded; the TSV row is appended by hand (no `log.sh`) | unattended runs need approval settings [?] | `V-lint` |
| `autopilot-full` | See P5 | C3, prose only [append] | P5 | P5 | P5 |
| `autopilot-stack` | See P5 | C3, prose only [append] | P5 | P5 | P5 |
| `session-pickup` | Resume from a trail written by `pause-safely`; reads transcripts | C3 | Chat-history tools [V]; or the trail file only | transcript format [?] | `V-run` |
| `pause-safely` | Write a resumable trail | C1 | Prose; path text only | none | `V-diff` |
| `multi-phase-plan` | Phased plan | C1 | Prose | none | `V-diff` |
| `worktree-cleanup` | Use `worktree-audit.sh`; delete only on proof | C3 [rules] with the audit step rewritten as prose (`git worktree list` plus `git status` checks); `worktree-audit.sh` itself is C5-deferred | Cursor path `.cursor/worktrees/...` dropped; Crew worktree location [?] | location of Crew worktrees unknown | `V-run` read-only audit |
| `opening-a-pr` | Title/body rules, `/deslop` | C3 | `deslop` replaced by `unslop` plus `no-comments` (see 4.3) | push may be blocked by policy | `V-diff` |

All 22 statuses: not-started. Class assignments for 12 of the 22 playbooks (section 9) are from title-line reading or token greps only. **Round 2 work item "full read": read all 22 playbooks in full before any is marked C1**, since a C1 assignment skips the Cursor-token rules and the denylist would catch a miss only at lint time.

### 4.2 Agents (2)

| Component | Upstream function | Class | Port method | Kiro Crew counterpart | Constraints | Verify | Status |
|---|---|---|---|---|---|---|---|
| `agents/poteto-agent.md` | Code-writing background subagent; first duty: read poteto-mode skill | C2+C3 [rules] (generated from the adapter agent template) | Agent JSON `poteto-agent.json`, `model: "auto"`, prompt = worker contract pointer. Do not use name `kirocrew-*` | `~/.kiro/agents` JSON [V] | Whether Crew loads non-`kirocrew*` agent JSON from `~/.kiro/agents/` is [?] and is the first spike item; fallback is `spawn_run` with an inline prompt from a skill. Name collision handled by `kirocrew agent pin` [D] | `kirocrew agent validate`; `V-run` spawn | generated (parity) |
| `agents/comment-sicko.md` | Read-only comment reviewer | C3 [rules] (adapter agent template) | `comment-sicko.json`; read-only by prompt; try `permissions.rules` [V key] | same | no enforced read-only [?] | validate; `V-run` on a file with narration comments | generated (parity) |

### 4.3 Skills (60), by group

Every row: install as `pstack/<name>`; default load mode on-demand; `disable-model-invocation: true` (set upstream on `poteto-mode` and `statechart`) dropped, with the neutral-description control of ADR-0007 [? Crew semantics]; Cursor-token grep counts (from the shallow clone, case-insensitive match of subagent/Task/AskQuestion/todolist/cursor//loop/run_in_background/pstack-models/transcript) are given where nonzero, as evidence for the class.

#### 4.3.1 Principles (24 skills): C1

All 24 `principle-*` skills. Grep: 22 have zero Cursor tokens; `principle-guard-the-context-window` and `principle-build-the-lever` each mention "subagents" generically in a sentence (no Cursor API), so still C1 (`subagent` is a generic word, mapped to Crew subagents [D]).

| Skills | Function | Port | Crew counterpart | Constraints | Verify | Status |
|---|---|---|---|---|---|---|
| principle-laziness-protocol, foundational-thinking, redesign-from-first-principles, attack-the-premise, subtract-before-you-add, minimize-reader-load, outcome-oriented-execution, experience-first, exhaust-the-design-space, build-the-lever | Core principles (10) | Copy; prefix | Skills on-demand [V format] | Index budget: 24 + 36 + 2 skills' name/description lines must fit 24,750 chars together with Crew's own 39+ skills; measure [?] | `V-list`; index-size check | not-started |
| principle-model-the-domain, boundary-discipline, type-system-discipline, make-operations-idempotent, migrate-callers-then-delete-legacy-apis, separate-before-serializing-shared-state | Architecture (6) | same | same | same | same | not-started |
| principle-prove-it-works, fix-root-causes, sequence-verifiable-units, test-behavior-not-implementation, explain-the-number | Verification (5) | same | same | same | same | not-started |
| principle-guard-the-context-window, never-block-on-the-human | Delegation (2) | same | `never-block-on-the-human` conflicts with Crew rule "ask only for (a) to (e)" only in wording; compatible | see 5 | same | not-started |
| principle-encode-lessons-in-structure | Meta (1) | same | Crew hooks.json is a structure option [D] | none | same | not-started |

Risk: the Poteto Mode rule "cite only principles whose leaf SKILL.md you read this session" needs the leaf to be loadable by name; verified by `V-run`.

#### 4.3.2 Entry, setup and routing (5 skills)

| Skill | Function | Class | Port method | Crew counterpart | Constraints | Verify | Status |
|---|---|---|---|---|---|---|---|
| `poteto-mode` | P1 | C3 [rules]+[append]; `worker-contract` [split] | P1 | P1 | P1 | P1 | generated (MVP-B, V-diff only) |
| `poteto-help` | Guide to skills/playbooks; `references/recipes.md`, `references/prompting.md` (14 Cursor-token hits: `/loop`, cloud, `cursor-team-kit`) | C3 | Substitutions; recipes that use cloud agents are marked unavailable | skills | recipes with cloud agents become C5 | `V-diff` | generated (MVP-B, V-diff only) |
| `setup-pstack` | Detect models, ask budget, write always-applied `pstack-models.mdc` (fork upstream even in orca-pstack) | C4 [port-only]; it writes only the port's own model data file and never `config.json` or Crew config (ADR-0007) | Rewrite as Crew setup: detect available models (spawn `backend`/`model` list [?]), ask budget via `ask_question` [V], write the port's model data file under the port's own dir (not `config.json`, which agents cannot write [V]); optionally propose `kirocrew config set --local` lines for the user to run [D] | Crew has `agent.role_models` for subagent roles [D]; use that instead of an mdc rule | Model enumeration API unknown [?]; the 24,750 always-on limit | `V-run` | generated (parity: `setup-pstack` writes `~/.kiro/steering/pstack/models.md`) |
| `figure-it-out` | Design an auditable playbook when none fits | C3 | Task/model wording | Workflows could host the result [?] | none | `V-diff` | generated (MVP-B, V-diff only) |
| `automate-me` | Mine transcripts to draft a personal `<name>-mode` skill; 10 Cursor-token hits | C3+C2 | Transcript source = chat-history tools [V]; output = Crew skill, proposed through Crew's pending-skill approval [D] | Crew `skills.auto_create_from_sessions` overlaps [V key] | transcript format [?] | `V-run` | generated (MVP-B, V-diff only) |

#### 4.3.3 Multi-agent orchestration (3 skills)

| Skill | Class | Row | Status |
|---|---|---|---|
| `swarm` | C3+C2 | P2 | generated (MVP-B, V-diff only) |
| `arena` | C3 | P3 (cross-judge) and P4 (phases reused); `environment: "cloud"` runners map to worktree isolation | generated (MVP-B, V-diff only) |
| `interrogate` | C3+C4 | P4 | generated (MVP-B, V-diff only) |

#### 4.3.4 Understanding and communication (12 skills)

| Skills | Function | Class | Port / Crew counterpart / constraints | Verify | Status |
|---|---|---|---|---|---|
| `how`, `why`, `teach` | Code walkthroughs; design rationale from commits/PRs; both woven. `how` has a subagent mention | C1 (`why`, `teach`), C3 (`how`) | Needs git and `gh` for `why`. Name clash: the skill catalogue of this session already lists `how`, `why`, `teach`, `recall`, `ketchup`, etc. as available skills [V observed in the session's catalogue], so the `pstack-` prefix is required to avoid duplicates; descriptions still compete in the index, so `doctor` warns on near-duplicate descriptions (ADR-0007, ADR-0011) | `V-list` for name clash | generated (MVP-B, V-diff only) |
| `recall` | Rebuild context from own chat history (6 hits, `agent-transcripts`) | C3+C2 | Chat-history tools [V]; Crew memory recall (`memory_recall`) [V tool] | `V-run` | generated (MVP-B, V-diff only) |
| `ketchup` | Catch-up on this chat (2 hits) | C3 | Same chat-history source | `V-run` | generated (MVP-B, V-diff only) |
| `ketchup-video` | `/ketchup` as a subtitled video (needs a renderer outside the repo) | C3 [override] | Full replacement (`adapter/overrides/ketchup-video/SKILL.md`): checks for `ffmpeg` and a slide source first, delivers with `file_send`; falls back to `ketchup` text when the check fails (ADR-0015 amendment). Not run end to end | `V-diff` | generated (override; not run end to end) |
| `bro`, `in-your-own-words`, `sharpen`, `reframe` | Plain restatements, prompt sharpening, expert-term teaching | C1 | Prose, no Cursor tokens | `V-list` | not-started |
| `unslop`, `technical-writing` | Prose cleanup; layered writing standard | C1 | Prose. `unslop` also replaces `/deslop` in 4.1 `opening-a-pr` (see decision D3) | `V-list` | not-started |

#### 4.3.5 Design and build (6 skills)

| Skills | Function | Class | Port / constraints | Verify | Status |
|---|---|---|---|---|---|
| `architect`, `tdd`, `blast-radius`, `benchmark-checklist` | Types before code; TDD; find breakage outside a diff; vet a perf number | C1 | Prose; no Cursor tokens | `V-list` | not-started |
| `typescript-best-practices` (+ `references/patterns.md`) | TS typing guidance; 3 Cursor-token hits (reviewer grep) | C1 provisional | Read the 3 hits in the full-read work item; becomes C3 if any is a Cursor mechanism | `V-lint` | not-started |
| `no-comments` | Spawns `comment-sicko`, applies accepted findings | C3 | P4 | `V-run` | generated (MVP-B, V-diff only) |

#### 4.3.6 Verification and proof (5 skills)

| Skills | Function | Class | Port / Crew counterpart / constraints | Verify | Status |
|---|---|---|---|---|---|
| `create-verification-skill` (+`references/feature-map-example/` 3 files) | Generates a project-local skill that drives the app as a user does (4 hits) | C3 | Output location becomes `<proj>/.kiro/skills/` (needs folder trust [D]) | `V-run` on a sample app | generated (MVP-B, V-diff only) |
| `maintain-verification-skill` | Periodic honesty pass over that skill | C3 | Parallel readers via P2 | `V-run` | generated (MVP-B, V-diff only) |
| `create-formal-verification-skill`, `maintain-formal-verification-skill` | Same for formal verification | C3 [rules]+[append] | Prose needs the `statechart` toolchain, which v1 does not ship; an appended note says "requires statechart, not available in this port" so the skills are usable only for the text steps (ADR-0006 append) | `V-lint` | generated (MVP-B, V-diff only) |
| `statechart` (`SKILL.md`, `references/render.md`, scripts) | TLA+/TLC and Lean 4 checker to Mermaid | C3 [override]; scripts by allowlist (ADR-0015 Accepted: `rules/scripts-allow.json`, blob-pinned; the 443 test fixtures and dev manifests stay excluded) | First TLA+ run installs TLC and Java via `mise` and needs network; Lean pinned `v4.34.1`; runs on Node 22.18+/Bun/Deno [U]. The skill states this; the installer runs nothing. Decision D5 is reversed by the owner's full-parity instruction | `V-diff` | generated (override; scripts shipped by allowlist; not run) |

#### 4.3.7 Process and learning (5 skills)

| Skills | Function | Class | Port / Crew counterpart / constraints | Verify | Status |
|---|---|---|---|---|---|
| `reflect` | P6 | C3+C2 [rules]+[append] | P6 | P6 | generated (MVP-B, V-diff only) |
| `correct` | Find repeated agent mistakes and make them impossible by structure first | C1 | Crew structure options: hooks.json [D], lessons [V tool]; text unchanged | `V-list` | not-started |
| `no-prose` | Replace unstructured agent-facing prose with code/lint (3 hits) | C3 | Same | `V-diff` | generated (MVP-B, V-diff only) |
| `show-me-your-work` (+`references/decision-log-template.tsv`; `scripts/log.sh` not shipped) | TSV decision log | C3 [override]; `log.sh` and the template by allowlist | Shipped by allowlist (ADR-0015 Accepted). The override rewrites the transcript audit to `get_chat_session` and the script call to `bash <skill dir>/scripts/log.sh` | `V-diff` | generated (override; `log.sh` shipped by allowlist; not run) |
| `make-bot-ui` | Build a UI that wakes a bot over a webhook (Cursor Automations) | C5 | Depends on Cursor Automations endpoints (`api2.cursor.sh`); no verified Crew webhook trigger [?] | none | not-started |

Skill count check for 4.3: principles 24 + entry/setup 5 (`poteto-mode`, `poteto-help`, `setup-pstack`, `figure-it-out`, `automate-me`) + orchestration 3 + understanding 12 (`how`, `why`, `teach`, `recall`, `ketchup`, `ketchup-video`, `bro`, `in-your-own-words`, `sharpen`, `reframe`, `unslop`, `technical-writing`) + design 6 (`architect`, `tdd`, `blast-radius`, `benchmark-checklist`, `typescript-best-practices`, `no-comments`) + verification 5 + process 5 = 60. Matches the 60 skill directories.

### 4.4 Other upstream components

| Component | Function | Class | Port method / Crew counterpart / constraints | Verify | Status |
|---|---|---|---|---|---|
| `skills/poteto-mode/scripts/worktree-audit.sh` | Read-only audit of worktrees (size, merged, uncommitted, PR state) | **Shipped (parity)** | Port-authored `worktree-audit.sh`, pinned to the upstream blob, replaces the upstream script (ADR-0015 Accepted). The upstream script read Cursor transcripts; the port drops that lookup and adds a CREW column for `isolate: "worktree"` directories | n/a | shipped (port-authored, pinned to the upstream blob; run read-only once) |
| `skills/poteto-mode/scripts/watch-pr/*`, `bootstrap.ts`, `package.json`, `bun.lock` | P7 | **Shipped (parity)** | P7: shipped by allowlist (`rules/scripts-allow.json`, ADR-0015 Accepted); runs `bun install --frozen-lockfile` on first launch | n/a | shipped by allowlist (not run) |
| `skills/poteto-mode/references/bugbot-triage.md` | Bugbot triage | C3 | P7 | `V-diff` | not-started |
| `.cursor-plugin/plugin.json`, `plugin.json` | Cursor and generic plugin manifests | C5 | Crew does not load plugins [D, 0.17.0]; replaced by the port's own installer manifest (hash list + pin) | n/a | not-started |
| `LICENSE` | MIT, (c) 2026 Lauren Tan | C1 [port-only] (generator copies the locked bytes into `generated/licenses/`, ADR-0014) | Ship verbatim in the install and a NOTICE table with the pinned SHA (O proposal 6). O notes orca-pstack excludes it from sync and GitHub API shows no license; the file itself is MIT per U | check file present in install | not-started |
| `README.md`, `.gitignore`, `assets/logo.png` | Docs, ignore rules, logo | C5 (not installed) | Keep upstream README out of the install; link to the pinned upstream; logo not copied (no need) | n/a | not-started |
| `automations/benny/` (12 files) | Slack triage + reproduce-and-fix automations, Cursor Automations | C5 | Cursor-only (Automations, Slack, "control adapter"). Upstream says skip with a one-line note. Reconsider only via Crew bots/schedules [D] as a separate project | n/a | not-started |
| `docs/guide/` (11 md, 6 images) | User guide chapters | C5 for install; C1 as reference | Not installed into Crew. Keep the chapters in the repo as upstream reference only; port-specific guide is written separately | n/a | not-started |
| `docs/harness/claude-code.md` | Upstream's Cursor to Claude Code mapping | C1 as design input | Template for `docs/harness/kiro-crew.md` (C4, port-authored); not installed | n/a | not-started |

Port-only components with no upstream (C4 [port-only] or tooling): installer (`install`/`update`/`pin`/`status`/`doctor`/`uninstall`/`rollback`, manifest, hash check), sync tooling (`upstream/lock.json`, `rules/*.json`, 3-way `sync`, `generate --check`), model data file, `user-rules` skill, `pstack-doctor` notes, license notices. The earlier snapshot-diff helper and optional `hooks.json` entries are dropped. Design proposals are in O section 3; they are not rows of this matrix because upstream has no counterpart.

## 5. Responsibility boundary: Poteto Mode versus Conductor (proposal)

Problem: Poteto Mode tells the lead to decompose, fan out, verify and sometimes babysit. The Crew Conductor already decomposes a goal into work items, starts a session per item, checks acceptance and chooses the next round [D]. If both act, there are two decomposition layers, two retry policies, and nested fan-out (a worker that obeys `swarm` inside a work item that the Conductor already split).

Proposal, by layer:

| Concern | Owner | Rule |
|---|---|---|
| Goal split into items, round control, retry/follow-up, acceptance of an item | **Conductor** | Poteto Mode never creates work items, never judges a round, never re-dispatches an item. |
| How one item is done: playbook choice, principles, writing style, verification inside the item | **Poteto Mode**, inside the worker session | Applies to each worker session. The worker contract (P1) is loaded by the kickoff text. |
| Fan-out inside an item (`swarm`, `arena`, `interrogate`) | **Poteto Mode**, but only when the item's acceptance asks for it or the playbook marks it mandatory | Max depth 1, default cap of 3 concurrent helpers (0 if the brief says so), `max_turns` on every spawn (ADR-0009 rule 8). |
| Verification of an item | **Poteto Mode** produces a verdict from a session that did not write the code; **Conductor's `accept_eval`** then judges the acceptance bar | Two independent checks; neither replaces the other. A verifier's report is evidence in `work_report` artifacts. |
| Reporting | `work_report` (Crew protocol) | The worker contract's "PR body at most 40 lines" applies to PR text only; status goes through `work_report`. Precedence (ADR-0009 rule 4, one wording): Crew approvals and sandbox win over everything; the `kirocrew-worker` prompt and the item's acceptance win over the pstack contract; the pstack contract wins over upstream playbook text. |
| Autonomy | The pstack rule "never ask, make undoable choices" aligns with Crew's "ask only for (a) to (e)" | Both permit stopping for deploy, deleted data, shared-branch force-push, outside messages; the Crew rule list is canonical. |
| Playbooks that are themselves orchestration (`autopilot-full`, `autopilot-stack`, `autonomous-run`, `babysit` drive mode) | **Conductor owns the loop**; the playbook is prose that asks the Conductor for items and gives an acceptance template (P5) | Do not arm a second loop (`cron_add`) for what the Conductor already monitors, except PR status polling (P7, prose), which is external state. |
| No Conductor active (plain chat) | Poteto Mode acts as the lead for the whole task | Same rules, with the lead's own `spawn_run` calls. |

Detection rule for the port text: a session that has a `work_brief` (bound item) is a worker under a Conductor; one where `work_brief` answers `not_bound` is a plain chat. This reuses the Crew rule in the `kirocrew-worker` prompt ("If `work_brief` answers `not_bound`, no conductor dispatched you") and needs no new mechanism. Verify by `V-run` both modes.

Section 5 is a summary of ADR-0009, which is the policy; the text itself lives in `adapter/append/runtime.md`. Do not edit the rules here without editing the ADR.

Open point: whether the Conductor can inject the `worker-contract` into every worker kickoff automatically is [?]; otherwise Conductor kickoff text must name the skill. A `UserPromptSubmit`/`AgentSpawn` hook with the "load Skills" action [D] is a candidate but hooks stay opt-in.

## 6. Decisions needed (recommendations)

| ID | Question | Recommendation |
|---|---|---|
| D1 | Pin upstream at `3f7f415` (tree) or `aa9d1df` (last pstack change)? | **Decided (ADR-0004):** lock `commit` = tree commit `3f7f415a493a0d5d42c8a178469f0146e8e7f6a1`; keep `last_pstack_commit` = `aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb` as a separate field that watch compares against |
| D2 | Model enumeration for the data file | Default `auto`; add explicit lists only after a spike on what `spawn_run` accepts |
| D3 | Replacement for `cursor-team-kit` `deslop`, `control-ui`, `control-cli` | `deslop` becomes `unslop` + `no-comments`; `control-*` dropped (C5) unless a Crew `browser` flow is specified later |
| D4 | Slash/custom mode | Name-based entry plus doc line telling users to say "use poteto-mode"; revisit if Crew exposes custom modes |
| D5 | Ship `statechart`? | **Decided (revised):** yes. Shipped with a `SKILL.md` override and the runtime scripts by allowlist (ADR-0015 Accepted); the skill asks before running because it needs Bun or a recent Node and downloads Java and `tla2tools.jar` for TLA+ |

## 7. Completeness proof: every upstream file is in a row

Upstream tree at `3f7f415`, counted by `git ls-files` in `pstack/`: **643 files**.

| Area | Files | Where in this document |
|---|---:|---|
| Root: `.gitignore`, `LICENSE`, `README.md`, `plugin.json`, `.cursor-plugin/plugin.json`, `assets/logo.png` | 6 | 4.4 (rows for manifests, LICENSE, README/.gitignore/logo) |
| `agents/` | 2 | 4.2 |
| `automations/benny/` (FOR_AGENTS.md, README.md, 3 templates, `setup-benny`, `triage-issue-reports` + 1 reference, `reproduce-and-fix-issues` + 3 references) | 12 | 4.4 |
| `docs/guide/` (README + 01 to 10 = 11 md, 6 images) | 17 | 4.4 |
| `docs/harness/claude-code.md` | 1 | 4.4 |
| `skills/*/SKILL.md` (one per skill) | 60 | 4.3.1 to 4.3.7 (counted in 4.3 check) |
| `skills/poteto-mode/` except SKILL.md: `worker.md` (1), `playbooks/` (22), `references/bugbot-triage.md` (1), `scripts/` `bootstrap.ts`, `bun.lock`, `package.json`, `worktree-audit.sh` (4), `scripts/watch-pr/` (12) | 40 | P1 (worker.md), 4.1 (22), P7 and 4.4 (bugbot-triage, bootstrap files, watch-pr), 4.4 (worktree-audit.sh) |
| `skills/create-verification-skill/` extras (`references/feature-map-example/` 3) | 3 | 4.3.6 |
| `skills/poteto-help/` extras (`references/prompting.md`, `recipes.md`) | 2 | 4.3.2 |
| `skills/show-me-your-work/` extras (`decision-log-template.tsv`, `log.sh`) | 2 | 4.3.7 |
| `skills/typescript-best-practices/references/patterns.md` | 1 | 4.3.5 |
| `skills/statechart/` extras: 54 non-test files (`references/render.md`, `scripts/` backends, frontends, `lean/`, `ir.ts`, `janitor.ts`, `kill.ts`, ...) + 443 files under `scripts/test/` | 497 | 4.3.6 (`statechart` row) |
| **Total** | **643** | 6 + 2 + 12 + 17 + 1 + 60 + 40 + 3 + 2 + 2 + 1 + 497 = 643 |

Cross-check: `skills/` holds 605 files = 60 + 40 + 3 + 2 + 2 + 1 + 497, and 605 + 38 non-skill files = 643. Per-skill counts (files per directory with more than one file): `create-verification-skill` 4, `poteto-help` 3, `poteto-mode` 41, `show-me-your-work` 3, `statechart` 498, `typescript-best-practices` 2; every other skill directory has exactly 1 file.

Counts to the matrix: 22 playbooks (4.1), 2 agents (4.2), 60 skills (4.3), `watch-pr` (P7).

## 8. Class totals (by component, current assignment)

| Class | Components |
|---|---|
| C1 | 24 principles; `why`, `teach`, `bro`, `in-your-own-words`, `sharpen`, `reframe`, `unslop`, `technical-writing`, `architect`, `tdd`, `blast-radius`, `benchmark-checklist`, `correct`; `typescript-best-practices` (provisional); playbooks `investigation`, `prototype`, `pause-safely`, `multi-phase-plan` (provisional until the full read); `LICENSE` [port-only copy] |
| C2 (dominant) | none dominant alone; used as part of `swarm`, P3, `recall`, `reflect`, `poteto-agent` |
| C3 | `poteto-mode` [rules]+[append], `worker-contract` [split], `poteto-help`, `figure-it-out`, `automate-me`, `arena`, `interrogate`, `how`, `ketchup`, `no-comments`, `create-verification-skill`, `maintain-verification-skill`, `create/maintain-formal-verification-skill`, `no-prose`, `show-me-your-work`, `swarm`, `reflect`, `recall`, 14+ playbooks, `comment-sicko`, `poteto-agent`, `bugbot-triage`, `babysit`/`shipping`/`opening-a-pr`, `autopilot-full`, `autopilot-stack`, `autonomous-run` (prose only) |
| C4 | `setup-pstack` [port-only], PR monitoring prose [append], `user-rules` [port-only], installer/sync/model data file |
| C5 | `make-bot-ui`, `automations/benny`, manifests, `docs/guide` (install), README/logo/.gitignore, cloud-agent steps, `control-ui`/`control-cli`, Cursor `/autopilot` |
| Shipped by allowlist (formerly C5-deferred) | `watch-pr/*`, `bootstrap.ts`, `package.json`, `bun.lock`, `worktree-audit.sh` (port-authored), `show-me-your-work/scripts/log.sh`, `statechart` runtime scripts (ADR-0015 Accepted) |

Priority order for implementation (from the brief): P1, P2, P3, P4, P5, P6, P7, then the rest.

## 9. What was not verified

- No Kiro Crew feature was exercised. Every [V] mark is either a file/key seen on disk in K or a tool visible in this worker session; behavior is not tested.
- Playbooks `hillclimb`, `eval`, `visual-parity`, `runtime-forensics`, `trace-forensics`, `perf-issue`, `prototype`, `refactoring`, `multi-phase-plan`, `worktree-cleanup`, `authoring-a-skill`, `investigation` were classified from titles and Cursor-token greps, not read in full (same gap as U).
- Skill classes C1 versus C3 rest on a token grep plus U; a few skills may name Cursor tools in sentences the grep pattern did not cover.
- `inject_on_trigger`, `skills.extra_paths`, agent templates, workflow script format, and slash-command modes are unknown ([?]).
- Items on the Round 2 spike list (ADR-0010) that decide several rows: agent JSON discovery, skill selection by description, any `disable-model-invocation` equivalent, whether Crew rewrites or archives installed skills, `spawn_run` return fields, `cron_add`/`monitor_*` polling semantics.
- Ownership suffixes ([rules], [append], [split], [port-only]) are assigned from this review round; `split` anchors need the full read of `worker.md` and `poteto-mode/SKILL.md` first.
