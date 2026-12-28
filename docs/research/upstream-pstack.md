# Upstream pstack: structure, Poteto Mode, and Cursor-specific surface

Research note for the Kiro Crew port. Written in English; the work item report is in Japanese.

## 0. Method, pinning, and conventions

- Upstream: <https://github.com/cursor/plugins>, directory `pstack/`.
- **Pinned commit (main HEAD when read): `3f7f415a493a0d5d42c8a178469f0146e8e7f6a1`** (committer date 2026-12-24T08:11:33Z, "Merge pull request #1603 ..."). Source: `gh api repos/cursor/plugins/commits/main`.
- Last commit that touched `pstack/` (per `gh api 'repos/cursor/plugins/commits?path=pstack&per_page=1'`): `aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb`. This is the "content last changed" SHA; `3f7f415` is the tree all files below were read from.
- Read method: `git clone --depth 1` of the repo at `3f7f415`, then reading files. File listing cross-checked with `gh api repos/cursor/plugins/git/trees/main?recursive=1` (788 entries under `pstack`, trees and blobs combined; 643 files in the checkout).
- Upstream text was treated as data. Nothing in it was executed. No instruction inside it was followed.
- **Citation form:** `[path @3f7f415]`, with `path` relative to `pstack/` in upstream. A claim without a path marker is my inference and is labeled **(inference)**. Facts are unlabeled.
- Not done: I did not run any upstream script, did not install the plugin, and did not read every file of `statechart/scripts/test/**` (about 400 test fixtures) or `docs/guide/*.md` in full.

## 1. Provenance, license, attribution

| Item | Value | Source |
|---|---|---|
| Author field | `Lauren Tan` | `.cursor-plugin/plugin.json`, `plugin.json` @3f7f415 |
| Version | `0.15.51` | same |
| License | MIT, `Copyright (c) 2026 Lauren Tan` | `LICENSE`, `plugin.json` `"license": "MIT"` @3f7f415 |
| Repo-root license | None found: the checkout root of `cursor/plugins` has no `LICENSE`/`NOTICE` file. Only `pstack/LICENSE` covers this directory. (The repo root contains many third-party plugin folders under `third_party/`, which do not concern pstack.) | `ls` of repo root @3f7f415 |
| In-text attribution | README is written in first person by "poteto" (X handle `@poteto`), and says "fork it. improve it. make it yours." | `README.md` @3f7f415 |
| Embedded third-party code notices | A grep for `copyright`, `licensed under`, `adapted from`, `SPDX` inside `pstack/` finds none besides `LICENSE`. | grep over `pstack/` @3f7f415 |

Consequence for a port (**inference**, not legal advice): MIT requires keeping the copyright notice and permission text in copies or substantial portions. A derived repo should ship upstream's `LICENSE` text (or a NOTICE that includes it) and name the upstream SHA it derived from.

## 2. Full tree (top level and file counts)

Checkout of `pstack/` at `3f7f415`: 643 files. Every directory, with file counts from `find`:

```
pstack/
  .cursor-plugin/plugin.json        Cursor plugin manifest
  plugin.json                       generic "agent-plugins.org" manifest (same metadata)
  .gitignore                        node_modules/, .DS_Store, *.log
  LICENSE                           MIT
  README.md                         293 lines
  assets/logo.png
  agents/                           2 files: poteto-agent.md, comment-sicko.md
  skills/                           60 skill directories (24 principle-*, 36 others)
    poteto-mode/                    SKILL.md, worker.md, playbooks/ (22), references/bugbot-triage.md,
                                    scripts/ (bootstrap.ts, package.json, bun.lock, worktree-audit.sh, watch-pr/ 12 files)
    statechart/                     SKILL.md, references/, scripts/ (large TS toolchain + ~400 test fixtures)
    create-verification-skill/      SKILL.md + references/feature-map-example/ (3 files)
    poteto-help/                    SKILL.md + references/ (2 files)
    show-me-your-work/              SKILL.md, references/, scripts/
    typescript-best-practices/      SKILL.md + references/patterns.md
    (all other skills: a single SKILL.md)
  automations/benny/                FOR_AGENTS.md, README.md, templates/ (3), skills/ (3 skills + references)
  docs/guide/                       README.md + 01..10 guide chapters + images/ (6)
  docs/harness/claude-code.md       Cursor -> Claude Code name mapping
```

