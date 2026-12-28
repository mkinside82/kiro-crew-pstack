# Kiro Crew runtime spike (R2)

Date: 2026-12-28 (JST). Crew under test: `kirocrew 0.17.0` (`/Applications/KiroCrew.app`, bundled Python 3.12).
Purpose: close the open items from `docs/research/kiro-crew-native.md` (K) and `docs/reviews/r1-design-review.md` sections 4 and 8 step 1.

## 0. Method and safety

- All writes went to `/tmp/kcspike/` only. Scratch environment: `export HOME=/tmp/kcspike/home KIROCREW_HOME=/tmp/kcspike/home/.kiro/crew` (agents in `$HOME/.kiro/agents`, skills in `$KIROCREW_HOME/skills`). Second scratch `/tmp/kcspike/h2` for the built-in-name collision test.
- Product code was read from the installed bundle (read-only): `/Applications/KiroCrew.app/Contents/Resources/backend-dist/kirocrew-backend/lib/python3.12/site-packages/kiro_crew/` (called `$SRC` below). This answers the "source repo not found" gap in K for the shipped version, but it is the 0.17.0 wheel, not upstream HEAD.
- Library calls ran with the bundled interpreter (`$SRC/../../../bin/python3.12 -s -P script.py`) under the scratch HOME.
- Not touched: `~/.kiro/crew`, `~/.kiro/agents`, `config.json`, secrets. One slip: a single `kirocrew agent list` ran against the real home (read-only listing). It printed a warning that it could not chmod the real `crew-log` dir (denied) and changed nothing.
- LLM use: one `spawn_run` of `kirocrew-guest`, task "reply pong", cost 0.02 credits (item 4). No other model call.

Classification: **確認済** (verified by command or source in this spike), **docsのみ**, **不明**.

## 1. Summary table

| # | Item | Result | Class |
|---|---|---|---|
| 1a | `~/.kiro/agents/pstack-*.json` discovered | Yes, listed by Crew's roster (`list_agents`) | 確認済 |
| 1b | `<workspace>/.kiro/agents/*.json` discovered | Yes, scope `project`, only when `project_dir` is given | 確認済 |
| 1c | JSON elsewhere on disk | Not scanned. Only the two directories above | 確認済 (source) |
| 1d | Selecting a `pstack-*` agent in a live chat/`spawn_run` | Not run (needs gateway + LLM) | 不明 |
| 2a | Skill index + description length | Index row = name + description cut at 300 chars (`…`/`...`), path | 確認済 |
| 2b | Index budget | 24,750 chars default, `skills.index_budget_chars`; not exercised past the limit | docsのみ + source |
| 2c | Unknown frontmatter keys | Ignored, skill still loads | 確認済 |
| 2d | `disable-model-invocation` equivalent | None. Skill with `disable-model-invocation: true` is still indexed | 確認済 |
| 3 | Crew edits/archives externally placed skills | No. Auto features act only on `skills/auto/` | 確認済 (source + run) |
| 4 | `spawn_run` return and independence | Returns agent id (16 hex), separate run; `session_create` not exposed | 確認済 (spawn_run) / 不明 (session_create) |
| 5 | `cron_add` / `monitor_*` | Semantics read from schema/source; not armed | 確認済 (source) / docsのみ (behavior) |
| 6 | `skills.extra_paths` | Works, read-only, local wins on duplicate | 確認済 |

## 2. Item 1: agent JSON discovery

Commands (scratch):

```
echo '{"name":"pstack-test","description":"spike agent","prompt":"You are a test agent.","tools":["read"]}' > $HOME/.kiro/agents/pstack-test.json
echo '{"name":"pstack-ws",...}' > /tmp/kcspike/ws/.kiro/agents/pstack-ws.json
echo '{"name":"pstack-other",...}' > /tmp/kcspike/pstack-other.json        # outside both dirs
```

`kirocrew agent list` (CLI) shows only `default *` and built-ins, **not** `pstack-test`. That table is the configured-agent registry (columns WORKSPACE, MEMORY_STORE), not the file roster. Do not use it as the visibility check.

The roster API does see the file (`kiro_crew.agent_discovery.list_agents`):

