# Kiro Crew native features and install surface

Research date: 2026-12-28 (JST). Crew version on the research host: not recorded (docs pages updated Dec 2026; desktop app at `/Applications/KiroCrew.app`).
Scope: what Kiro Crew actually provides, so the Pstack port maps onto native features instead of inventing them.

## 0. Repository state (summary)

`kiro-crew-pstack` is a scaffold (`README.md`: "Scaffold only. No working Kiro Crew integration yet").
- `docs/design.md`: 5-step plan (detect upstream `cursor/plugins` `pstack` changes via read-only GitHub API, pin revision, generate Kiro Crew artifacts with deterministic adapters, validate, propose for review). Conductor owns execution coordination; Poteto Mode selects playbooks. States "Confirm native capabilities before mapping".
- `.github/workflows/upstream-watch.yml`: daily 02:17 UTC cron + manual dispatch, `contents: read`, only reads the latest upstream commit SHA via `gh api` and writes it to the step summary. No download or execution of upstream code.
- `SECURITY.md`, `LICENSE` present.

## 1. Evidence legend

- **[V] Verified**: observed on this machine (read-only), or a doc statement that matches what was observed.
- **[D] Docs only (unverified)**: stated on official pages, not exercised here.
- **[?] Unknown**: not found in docs or on disk.

Sources (all fetched 2026-12-28):
- https://kiro.dev/crew/ (marketing page)
- https://kiro.dev/docs/crew/ , `/installation/`, `/configuration/`, `/capabilities/skills/`, `/capabilities/agents/`, `/capabilities/agent-templates/`, `/capabilities/hooks/`, `/capabilities/steering/`, `/features/subagents/`, `/features/workflows/`, `/features/memory/`, `/features/agent-backends/`, `/bots/how-bots-work/`, `/bots/manage-bots/`, `/interfaces/cli-reference/` (all under `https://kiro.dev/docs/crew/`)
- Local: `~/.kiro/crew/`, `~/.kiro/agents/`, `~/.kiro/skills/`, `~/.kiro/hooks/`, `~/.kiro/steering/` (structure and non-secret fields only; `~/.aws`, `.env` and credentials were not read).
- The public GitHub repo URL guessed (`github.com/kirodotdev/kiro-crew`) returned 404. The marketing page says Crew is open source, but this research did not locate the source repo. **[?]**

## 2. Native features

### 2.1 Conductor

- **[D]** Conductor mode: a toggle on a chat session. The chat agent still talks to the user and coordinates worker agents running in background sessions toward one shared goal (kiro.dev/crew/). The built-in conductor decomposes the goal into work items, starts a session per item, checks acceptance criteria per completed session, and decides the next round (retry, follow-up, finish). It runs on a monitoring loop that survives tab close (`/features/workflows/`).
- **[D]** `session_send` delivers a message into another session as its next turn; it is the primitive under the conductor.
- **[V]** Local agent files exist for this: `~/.kiro/agents/kirocrew-conductor.json`, `kirocrew-ledger-conductor.json`, `kirocrew-pipeline-conductor.json`, `kirocrew-security-conductor.json`, `kirocrew-worker.json`, `kirocrew-team-lead.json`, `kirocrew-research.json`, `kirocrew-heartbeat.json`, etc. Matching skills in `~/.kiro/crew/skills/` (`goal-conductor`, `goal-ledger-conductor`, `pipeline-conductor`, `security-conductor`, `team-lead`). This session itself was dispatched through a work ledger (`work_brief`/`work_report` tools, `~/.kiro/crew/work-ledger`, not readable from the sandbox).
- Implication: Pstack must not build its own orchestrator; it should supply playbooks/skills that the conductor can follow.

### 2.2 Skills