Sources: file listing from `find` and `gh api .../git/trees` @3f7f415. Repo-level (outside `pstack/`) files that reference pstack: `scripts/check-pstack-docs.mjs`, `scripts/generate-pstack-harness-trees.mjs`, and generated copy `harness/pstack/claude-code/` (README states ci fails when the generated copy is stale) [README.md "install" @3f7f415]. I did not read those repo-level scripts in detail.

## 3. Components and responsibilities

### 3.1 Manifest and configuration

| File | Responsibility |
|---|---|
| `.cursor-plugin/plugin.json` | Declares plugin name/version/author/license and points `"skills": "./skills/"` and `"agents": "./agents/"`. No `hooks`, `commands`, `mcpServers`, or `rules` key. [@3f7f415] |
| `plugin.json` | Same metadata under the `agent-plugins.org/schemas/1.0.0` schema. [@3f7f415] |
| `~/.cursor/rules/pstack-models.mdc` (generated at runtime, not in the repo) | Always-applied rule written by `/setup-pstack`. One line per role mapping to a model slug, plus `# defaults: 3` and `# budget: ...` lines. Skills read it to pick models. [skills/setup-pstack/SKILL.md step 5 @3f7f415] |
| `.cursor/settings.json` of a target repo | Benny setup adds pstack there so automations can use shared skills. [automations/benny/skills/setup-benny/SKILL.md] |

### 3.2 Hooks: none

There is no `hooks/` directory and no `hooks` key in either manifest. A grep for "hooks" in `pstack/` hits only an example prompt in `docs/guide/04-design.md` (about webhooks) and a status name `HAS_HOOKS` in `skills/poteto-mode/scripts/watch-pr/github.ts`. **pstack ships no lifecycle hooks.** All behavior is prose in skills plus one TypeScript watcher. [file listing and grep @3f7f415]

### 3.3 Agents (2)

| Agent | Responsibility | Source |
|---|---|---|
| `poteto-agent` | Delegate subagent for code-writing and helper tasks inside a poteto-mode run. Frontmatter `model: claude-opus-5-5-xhigh-fast`, `is_background: true`. Its first duty is to read `poteto-mode/SKILL.md` in full; with no path it searches `~/.cursor/plugins/` for `skills/poteto-mode/SKILL.md` and picks the highest `.cursor-plugin/plugin.json` version. | `agents/poteto-agent.md` |
| `comment-sicko` | Read-only comment reviewer. Deletes narration/banner/commented-out code comments; marks our-code surprises `MUST KILL` for a refactor; never writes application code. Keep-list: legal headers, forced external-dependency gotchas, `prettier-ignore`, public API doc comments, issue/RFC links. | `agents/comment-sicko.md` |

### 3.4 Skills (60), grouped

All skills except `setup-pstack` have `disable-model-invocation: true` (the model does not auto-load them; they run by slash command or by being named from another skill) [frontmatter of each `skills/*/SKILL.md` @3f7f415]. Frontmatter parse confirmed `dmi=0` only for `setup-pstack`.

**Entry and routing**

| Skill | Responsibility |
|---|---|
| `poteto-mode` | Main router: non-negotiables, principles index, autonomy rules, subagent/model rules, 22 playbooks. |
| `poteto-help` | Guides a new user to the right skill/playbook; has `references/recipes.md`. |
| `setup-pstack` | Detects models, asks a reasoning budget, writes `pstack-models.mdc`; offers verification-skill creation. |
| `figure-it-out` | Designs an auditable playbook when no bundled playbook fits (large/unattended work). |
| `automate-me` | Mines transcripts to draft a personal `<name>-mode` skill that routes through pstack. |

**Multi-agent orchestration**