```
USER AgentInfo(name='pstack-test', filename='pstack-test.json', description='spike agent', model='auto', ..., scope='global', kirocrew_owned=False, ...)
--- with project_dir=/tmp/kcspike/ws
AgentInfo(name='pstack-test', ... scope='global' ...)
AgentInfo(name='pstack-ws', filename='pstack-ws.json', ..., scope='project', kirocrew_owned=False ...)
```

- `$SRC/agent_discovery_parts/agent_roster.py::list_agents` docstring: scans `~/.kiro/agents` and `<project>/.kiro/agents`; a project agent shadows a same-named user agent; "A *project_dir* under a protected tree is refused whole".
- `kirocrew_owned=False` for `pstack-*`: only names in `OWNED_KIRO_AGENT_FILES` are Crew-owned. This resolves K's open question "would Crew's startup rewrite touch non-`kirocrew*` files": the owned list is a fixed set of filenames (`agent_files.py`).
- `$SRC/agents_janitor.py` sweeps only `*.json.<digits>.tmp`, `tmp*.tmp` (24h), optional `*.bak-<digits>`/`*.json.bak.<digits>` (opt-in), and `<owned spec>.json.bak.<digits>`. A `pstack-*.json` plus its own `.json.bak.<n>` backups are not swept unless `agent.sweep_agents_backups` is on.
- Validation: `kirocrew agent validate <file>` exits 0 for `pstack-test.json` (`Checked 1 agent spec(s): 0 problem(s).`) and exits 1 for a bad file (`bogus: unknown field`, `tools: must be "*" or a list of strings`). Use it in CI.
- `source='builtin'` is shown for a user file in the roster; cosmetic, cause not investigated.
- `model` defaults to `auto` when omitted (observed).

Not verified (不明): that a chat or `spawn_run(agent="pstack-test")` actually runs the agent. The `spawn_run` schema requires `agent` to match `REGISTERED_AGENT_NAME_RE` and the tool text says unknown names are refused; whether the roster counts as "registered" was not run. Fallback in R1 section 4 (inline prompt from a skill) stays valid until someone runs this once on a real install.

## 3. Item 2: skills index, budget, frontmatter

Scratch skill `pstack-local` (`$KIROCREW_HOME/skills/pstack-local/SKILL.md`) with a 1,500-char description and these keys: `disable-model-invocation: true`, `argument-hint`, `allowed-tools`, `license`, nested `metadata:`, `triggers`.

`kirocrew skills list --live --json` lists it (`"owned": true`, `"inject_on_trigger": true`, `"always": false`, path, `content_digest`). `SkillsLoader(...).get_context()` renders the index:

```
- **pstack-local**: Local skill long xxxx…xxx... → `/private/tmp/kcspike/home/.kiro/crew/skills/pstack-local/SKILL.md`
- **pstack-extra**: Extra path skill → `/private/tmp/kcspike/extra/pstack-extra/SKILL.md`
```

Findings:
- Description is whitespace-collapsed and cut at 300 chars (`skills_selection.py: _SHORT_DESC_CHARS = 300`, `skill_runtime/delivery.py::_short_desc`; cut on a word boundary in the last fifth). One variant of the index (delivery.py line ~446) cuts at 100. Put the trigger sentence in the first 100 chars.
- Index budget: `skills.index_budget_chars`, default 24,750, ceiling 5% of model window (config help text, `config/memory_sections.py`). The budget with 60 pstack skills was **not** exercised (the scratch home has only 2 skills plus built-ins), so the cut-off order is docs/source only: rows are usage-ranked; user skills take up to 6 of the first 8 slots.
- Frontmatter parser is hand-rolled `key: value` (`$SRC/frontmatter.py`, dialect `SKILL_LOADER`): splits on the first colon, keeps the rest verbatim, **rejects indented keys** (they belong to block scalars). So nested `metadata:` children are not read as fields, and unknown top-level keys are ignored without error. Values like `description: A: B` are accepted even though YAML would refuse.
- Known keys seen in source: `name`, `description`, `triggers`, `always`, `inject_on_trigger` (`false` = pointer-only; only matters when `skills.max_triggered > 0`; default 0), `version`, `pinned`, `created_at`. `inject_on_trigger` meaning is now resolved (config help text).
- `disable-model-invocation`: `grep -rn "disable-model-invocation\|user-invocable" $SRC` returns nothing relevant. The skill above is still in the index. **There is no equivalent flag.** Opt-in-by-name (ADR-0009 rule 5) cannot be enforced by frontmatter. Options that remain: keep Poteto Mode out of `~/.kiro/crew/skills` and put it behind `skills.extra_paths`/an agent `skill://` mapping (not tested), or accept it is indexed and state the opt-in rule in its description/body.
- `$skillname` loads a named skill explicitly (config help text; docsのみ).
- `~/.kiro/skills/<name>/SKILL.md` (a skill created at `$HOME/.kiro/skills/pstack-kiroskill`) is **not** in `kirocrew skills list --live`. K's claim that Crew reads it is not confirmed by the CLI listing; precedence stays 不明. Use `~/.kiro/crew/skills` or `extra_paths`.