- **[D]** Markdown files that teach a capability. Live skills directory: `~/.kiro/crew/skills/<name>/SKILL.md`; "files under `~/.kiro/crew/skills/` can be edited directly; changes apply on the next agent invocation". Project-local skills: `<project>/.kiro/skills`, loaded only after the dashboard owner trusts the folder; not loaded on Windows yet.
- **[D]** Documented frontmatter example: `name`, `description`, `triggers: [..]`, `always: false`. `triggers` only matter when `skills.max_triggered > 0` (default 0).
- **[V]** Observed frontmatter keys in 39 live Crew skills: `name` (39), `description` (39), `triggers` (30), `inject_on_trigger` (5), `always` (2). `inject_on_trigger` is not in the docs read. Skills may carry `references/` subfolders and other files.
- **[D]** Load modes: Always-on (full body in every session), On-demand (default; a usage-ranked index of name/description/path plus `skill_search`), Triggered. Startup index budget 24,750 chars (`skills.index_budget_chars`), always-on body read up to 24,750 bytes each. A security policy can set `skill_budgets`.
- **[V]** Config keys in `~/.kiro/crew/config.json` `skills`: `max_triggered`, `lazy_load`, `auto_create_from_sessions`, `auto_refine_on_deviation`, `approval_required`, `max_auto_skills`, `stale_after_days`, `archive_after_days`, `pending_ttl_days`, `generate_scripts`, `judge_model`, **`extra_paths`** (empty here). `extra_paths` is not described in the docs pages read; its semantics are **[?]**.
- **[D]** Pending skill candidates (auto-generated from sessions) wait for approval in the dashboard. `kirocrew skills list [--live|--all --json]`, `kirocrew skills show <slug>` are read-only. Approve/dismiss only via dashboard.
- **[D]** Import: Settings → Skills → Discover imports from a public GitHub repo (`owner/repo[@ref][:path]`), pinned to the resolved commit; a snapshot, re-import to update. Installing a registry skill is a dashboard action; the agent can only inspect (`skill_fetch`).
- **[V]** Subdirs under `~/.kiro/crew/skills/`: `imported/claude_code/*`, `imported/codex/*` (skills mirrored from other agent tools; per-skill metadata such as `.aws-skill-metadata`), hidden dirs `.<name>.superseded` and `.<name>.user-backup`. `~/.kiro/crew/imports/foreign-agent-imports.json` has 153 import records (`category_id`, `imported_at`, `source_id`) keyed by hash.
- **[V]** `~/.kiro/skills/` (26 skills, frontmatter `name`, `description`, optional `version`, `argument-hint`) is the separate Kiro (IDE/CLI) user skill directory. The system prompt of this session lists it as a skill source, so Crew reads it, but the docs pages read do not state this. **[D→?]** exact precedence between `~/.kiro/skills` and `~/.kiro/crew/skills` is unknown.

### 2.3 Subagents

- **[D]** Short-lived background agents in parallel with the main conversation, each in an isolated session with full memory injection but without the current conversation's in-progress work. Results are injected back incrementally. CLI: `kirocrew spawn run "<task>"` (blocking), `--async`, `kirocrew spawn list`.
- **[D]** `agent.role_models` config maps subagent kinds (`subagent_coding`, `subagent_research`, `subagent_writing`, `subagent_review`) to models.
- **[V]** This session's tool list includes `spawn_run` with an `agent` parameter and named agents (`kirocrew-worker`, `kirocrew-research`, etc.) and a per-spawn `model`.

### 2.4 Workflows

- **[D]** An authored Python script that orchestrates many agents (fan-out, pipeline, judge-and-verify). The agent usually writes it from a plain-English goal. A global workflow library is managed under Agent Capabilities → Workflows (versions, lineage). Distinct from the Task Runner (single autonomous run from a spec).
- **[V]** Tools `workflow_author`, `workflow_run`, `workflow_status`, `workflow_library_list` exist in this session. On-disk workflow script format/location: **[?]**.

### 2.5 Memory

- **[D]** Six layers: Preferences (`~/.kiro/crew/workspace/memory/preferences.md`, 4,250-char cap), Projects (`projects.md`, 6,400), Recent history (daily summaries, tiered decay), Semantic (SQLite key-value, `pref.*`/`project.*`/`user.*`, 12,000), Episodic (SQLite, 3,000), Lessons (`lesson.<md5>`, max 50, 37,250 chars, injected as "[Learned corrections]"). Corrections and learned items are stored as Markdown/editable files; "limit to one workspace" is supported (marketing page).
- **[V]** `~/.kiro/crew/workspace/memory`, `memory.db`, `memory_stores/`, `workspace/knowledge` exist. This session shows a "Learned corrections" block and semantic memory block as described.
- **[D]** Each Bot has its own empty memory store and workspace; bots do not share memory with each other or inherit session memory. CLI: `kirocrew memory list|search|show|stats|audit|export|migrate|backup|restore|import ...`.
- Implication: skills must not rely on writing into memory files; the docs say preferences/projects are replaced wholesale by a consolidator.