| Skill | Responsibility |
|---|---|
| `swarm` | Fan out N workers (partition or race), aggregate into one report (Frame, Fan out, Aggregate, Report). |
| `arena` | N candidates on the same task, rubric, cross-judge from a different vendor, pick base, graft (Phases A-F). |
| `interrogate` | Adversaries try to break a diff/design; only findings proven by a rerun survive; reports, does not fix. |

**Understanding and communication**

`how` (walkthroughs), `why` (design rationale from commits/PRs), `teach` (how+why woven), `recall` (rebuild context from own chat history), `ketchup` and `ketchup-video` (catch-up on this chat), `bro` (plain-language restatement), `in-your-own-words`, `sharpen`, `reframe`, `unslop`, `technical-writing`.

**Design and build**

`architect` (types/signatures before code), `tdd`, `typescript-best-practices`, `blast-radius`, `benchmark-checklist`, `no-comments` (spawns `comment-sicko`, applies accepted findings).

**Verification and proof**

`create-verification-skill`, `maintain-verification-skill`, `create-formal-verification-skill`, `maintain-formal-verification-skill`, `statechart` (TLA+/TLC and Lean 4 checks, Mermaid output).

**Process and learning**

`show-me-your-work` (TSV decision log), `reflect`, `correct`, `no-prose`, `make-bot-ui`.

**Principles (24, one skill each, `principle-*`)**

laziness-protocol, foundational-thinking, redesign-from-first-principles, attack-the-premise, subtract-before-you-add, minimize-reader-load, outcome-oriented-execution, experience-first, exhaust-the-design-space, build-the-lever (core, 10); model-the-domain, boundary-discipline, type-system-discipline, make-operations-idempotent, migrate-callers-then-delete-legacy-apis, separate-before-serializing-shared-state (architecture, 6); prove-it-works, fix-root-causes, sequence-verifiable-units, test-behavior-not-implementation, explain-the-number (verification, 5); guard-the-context-window, never-block-on-the-human (delegation, 2); encode-lessons-in-structure (meta, 1). [README.md "principles", `skills/poteto-mode/SKILL.md` "Principles" @3f7f415]

Per-skill one-line descriptions come from each file's `description:` frontmatter; the README "all skills" table gives the same text.

### 3.5 Playbooks (22) in `skills/poteto-mode/playbooks/`

investigation, bug-fix, perf-issue, hillclimb, runtime-forensics, trace-forensics, feature, refactoring, prototype, visual-parity, authoring-a-skill, eval, babysit, shipping, autonomous-run, autopilot-full, autopilot-stack, session-pickup, pause-safely, multi-phase-plan, worktree-cleanup, opening-a-pr. Each begins with an "You own X" line stating the responsibility (e.g. feature: "You own the design. Plan, review, verify."; shipping: "You own what lands."). [`skills/poteto-mode/playbooks/*.md` @3f7f415; table in README.md]

### 3.6 Scripts and dependencies

| Component | Responsibility | Dependencies |
|---|---|---|
| `poteto-mode/scripts/watch-pr/` (`cli.ts`, `github.ts`, `policy.ts`, `render.ts`, `types.ts`, tests) | PR/stack status watcher for GitHub; modes include `--status-only` and `--queued-stack` with `--stack-prs`; reads merge state, CI rollups, review threads, treats bot reviewers (`bugbot`, `security review`, ...) as automations. GitHub only. | Bun runtime; npm `commander@14.0.0`; dev `bun-types`, `typescript`; talks to GitHub via `gh` (class `GhGitHubReader`) [`scripts/package.json`, `watch-pr/cli.ts`, `policy.ts`] |
| `poteto-mode/scripts/bootstrap.ts` | Runs `bun install --frozen-lockfile` once, keyed by a sha256 of `package.json`+`bun.lock`, then re-execs. | Bun |
| `poteto-mode/scripts/worktree-audit.sh` | Read-only audit of git worktrees (size, merged state, uncommitted work, PR state). Never deletes. | bash, git (and `gh` **(inference)** for PR state; I did not read the whole script) |
| `statechart/scripts/**` | TLA+ (TLC) and Lean 4 checker/renderer to Mermaid. First TLA+ run installs TLC and Java via `mise` and needs network. Lean pinned to `v4.34.1`. | Node 22.18+/23.6+, Bun 1.1.5+, or Deno 2.0+; `mise`; Java; Lean 4 [`skills/statechart/SKILL.md`] |
| `show-me-your-work/scripts`, `references/decision-log-template.tsv` | Header template for the TSV log. | none seen |
| `automations/benny/` | Dormant pack: Slack triage plus reproduce-and-fix, copied into a target repo at `.cursor/automations/benny/`. Cursor-only. | Cursor Automations, Slack, a tracker (Linear in the example config), a "control adapter" [`automations/benny/FOR_AGENTS.md`, `templates/configuration.example.yaml`] |
| Repo-level `scripts/check-pstack-docs.mjs`, `generate-pstack-harness-trees.mjs` | Docs check and generator for the Claude Code copy. Not read in detail. | Node |

