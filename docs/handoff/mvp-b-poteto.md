# MVP-B handoff: Poteto Mode, playbooks and agents (C3/C4)

Poteto Mode now generates from the lock `3f7f415` through rules only. `generated/` is not hand-edited. Node built-ins only.

## Generated

- 17 C3 skills: `poteto-mode` (SKILL.md, worker.md, 22 playbooks, bugbot-triage reference), `poteto-help` (+2 references), `figure-it-out`, `swarm`, `arena`, `interrogate`, `how`, `recall`, `ketchup`, `no-comments`, `automate-me`, `reflect`, `no-prose`, `create-verification-skill` (+3 example files), `maintain-verification-skill`, `create-formal-verification-skill`, `maintain-formal-verification-skill`.
- 2 agents: `generated/agents/pstack-poteto-agent.json`, `pstack-comment-sicko.json`. `kirocrew agent validate` passes on both. No model, no hooks, no MCP. Explicit tool names only (the installer refuses wildcards); `comment-sicko` has read, grep, glob only.
- Port-authored (`rules/compose.json`): `adapter/append/runtime.md` appended to `pstack-poteto-mode` (Conductor is root, Poteto Mode picks a playbook and delegates with `spawn_run`, no second orchestration layer, helper cap 3, precedence order); `pstack-worker-contract` and `pstack-user-rules` as port-only skills (`adapter/port-only/`). In total 92 generated files (was 42).
- Engine: `tools/sync/generate.mjs` gains agent generation (`agents/<n>.md` to `agents/pstack-<n>.json`); `report.mjs` tolerates agent paths. `rules/include.json`: the C3/C4 entries are `generate` except two; `poteto-mode` is split in four entries so `scripts/**` stays excluded.
- Rules: `rules/substitutions.json` has 80 rules (about 75 anchored line or sentence rewrites, 7 generic: skill name prefix, slash command to skill name, principle prefix, relative links, review-bot name, folder names). Each rule must match, so upstream rewording stops the sync.

## Replaced with Kiro Crew features (spike-verified only)

`Task` to `spawn_run` (parameters `agent`, `tasks`, `max_turns`, `isolate: "worktree"`, `model`, `reasoning_effort`, `backend`); `AskQuestion` to `ask_question` (lead only); chat transcripts to `search_chat_history`, `get_chat_session`, `memory_recall`; reflect output to `learn_add` or `~/.kiro/crew/skills/<name>/`; babysit and shipping polling to `gh pr view/checks --json` plus `cron_add`/`monitor_start` (run time unverified); todolist to an inline checklist; `/skill` names to `pstack-<skill>`.

## Not replaced, marked unavailable

- Per-role model rules (`pstack-models.mdc`, model slugs): removed. All helpers use the default model; a second model family only when the user names one.
- Cursor cloud agents, Automations, Cursor built-in skills (deslop, control-ui, control-cli, create-skill), `/loop`, Custom Modes, the Claude Code section of `poteto-help`: removed or rewritten with a "not available" note (`poteto-help`, `runtime.md`).
- Not generated (deferred, listed in `SYNC_REPORT.md`): `setup-pstack` (writes a Cursor rule file), `show-me-your-work` (its log script is not shipped). `pstack-show-me-your-work` is still named in 6 places (poteto-mode, figure-it-out, three playbooks, a recipe); the name does not resolve until it exists. The tests allow exactly these two names.
- Rows for `make-bot-ui`, `statechart`, `ketchup-video`, `setup-pstack`, `show-me-your-work` were deleted from the `poteto-help` table.
- Scripts (`watch-pr`, `worktree-audit.sh`, `bootstrap.ts`) stay excluded; the playbooks use `gh` and `git` prose instead.

## Checks

- `npm test`: 191 pass, 0 fail (186 before). New `tests/sync/poteto.test.mjs`: 22 playbooks and both agents exist, every playbook named in the list has a file, main capabilities appear as text (playbook selection, `spawn_run` delegation, swarm, interrogate, arena cross-judge, reflect to `learn_add`, independent verification, `gh` PR polling), every `pstack-<name>` and relative link resolves, index budget.
- `node tools/sync/index.mjs --check`: no changes (idempotent, run against a local clone with `--source git:`). `node tools/validate.mjs` and `node tools/generate.mjs --check` pass.
- Index budget: 57 skills, index rows total 20,521 chars with descriptions cut at 300, under 24,750. 19 descriptions exceed 300 characters and get cut; the opt-in prefix is in the first 100 characters. The 300-char row size is a model of the spike result, not a live Crew measurement.

## Risks

- Where the Conductor kickoff names `pstack-worker-contract`: unverified; the kickoff text must name it.
- `disable-model-invocation` has no Crew equivalent, so `pstack-poteto-mode`, `pstack-swarm` and others stay in the index; only the opt-in description prefix guards them. Untested.
- Project skill folder `.kiro/skills/` (verification skills) and `.kiro/steering/` (`no-prose`) are guesses of the Kiro layout, unverified.
- `spawn_run` run-time behavior, chat-history tool output format, and agent selection through `spawn_run(agent="pstack-poteto-agent")` are unverified; no live Crew run was made.
- About 20 prose phrases still say "subagent" and "model" in generic terms; Cursor wording not caught by the denylist may remain in less-read playbooks (`hillclimb`, `eval`, `runtime-forensics`). A grep for model slugs, cloud, transcripts and Cursor product names found none; a human read was not done.
- Installer end-to-end with agents not run (another worker owns `tools/installer/`); `release.json` agent entries pass the installer's checks through `npm test`.
- Node 20 not available locally (Node 26 used).