## 4. Item 3: does Crew edit or archive foreign skills?

Source (`config/memory_sections.py`, `skill_runtime/auto_skills.py`):
- `auto_create_from_sessions` (default false), `auto_refine_on_deviation` (default false): "update an existing **auto-created** skill ... rewrites a live auto-generated skill in place without review".
- Auto skills live under `skills/auto/` (`AUTO_SKILL_NAMESPACE == "auto"`). `archive_auto_skill` begins with `if not loader.is_auto_generated(name): return False` ("Refuses non-auto skills"). Stale/archive/max_auto_skills apply to auto skills only; archive is a move to `skills/auto/<archive dir>`, never delete.
- `pending_ttl_days` cleans the pending-candidate queue only.

Runs:
- `SkillsLoader(install_builtins=True)` on the scratch home (installs ~34 built-in skills) left `pstack-local/SKILL.md` byte-identical (sha256 compared: `unchanged: True`).
- Collision test (`/tmp/kcspike/h2`): user skill `five-whys` (same name as a built-in) existed before the first built-in sync. After sync it was still the user version (`description: "USER version"`) and no `.five-whys.user-backup` / `.superseded` appeared. This contradicts K section 3 hazard 1 for this scenario (fresh home, no earlier built-in install). The `.superseded` slot logic (`skills_builtin_sync.py::_dispose_superseded_slot`) handles built-in updates. Keep the `pstack-` prefix rule anyway; the update-path collision was not reproduced.
- Risk left: skills under the `skills/auto/` namespace belong to Crew; never install there.

## 5. Item 4: `spawn_run` / `session_create`