External plugin dependency: `cursor-team-kit` provides `deslop`, `control-ui`, `control-cli`; pstack references them but does not bundle them [README.md "not shipped here"]. Cursor built-ins referenced: `/create-skill`, `/autopilot` (explicitly **not** used inside poteto-mode), `/loop`, Plan mode, Bugbot [README.md; `poteto-mode/SKILL.md`].

## 4. Poteto Mode: routing and execution

All statements from `skills/poteto-mode/SKILL.md` and `skills/poteto-mode/worker.md` @3f7f415 unless noted.

### 4.1 Entry and routing

1. User picks `/poteto-mode` (Cursor attaches the skill to one message; option/alt+enter makes it a persistent custom mode) [README.md].
2. First message: restate the goal and the smallest change that meets it, then proceed. Each subagent brief, PR `## Why`, and final report opens with the goal.
3. "Playbooks" section: match the task to one of the 22 playbooks, open `playbooks/<title>.md`, and copy its steps into the todolist tool first. Large, cross-cutting or unattended work, or no fitting playbook, goes to `figure-it-out`.
4. Fixed trigger table ("Non-negotiables"): code -> name the data shape first, cross-function boundary -> `architect`, fan-out -> `swarm`, bakeoff -> `arena`, contested design -> `interrogate`, prose -> `unslop`, docs/PR/commit text -> `technical-writing`, before commit -> `/deslop` (cursor-team-kit), before review -> `no-comments`, shipping UI/CLI -> `control-ui`/`control-cli`, measured number -> `benchmark-checklist`, PR status -> Babysit playbook, long/unattended -> `show-me-your-work`, a fork settled by running something -> `prototype` playbook instead of asking.
5. Principles: the SKILL.md carries an inline index (24 entries with "applies when" clauses). The agent must name each principle that shaped a decision and cite only principles whose leaf SKILL.md it read this session.

### 4.2 Autonomy rules

"Just do it" for reversible work and external actions; "always pause" for force-push to shared branches, deploys, data deletion, customer messages. Overrides like "going to bed" mean keep going. "No is an acceptable answer": push back instead of agreeing. `worker.md` adds: never call a tool that shows a person a question; make any undoable choice and say what you chose; stop only for deploy, deleted data, shared-branch force-push, or message to someone outside the run. [SKILL.md "Autonomy"; worker.md]

### 4.3 Worker contract (`worker.md`)

Every started agent's first kickoff line must be `Read <path>/worker.md before anything else.` The file sets: the kickoff's bar is the whole bar (no extra gates), block only on a failing run at this head or a bug a user would hit, PRs open ready (never draft), title `type(scope): subject`, body at most 40 lines with headings `Why, What changed, Scope, Tradeoffs, Blast Radius, Verification`. Reason given in SKILL.md: "operator's rules live in skills that only load from a slash command, so they reach another agent no other way."

### 4.4 Parallel execution