### 2.6 Model selection

- **[D]** Per agent file `model` (`auto` or a model id). Global `agent.model`; `config.local.json` overrides `config.json` and survives updates (`kirocrew config set --local`). Per-bot model and reasoning effort, plus a separate worker model. `agent.role_models` for subagent roles. `decisions.model_route.{simple,medium,complex}` with the "Auto (Jev)" picker routes per turn; a concrete selection always wins.
- **[V]** All local `kirocrew-*.json` agents have `"model": "auto"`; `~/.kiro/crew/agent_model_state.json`, `provider_models.json`, `model_windows.json` exist.
- Implication: an installed agent should omit `model` or use `auto`; pinning a model id risks failing on other installs.

### 2.7 Hooks

- **[D]** Two places. (a) Global: `~/.kiro/crew/hooks.json` (dashboard Agent Capabilities → Hooks) with trigger, optional matcher, action = one shell command or "load Skills" (Skills action only with `AgentSpawn`/`UserPromptSubmit`). Auto-fired triggers: `AgentSpawn`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `Stop`. Six Kiro-Agent event names (`PreTaskExecution`, `PostTaskExecution`, `FileCreated`, `FileEdited`, `FileDeleted`, `UserTriggered`) can be stored but are not fired automatically. Exit codes: PreToolUse `0` allows, `2` denies, any other exit or timeout denies (fail closed); other events log a warning. Hooks get `KIROCREW_HOOK_EVENT`, `KIROCREW_HOOK_CONTEXT`, event JSON on stdin, and a reduced environment. (b) Inside an agent file (`hooks` key) run on Kiro Agent, goose, OpenCode, and Strands.
- **[D]** Executable scripts in `~/.kiro/hooks` also run on Kiro Agent turns (0.12.0+). Since 0.15.0 an agent cannot add/edit/delete files in `~/.kiro/hooks`. Project-folder agent hooks run only after the owner enables them per folder.
- **[D]** Agent Plugins that declare hooks make the whole plugin invalid; "In Kiro Crew 0.17.0, no Agent Plugin reaches your sessions." `Customize → Kiro Powers` only lists `~/.kiro/powers`; none of their skills/MCP servers are loaded.
- **[V]** `~/.kiro/crew/hooks.json` = `{"hooks": []}` here. `~/.kiro/hooks/orca-agent-status.json` exists (a different, non-script format, not examined further). `kirocrew-worker.json` carries a `hooks.postToolUse` entry (matcher `execute_bash`) that appends to `audit.log`.
- Implication: a Plugin-style (Cursor/Claude plugin) distribution is **not** a native route; Pstack content must be delivered as skills + agent files (+ optional hooks.json entries).

### 2.8 Bots and agent definitions

- **[D]** Bot = named, persistent agent with its own thread, memory, workspace, goals/milestones, schedules, workers. In a Git repo a bot gets its own working tree/branch (prefix `agent.member_branch_prefix`, default `crew/`). Bots are created in the dashboard (Bots → set up; Advanced settings for goal, workspace, model, triggers). **Export as file** writes `.kirobot` (name, description, picture, rules, goals, schedules, model hint, skills, dashboard choice, lessons you type; never memory, transcripts, grants, approval mode, or MCP servers). **Import from file** accepts `.kirobot` (also legacy `.crewjam`, `.crewmate`). Whether `.kirobot` can be produced/installed from the CLI: **[?]**.
- **[D]** Agents (`/capabilities/agents/`): JSON file placed under `~/.kiro/agents/` (or referenced from the dashboard). Documented example fields: `name`, `description`, `model`, `prompt`, `tools`.
- **[V]** Real files (`~/.kiro/agents/kirocrew-worker.json`) have keys: `name`, `description`, `model`, `tools`, `allowedTools`, `resources` (e.g. `["file://.kiro/steering/**/*.md"]`), `includeMcpJson`, `hooks`, `prompt`, `mcpServers`, `permissions` (`rules[]` with `capability`, `match`). Same schema family as Kiro CLI agents. `kirocrew agent validate [--print-schema] [path]` (0.13.0+) validates specs offline.
- **[V]** Managed files: each `kirocrew*.json` has a `.bak` sibling and a single `.kirocrew-agents.lock` / `kirocrew.lock` exists in the folder, which indicates Crew rewrites its own agent files (reset to defaults is a documented dashboard action). Treat any `kirocrew*` name as owned by Crew.
- **[D]** Name collisions: when two packages ship agent files declaring the same agent name, a chat asks which to use; `kirocrew agent pin <name> <file.json>` resolves it (0.13.0+).
- **[D]** Agent Templates (Agent Capabilities → Agent templates): reusable model+prompt+tools+skills configs; built-in and package templates are read-only; an agent can follow a parent template with per-capability Inherited/Override/Removed. A template can be "enrolled as a crewmate" (Mates is a Preview feature). On-disk template format and path: **[?]**.
- **[D]** Steering: `<project>/.kiro/steering/*.md` apply to every session launched from that workspace; folder settings allow up to 16 additional steering dirs. **[V]** `~/.kiro/steering/` exists with 6 subfolders (user level, observed), and agents reference `file://.kiro/steering/**/*.md`.