`spawn_run(agent="kirocrew-guest", task="Reply with exactly the single word: pong...", light=true, silent=true, max_turns=1, include_memory=false)`:
- Immediate return (text): `Spawned 1 subagent(s). Results will arrive as completion events:\n  3c0cd563de9f7e73 (kirocrew-guest): spike: spawn_run return shape` plus an instruction to end the turn. Fields: **agent id (16 hex chars)**, agent name, label. Not a session key (the parent's key has the form `chat-14-1798384287`).
- Completion event (delivered as a new user-role message): `Agent <id> (<agent>) completed`, `Task:`, `Usage: 0.02 credits · 6s`, result text `pong`, and a warning when the run made no tool calls.
- `spawn_status(agent_id)` returns the transcript (`[usage: 0.02 credits · 6s | showing lines 0-1 of 1]`, `pong`).
- Independence: separate run with its own id, own transcript, result returned to the parent only by event. The tool schema (`validation_parts/core_agent_schemas.py::SPAWN_RUN_SCHEMA`) also has `keep` (continuable via `spawn_continue`), `isolate: "worktree"`, `cwd`, `backend`, `model`, `max_turns`, `silent`. Fan-out cap in schema: 128 members per call; the configured concurrency ceiling is a separate setting (not read).
- `isolate: "worktree"` behavior ("detached at HEAD, uncommitted changes not copied") is from the tool text only; not run. 不明.
- `session_create`: not in this worker's tool list. Only seen in source as an approval-grant name (`agent_sdk/agent_specs.py` line ~329) and in session-tree projection. Return fields and independence: 不明. Do not design on it.

## 6. Item 5: `cron_add` and `monitor_*`

Source and schemas only; nothing was armed in a real session (arming would create loops on the user's Crew).

- `cron_add` (`validation_parts/cron_schemas.py`): fields `name` (required), `message`, one of `every` (60 s to 30 days) / `cron_expr` / `at` (epoch) / `delay` (1 s to 30 days) / `at_time`; plus `agent`, `timezone`, `channel`, `silent`, `persistent_session`, `minimal_context`, `hide_in_chat`, `new_chat_per_run`, `approval_mode`, `folder`. It is a **scheduler that wakes an agent (or posts a notification) on a schedule**, independent of any chat. Tool text: `notify_only` reminders run no agent; `script`/`command` jobs run without an LLM.
- `monitor_start` (`core_agent_schemas.py`, comment "creates an AutoNudge loop bound to the calling session"): re-sends `message` (max 8,000 chars) into **the calling session** every `interval_secs` (15 to 86,400), bounded by `max_cycles` (1 to 1000), `max_runtime_secs`, `max_agent_turns`, `max_tokens`, `max_provider_errors`. `gate` (default on) gates wakeups on observation; optional `judge` brief (`targets`, `wake_when`, `quiet_when`, closed key set); `wake_on_terminal`; `watch` subject. `monitor_inspect`/`monitor_update`/`monitor_stop` act on the loop bound to the calling session; `autonudge_stop` is the older stop.
- Consequence for ports of Cursor `/loop`-style playbooks: use `monitor_start` (in-session babysitting, finite bounds) or `cron_add` (out-of-session schedule); they are not interchangeable. Whether a gated loop costs credits per tick was not measured. 不明.

## 7. Item 6: `skills.extra_paths`

```
kirocrew config set skills.extra_paths '["/tmp/kcspike/extra"]'      # scratch KIROCREW_HOME
✅ skills.extra_paths = ["/tmp/kcspike/extra"]
kirocrew skills list --live --json   (filtered)
 name pstack-local  owned:true   path .../home/.kiro/crew/skills/pstack-local/SKILL.md
 name pstack-extra  owned:false  path /private/tmp/kcspike/extra/pstack-extra/SKILL.md
```

- `/tmp/kcspike/extra/pstack-local/SKILL.md` (duplicate name, description "DUPLICATE from extra_paths") was **not** listed: the local skill wins on a duplicate name, matching the config help text.
- Extra skills are `owned: false` (read-only for Crew; not editable/archivable through the dashboard path). Config text: "Skills from extra_paths are read-only (trigger matching + loading)", `~` expands, symlinked folders inside the skills dir are not followed (add the target's parent to `extra_paths`).
- Scope: user-global setting in `config.json`/`config.local.json`. Writing it needs `kirocrew config set` in the user's own terminal (agents cannot write those files). A dir under `extra_paths` is not index-privileged: "user's own skills (user-created, extra_paths, trusted project, mapped)" share the first-8 ranking bias.
- Project skills: `skills.project_skills_enabled` (default true) plus per-directory trust grant (config text). Trust flow not exercised.
- `disable-model-invocation: true` in `pstack-extra` was also ignored (indexed).

## 8. Effects on the plan

1. Default placement (ADR-0011: `~/.kiro/agents/pstack-*.json`, `~/.kiro/crew/skills/pstack-*`) is **supported** for discovery. Add a `kirocrew agent validate` step to doctor/CI. Run the one remaining live check (item 1d) on a real install before v0.1.0.
2. Frontmatter: emit only top-level `key: value` lines; no nested YAML. Drop upstream `disable-model-invocation` knowing it has no effect either way; opt-in needs another mechanism (description wording, or `extra_paths`/mapping placement). Keep trigger text in the first 100 chars, hard limit 300.
3. Auto-refine/archive do not touch `pstack-*`. Do not install under `skills/auto/` or `imported/`.
4. `session_create` must not be a dependency. Use `spawn_run` (id-returning, event-completed).
5. `extra_paths` is a viable option C (read-only, local wins), needing a user-run config command.

## 9. Not checked

- A live chat selecting a `pstack-*` agent; project skill trust grant; `isolate: "worktree"`; `session_create`; arming `cron_add`/`monitor_start`; index behavior at the 24,750 limit with ~60 skills; Windows; behavior on other Crew versions (0.17.0 only).
- Source reading covers the installed 0.17.0 bundle; it may differ from upstream HEAD.