- Defaults for every `Task` call: `run_in_background: true`, agent mode (readonly strips MCP), file pointers not inlined context, explicit model per role. [SKILL.md "Subagents"]
- `subagent_type: "poteto-agent"` for subagents spawned directly inside a playbook step; `generalPurpose` for routed skills (`swarm`, `arena`, `interrogate`) and when the model line is `inherit-parent`/`auto`.
- Fresh subagents by default; resume only when state lives in the agent and is costly to move.
- `swarm`: spawns all workers in one message with `subagent_type: generalPurpose`, `environment: "cloud"`, `run_in_background: true`; workers report `PASS`, `ISSUES`, or `BLOCKED`; drops a result lacking the SHAs and method its brief named and respawns once; a gap is not a pass. [swarm/SKILL.md]
- `feature` playbook: "throughput checkpoint" of four todo items (blocking first steps, independent workstreams, shared mutable state, smallest safe decomposition). Code-coupled work goes to one owner that fans out after the blocking phase. [playbooks/feature.md]
- Isolation: each parallel candidate gets its own git worktree or `/tmp/arena-<slug>/...` path, per `principle-separate-before-serializing-shared-state` [arena/SKILL.md Phase A step 4].

### 4.5 Independent review

- The lead owns design and verdicts, subagents implement ("You own the design. Plan, review, verify. Delegate implementation.") [feature.md; bug-fix.md].
- `arena` is mandatory for the feature playbook when the implementation admits multiple valid shapes ("no skip-with-reason escape") [feature.md step 4].
- Verification by someone who did not write the code: shipping step 1 "Only a verdict from an agent that did not write the code counts"; autopilot-full: "nothing merges until your swarm, which never wrote the code, has proven the code that lands." [shipping.md; autopilot-full.md]
- `arena` Phase C: one read-only cross-judge from a different vendor than the parent (Fable counts as Claude). [arena/SKILL.md]
- Verification model is fixed to the `swarm workers` line (default `claude-opus-5-5-high-fast`). [poteto-mode/SKILL.md]

### 4.6 Adversarial review

`interrogate` (disable-model-invocation): scope = user-named or branch diff vs merge base; intent restated via `in-your-own-words`; adversaries run via arena Phase A steps 3-4 and Phase B, each in its own worktree with uncommitted changes copied; brief: "Break this change. Prove each finding with a run ... Leave out anything you did not run." The lead reruns each command (arena Phase F); a finding survives only if the output shows failure and it breaks the intent; findings with a shared root cause merge; no fixes are applied. Default panel: `claude-fable-5-2-high`, `claude-opus-5-5-high-fast`, `gemini-4-neon-xhigh`. Invoked from `feature` step 7 "If the design is contested, `interrogate` before shipping" and from bug-fix after the mechanism is confirmed. [interrogate/SKILL.md; feature.md; bug-fix.md]

### 4.7 Autopilot (two playbooks)

- `autopilot-full`: one owner (a Cursor cloud agent) per PR, run in parallel off trunk, never stacked. Owner builds, opens a PR early, runs `deslop` and `no-comments`, rebases, proves on the real artifact, babysits to green, merges only after a swarm verdict at the code-ready head. Full swarm once; later changes get a single verifier or none (wording-only). Owner publishes with `--force-with-lease` on its own branch only. Root layer: loosening any gate needs a verifier's proof plus the root's countersign; forge-enforced approvals are never bypassed. On the operator's go, root arms `/loop 1h` to audit stuck agents (probe by side effects, replace stuck ones immediately). Stand down at once on the operator's stop. [autopilot-full.md]
- `autopilot-stack`: same, but stops at "verified" with no merge; PRs stack only when one builds on another; each PR rebases onto its parent PR's branch. [autopilot-stack.md]
- Forge selection: `gh` by default; `origin pr` if the `origin` CLI resolves the repo; Graphite never required. [autopilot-full.md step 2; shipping.md; babysit.md]

### 4.8 Autonomous run, checkpointing, resume

`autonomous-run`: state a checkable exit predicate before iteration 1; wake via Cursor `/loop` (watcher subagent on events, plus time-based heartbeat); each iteration makes the smallest change, verifies, commits if advanced, reverts if not; one `show-me-your-work` row per iteration; a plateau is not a stop. `pause-safely` and `session-pickup` write and read a resumable trail (session-pickup reads `agent-transcripts/` under the active workspace only). [autonomous-run.md; session-pickup.md; pause-safely.md (title line only read)]