### 2.9 Install locations and scope (summary)

| Item | User scope | Workspace scope | Status |
|---|---|---|---|
| Skills | `~/.kiro/crew/skills/<name>/SKILL.md` (Crew); `~/.kiro/skills/<name>/` (shared with Kiro) | `<proj>/.kiro/skills/` (needs folder trust) | [D]+[V] for user dirs; project trust [D] |
| Agents | `~/.kiro/agents/<name>.json` | `<proj>/.kiro/agents/` (declared hooks need per-folder opt-in, MCP withheld) | user [V]; project [D] partial |
| Hooks | `~/.kiro/crew/hooks.json`, `~/.kiro/hooks/*` (agent cannot write) | in project agent file | [D]; hooks.json [V] empty |
| Steering | `~/.kiro/steering/` | `<proj>/.kiro/steering/*.md` | [V]/[D] |
| Config | `~/.kiro/crew/config.json`, `config.local.json` (override, survives update) | n/a | [D]+[V] |
| Data home | `~/.kiro/crew` (override with `KIROCREW_HOME`) | n/a | [D]+[V] |
| Bots | dashboard only; `.kirobot` import | n/a | [D] |

Whether Crew auto-discovers `<workspace>/.kiro/agents` is **[?]**.

## 3. Install, update and uninstall: placement and collision candidates

Observed hazards (all **[V]** unless noted):
1. Crew rewrites built-in content: `~/.kiro/crew/skills/` contains hidden `.<name>.superseded` and `.<name>.user-backup` folders, so a user skill whose name equals a built-in is moved aside (backup) and replaced. Crew's own agent files `kirocrew*.json` have `.bak` copies and a lock file.
2. The skills dir is shared with mirrored content (`imported/claude_code`, `imported/codex`) tracked by `foreign-agent-imports.json`. Writing into `imported/` would collide with that mechanism.
3. `~/.kiro/hooks` is write-protected from agents (0.15.0+); `config.json`/`config.local.json` are read-only to agents and `work-ledger` is hidden in the sandbox (from the worker prompt). An installer must run as the user in their own terminal, not from an agent session.
4. `hooks.json` is a single shared file; the dashboard owns edits too (lock file `hooks.json.lock` exists).

Candidate designs (recommend A for skills/agents, and keep hooks and bots opt-in):

