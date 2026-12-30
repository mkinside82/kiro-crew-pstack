# Handoff: invocation (parity-gaps rows 10, 11, 12, 33, 34, plus the agent-modified-by-another-tool fix)

## Per row
- **11 slash commands**: done. The installer now writes `~/.kiro/prompts/<name>.md` per upstream skill (55 of 57; port-only `worker-contract` and `user-rules` skipped), `slash_command: true`, upstream names, no prefix. Body: read `<pstack root>/<name>/SKILL.md`, request is `{arg}`. Built-in collision (list copied from `_RESERVED_TOKENS` + `/plain`, Crew 0.17.1) or an existing prompt/agent of the same name stops the install with nothing written. Manifest root `prompts`; update, uninstall, rollback, doctor cover them. User scope only (Crew reads slash prompts from `~/.kiro/prompts` only; project scope prints a note).
- **12 `poteto` agent**: done. Template `adapter/agents/poteto.json`; installer fills the absolute skill path (the prompt says: read poteto-mode SKILL.md, follow it all chat). No `tools` key, so the chat keeps normal tools. Passes `checkAgent` and `kirocrew agent validate`; joins agent-name collision detection.
- **10, 33**: no change. Evidence (`KC/docs/skills.md`): `inject_on_trigger: false` only turns a trigger hit into a one-line pointer, and triggers only run when `skills.max_triggered` > 0 (default 0), so nothing is auto-injected by phrase today. Neither key hides a skill from the index, so the description prefix stays the only guard. `triggers`/`repo_scope` cannot express a `*.ts` file glob; not added.
- **34 doctor**: done. Estimates pstack index rows (`- pstack/<name>: <desc cut at 300>`, from `kiro_crew/skills_selection.py` `_SHORT_DESC_CHARS` and `context_assembly/budget.py` `_SKILLS_CAP` 24,750) and warns above 60%. Real release: about 16,029 chars, 65%, so it warns. Limit: counts only pstack rows, not Crew's own skills, and ignores a raised `skills.index_budget_chars`.
- **Steering: agents changed by another tool (Orca hooks)**: `update` keeps a modified file when our new content equals the last installed content ("locally modified by another tool, kept"), writes no `.pstack-new`, and deletes a stale `.pstack-new` only if it equals our content. Manifest entry gets `kept_local: true` (schema updated), and `doctor` warns instead of FAIL. New `adopt <path>` records the file's current hash, drops `kept_local`, deletes `<path>.pstack-new`. The local file is never overwritten.

## Evidence
- `npm test`: see the final report (6 new tests in `tests/installer/invocation.test.mjs`: prompts and agent written and removed, built-in collision stops with nothing written, existing prompt/agent stops, rollback, keep-local plus doctor warn plus adopt, adopt refuses unmanaged path).
- Real release in a temp prefix with real `kirocrew 0.17.1`: install OK, 55 prompts, `doctor` healthy (with the 65% warning), `kirocrew agent validate poteto.json` 0 problems. `generate --check`, `validate`, `sync --check` pass.

## Not verified
- That Crew expands `/why` live (needs a Crew session; documented in `steering-and-hooks.md`). `/poteto-mode` inside a conductor chat unchecked.
- The reserved list is a static copy; a newer Crew may reserve more names.
- `kept_local` entries show as modified in `status` counts.

## Owner terminal commands (this environment: Orca added hooks to agents, two `.pstack-new` files exist)
Run outside Crew, in `/Users/mk/dev/personal/kiro-crew-pstack` after pulling:
```
node tools/install.mjs update --dry-run     # review
node tools/install.mjs update               # keeps hooked agents, removes the identical .pstack-new files, adds prompts and the poteto agent
node tools/install.mjs doctor               # expect healthy, with warns
```
If `update` leaves a `.pstack-new` that differs from your file and you want to accept your file anyway:
```
node tools/install.mjs adopt ~/.kiro/agents/poteto-agent.json
node tools/install.mjs adopt ~/.kiro/agents/comment-sicko.json
```
`update` also writes the new `poteto` agent; Orca may add hooks to it later, which `update` now tolerates. The `.bak` files Orca left are not ours; delete them yourself if unwanted.