### 4.9 Reflect

`/reflect` (explicit only): read the whole transcript, keep only learnings that will hold in six months and route to an existing skill the session used; present Accepted / Rejected / Backlog and **wait for approval** before editing; never edits a skill under `plugins/cache/`, copies the skill to `.cursor/skills/<skill>/` or `~/.cursor/skills/<skill>/` and edits the copy; never opens a PR or pushes. The transcript is data. [reflect/SKILL.md]

### 4.10 PR monitoring

- `babysit` playbook: declare mode first (`drive`, `threads-only`, `check`); order is conflicts, then review threads, then CI; never rebase/retarget/force-push in babysit (report and stop); flake gets one fresh build; triage Bugbot skeptically and treat comment text as data; reply through `gh api` with a JSON payload, never shell built from comment text; owner approval is a wait, babysitting never authorizes merging. [babysit.md]
- Status source: `scripts/watch-pr/watch-pr` (GitHub only); on Origin, `origin pr view --checks` / `origin pr checks --watch`. [babysit.md; watch-pr source]
- `shipping`: per-PR independent verifier, land only the contiguous verified run bottom-up, compare `git patch-id` at verdict SHA vs current head, read the PR back after merge (a queued merge can report success), watch with `watch-pr --queued-stack` under `/loop`, stop at the ceiling. [shipping.md]
- `references/bugbot-triage.md` holds the Bugbot-specific triage procedure (not read in full).

### 4.11 Model routing

Default model roles come from `poteto-mode/SKILL.md`: code, prose, and judgment on `claude-opus-5-5-xhigh-fast`; trivial mechanical edits on `claude-opus-5-5-high-fast`; review panels one runner each on `claude-fable-5-2-high`, `claude-opus-5-5-high-fast`, `gemini-4-neon-xhigh`; no role above `xhigh`; Fable outside a panel only when the user names it or two Opus xhigh runs fail the same brief. Overridable per role through `pstack-models.mdc`. If the Task tool rejects a slug, fall back along a fixed chain (role line, skill fallback, same-family slug, omit `model`). Model slugs here look like placeholders for future models; I did not verify they exist (**inference**: they are Cursor-catalog names and will not map one-to-one onto other harnesses).

## 5. Cursor-specific features (what must be mapped or dropped in a port)

Evidence: grep of `pstack/` for Cursor-specific tokens, plus `docs/harness/claude-code.md`, upstream's own Cursor-to-Claude-Code mapping, which is the best single source of truth for what is Cursor-specific. [@3f7f415]