- **A. Namespaced user-scope files (recommended).** Install skills as `~/.kiro/crew/skills/pstack-<name>/SKILL.md` and agents as `~/.kiro/agents/pstack-<name>.json`. A fixed prefix avoids built-in names (`kirocrew-*` is Crew's), and avoids `imported/`. Write a manifest (e.g. `~/.kiro/crew/skills/.pstack-manifest.json`, or under the installer's own dir) listing every file and its SHA-256, the upstream pin, and the installer version. Update = replace only files listed in the manifest whose on-disk hash still equals the recorded hash; if the user edited a file, write the new version next to it (`.new`) and report. Remove = delete only manifest-listed, hash-matching files. Install into a temp dir then atomic rename; lock with `flock`/lockfile; never touch `config.json`.
- **B. Project scope.** Put skills in `<proj>/.kiro/skills/pstack-*` and agents in `<proj>/.kiro/agents/`. No effect on global state and trivially versioned with the repo, but skills load only after the owner trusts the folder, and project hooks/MCP are withheld unless enabled. Good for the Pstack repo itself and for teams.
- **C. `skills.extra_paths` pointing at a Pstack-owned directory.** Keeps files fully outside Crew-managed dirs (e.g. `~/.local/share/kiro-crew-pstack/skills`). Needs a config edit (`kirocrew config set`), and its semantics are undocumented here **[?]**, so test before adopting.
- **D. Import from GitHub via Settings → Skills → Discover** (`owner/repo@<tag>:skills/<name>`), pinned to a commit. Native and reversible, but dashboard-only and requires this repo to publish a skills tree. Combine with A: the repo layout can serve both.
- **E. Agent Templates.** Native way to share an agent baseline with update review (Inherited/Override), but the install path and file format are **[?]**; do not rely on it yet.
- Not recommended: Agent Plugin/Powers packaging (not loaded by Crew 0.17.0), editing `config.json`, writing under `~/.kiro/hooks`, shipping hook-declaring plugins, overwriting any `kirocrew*` file.
- Hooks, if needed, should be a separate opt-in step with an explicit diff of `hooks.json` (validate JSON, back up to `hooks.json.pstack-bak`, add entries with a recognizable command prefix, remove only those on uninstall).
- Validate before shipping: `kirocrew agent validate <file>` for agents, `kirocrew skills list --live` to confirm skills are visible, `kirocrew doctor` for MCP references.

## 4. Classification

**Confirmed (V)**
- `~/.kiro/crew/skills/<name>/SKILL.md` layout with frontmatter `name`, `description`, `triggers`, `always`, `inject_on_trigger`; sub-files allowed.
- `~/.kiro/crew/config.json` has a `skills` block including `extra_paths`; `agents`, `default_agent`, `hooks`, `registries` blocks exist.
- User agent JSON in `~/.kiro/agents/` with keys `name, description, model, tools, allowedTools, resources, includeMcpJson, hooks, prompt, mcpServers, permissions`; Crew-owned files are `.bak`-backed.
- Built-in skill replacement leaves `.superseded` / `.user-backup` copies.
- `~/.kiro/crew/hooks.json` format `{"hooks": []}` (empty example); `~/.kiro/hooks`, `~/.kiro/steering`, `~/.kiro/skills` exist.
- `model: "auto"` is used everywhere by shipped agents.
- Subagent, workflow, and conductor tools are present in this session.

**Docs only (D, unverified)**
- Conductor loop behavior; subagent isolation; workflow library; six memory layers and caps; trigger/hook semantics and exit codes; project-folder trust model for skills/hooks; `.kirobot` export/import contents; agent templates and inheritance; `kirocrew agent validate/pin`; Discover import syntax; update behavior (`kirocrew update`, atomic switch for wheel installs; `config.local.json` survives updates); Agent Plugins not loaded in 0.17.0.

**Unknown (?)**
- Public source repository location (guess returned 404).
- Exact meaning/precedence of `skills.extra_paths`, and precedence between `~/.kiro/skills` and `~/.kiro/crew/skills`.
- Whether Crew auto-discovers `<workspace>/.kiro/agents` as selectable agents, and the on-disk format of Agent Templates, bot definitions (`.kirobot` internals) and workflow scripts.
- Whether any CLI can install bots/templates non-interactively.
- Whether Crew's startup rewrite of agent files would also touch non-`kirocrew*` files (only the `kirocrew*` naming was observed).
- Meaning of `inject_on_trigger` (not documented in the pages read).

## 5. Gaps and risks

- Local inspection was structure-only and read-only; `member-records` was permission-denied. No sandboxed Crew was run to test an install.
- Docs pages were read via text extraction; some sections (long pages) were truncated by budget and not all of Skills/Hooks/CLI/Security pages were read in full.
- Docs mention Crew 0.17.0; features vary by version (e.g. `agent validate` 0.13.0+, hook-folder protection 0.15.0+). The installer should check `kirocrew --version` and fail closed.