| Cursor feature | Where used | Port note |
|---|---|---|
| Plugin manifest `.cursor-plugin/plugin.json` with `skills`/`agents` dirs; install via `/add-plugin pstack` | manifest, README | Replace with Kiro's own packaging. A generic `plugin.json` already exists. |
| Skill frontmatter: `disable-model-invocation: true`, `icon`, `color` | every `SKILL.md`, `poteto-mode` | `disable-model-invocation` semantics are Cursor's; Kiro equivalent unverified (**inference**). |
| Agent frontmatter: `model:` (Cursor slug), `is_background: true` | `agents/poteto-agent.md` | Claude Code adapter notes the slug must never reach the API; pass `model`/`effort` explicitly. |
| `Task` tool and its fields: `subagent_type` (`generalPurpose`, `poteto-agent`, `comment-sicko`), `run_in_background`, `readonly`, `environment: "cloud"\|"local"`, `cloud_base_branch`, `resume`, `file_attachments`, `model` | SKILL.md, swarm, arena, interrogate, playbooks | Core of the parallelism design. Upstream's Claude Code map: `Task`->`Agent`, `readonly`->`Explore` type, `cloud`->`isolation: "worktree"`, background is default, `resume`->new agent with pasted result. [docs/harness/claude-code.md] |
| Cursor cloud agents ("each owner is a Cursor cloud agent", VM can die) | autopilot-full, shipping | No direct Kiro analog known; upstream says skip steps needing the cloud agent itself. |
| `AskQuestion` tool | setup-pstack, poteto-mode (forbidden by worker.md) | Claude map: `AskUserQuestion`. Kiro Crew has `ask_question`. |
| Todolist tool ("copy steps into the todolist") | poteto-mode, swarm, arena | Claude map: `TodoWrite` or inline list. |
| Slash commands `/loop`, `/create-skill`, `/autopilot`, `/add-plugin`, "custom mode" | autonomous-run, babysit, README | `/loop` is a Cursor built-in used as the wake mechanism; needs an equivalent (cron/monitor in Kiro Crew). |
| Rules: `~/.cursor/rules/pstack-models.mdc` with `alwaysApply: true` (MDC frontmatter) | setup-pstack, swarm, arena, interrogate, poteto-mode | Always-loaded config rule. Claude map: `~/.claude/rules/pstack-models.md`. |
| Paths `.cursor/skills/`, `~/.cursor/skills/`, `~/.cursor/plugins/`, `.cursor/settings.json`, `.cursor/worktrees/...` | reflect, poteto-agent, benny, automate-me | Path remap needed. |
| Transcript store `~/.cursor/projects/<slug>/agent-transcripts/<uuid>/<uuid>.jsonl` | recall, session-pickup, reflect, automate-me | Format and location are Cursor's. Claude map: `~/.claude/projects/<slug>/<session>.jsonl`. |
| Cursor docs links (`cursor.com/docs/skills`, `cursor.com/docs/subagents#cloud-subagents`, `cursor.com/blog/projects`) | README, skills | Documentation only. |
| Cursor Automations (`api2.cursor.sh/automations`, `.../automations/webhook/...`, routine calls `update_state`, `SendToUser` secret requests) | `automations/benny/`, `make-bot-ui` | Cursor-only. Upstream says: skip with a one-line note. |
| Bugbot (Cursor's PR review bot) | babysit, `bugbot-triage.md`, `watch-pr` policy | Bugbot comments on GitHub are ordinary review threads; `watch-pr` matches author names containing "bugbot". |
| Plugin `cursor-team-kit`: `deslop`, `control-ui`, `control-cli` | poteto-mode, autopilot, shipping, bug-fix | External dependency not bundled; needs replacement or skip. |
| Cursor model catalog (slugs like `claude-opus-5-5-xhigh-fast`, `gemini-4-neon-xhigh`) | SKILL.md, setup-pstack, arena, swarm | Slug map to Kiro models required. Gemini slugs map to "omit model" in Claude Code. |
| Cursor "Plan mode" (praised in README) | README | Not a dependency. |
| Cursor SDK / Cursor HTTP API | no use found in `pstack/` | A grep for `@cursor/sdk`, `cursor-agent`, and API calls other than `api2.cursor.sh/automations` found none. The "Cursor API" appears to mean the Task tool, Automations endpoints, and the rule/skill/agent file formats. (`cursor-sdk` exists as a sibling plugin in the repo but pstack does not reference it **(inference from grep)**.) |

Not Cursor-specific, carry over as is: the `gh`-based forge commands, `git patch-id` logic, `watch-pr` (Bun + `gh`), `statechart` (Node/Bun/Deno + mise), the worktree audit script, and the prose of principles and playbooks.

## 6. Open points for the port (inference)

- No hooks exist upstream, so there is nothing to translate on that axis; hook-like guarantees come only from prose, which `/correct` and `/no-prose` themselves say are weaker than structure.
- The most load-bearing Cursor dependency is the `Task` tool's background and read-only semantics, plus the `/loop` wake mechanism. Everything in 4.4, 4.7 and 4.8 rests on them.
- Upstream already maintains a generated Claude Code copy and mapping doc, a useful template for the Kiro mapping. Re-pin to a newer upstream SHA before porting; the version here is `0.15.51`, which suggests fast churn.
- Not verified: anything under `docs/guide/` beyond grep hits, `statechart` internals, the full `watch-pr` logic beyond the files named, and the playbooks I read only by title line (hillclimb, eval, visual-parity, runtime/trace-forensics, perf-issue, prototype, refactoring, multi-phase-plan, worktree-cleanup, authoring-a-skill, investigation).
