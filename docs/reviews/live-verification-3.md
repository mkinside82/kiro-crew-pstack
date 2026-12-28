verdict: partial

# Live verification 3: explicit `$pstack-poteto-mode` loading, slash notation, unprefixed names

Date: 2026-12-28. Real `~/.kiro` with pstack-* installed. No code, generated files or `~/.kiro` were changed. Two `spawn_run` calls (the LLM budget): 0.32 + 0.92 = 1.24 credits as reported. No retries.

## 1. Own session resolution (no LLM call counted): PASS
- `skill_search(action='read', key='pstack-poteto-mode')` returned the skill. First lines: frontmatter `name: pstack-poteto-mode`, `description: Use only when the user or a pstack skill names pstack-poteto-mode. ...`, then `<!-- generated-by: kiro-crew-pstack 0.1.0-dev from cursor/plugins@3f7f415a493a, do not edit -->`. The body is 114 lines (12,045 bytes), readable by page.
- `skill_search` is a deferred tool: it must be loaded with `load_resource` before it can be called.

## 2. Child task `$pstack-poteto-mode <README abs path> を1行で要約して`: FAIL (not applied)
- Run a259cd0ca9dbe65f (agent `kirocrew-worker`, 2 turns).
- `tool_calls.jsonl`: (1) `work_brief` -> not_bound error, (2) `head -40 README.md`. No `skill_search`, no skill read.
- The answer was a plain one-line summary. It did not follow the Poteto Mode first-message rule ("restate the goal and the smallest change"). So there is no sign the skill body reached the child's context. I could not read the child's prompt, so "body injected but ignored" cannot be excluded; the observable behavior is that the skill was not followed.

## 3. Child task with "first `skill_search` read pstack-poteto-mode, then follow it": PARTIAL
- Run 4cb235f206bed69a (0.92 credits).
- `tool_calls.jsonl`: `work_brief` (not_bound), `head -40 README.md`, then `skill_search` call (failed: tool not loaded), `load_resource` of the schema, `skill_search(action='read', key='pstack-poteto-mode')` (succeeded, returned the first page).
- Behavior after load: the answer opened with the goal ("目的: README.mdの要約。最小の変更で足りるので、1行で返します。"), which matches the first-message rule. The child itself reported that it read the skill after doing the README read, not first, so the order instruction was not followed. It read only the first page (lines 0-5) of the skill; it did not read the rest of the body.
- Conclusion: an explicit instruction to call `skill_search` read works for a child, at the cost of an extra `load_resource` step. Applying the skill was shallow (one rule visible).

## 4. Why `$` did not work for the child (from the installed source, read-only)
- `kiro_crew/skills.py` defines the `$skillname` trigger: "A `$skillname` token anywhere in a user message explicitly loads that skill". Resolution is `skill_runtime/search.py::resolve_dollar_skills`.
- The only chat-path caller found is `dashboard/chat_turn/prompt_assembly.py` (line ~769, `skills.resolve_dollar_skills(message, project_dir, only=only)`), i.e. dashboard chat turns. I did not find a call in the `spawn_run` path (grep of `kiro_crew/*.py` by file name only; the spawn code was not read line by line). Child run 1 is consistent with this (no expansion). Treat "spawn_run does not expand `$`" as inferred, not proven.
- Observation in my own session: after the child completion event whose text contained `$pstack-poteto-mode`, the next turn's context showed a `[Skill: pstack-poteto-mode]` block with the full body. So `$` expansion works on a message that reaches a session through the dashboard chat turn, including a completion event that quotes the token.
- Practical rule: put `$pstack-poteto-mode` in the message the user (or the conductor, via session_send) sends to a session. For a `spawn_run` child, put the explicit `skill_search read` instruction in the task text.

## 5. Slash notation `/pstack-poteto-mode`: not found
- `kirocrew --help`: no skill or slash subcommand. `kirocrew skills` offers only `list` and `show` (pending candidates). `kirocrew skill` is an invalid command.
- `kiro_crew/docs/*`: "slash" appears only for Slack/Discord/Feishu channel commands (`/kirocrew dashboard`, `/kirocrew help`, owner-only slash commands). `skills/kirocrew-commands/SKILL.md` documents the same. No doc describes `/<skill>` loading in the dashboard.
- `docs/skills.md` and the source comment describe `$skillname` only. The tool description of `skill_search` also says "`$skillname` explicitly loads a skill".
- https://kiro.dev/docs/crew fetched with a "slash" search: 0 matches (the fetch returned 111 bytes, so this is weak evidence: the page may be a JS shell).
- Not checked: the dashboard chat input UI for a `/` menu (needs a running browser, and no LLM-free way was used).
- Conclusion: Crew's native explicit-load notation is `$<skill>`. A `/` notation was not found in docs, CLI or source; the LLM call reserved for it was not used on `/`.

## 6. Unprefixed name (`$poteto-mode`)
- Resolution rule (`resolve_dollar_skills`): a qualified token matches the full key; an unqualified token matches the **leaf** (last path segment) of an enumerated skill key, case-insensitive, and only if exactly one skill has that leaf. Ambiguous leaves stay unresolved. Source: `skill_runtime/search.py`.
- So `$poteto-mode` resolves only if a skill whose key ends in `poteto-mode` exists. Installed keys today are `pstack-poteto-mode` and `pstack-poteto-help`; `$poteto-mode` would match nothing now (inferred from the rule, not run).
- Collision check in `~/.kiro/crew/skills` and `skills/imported`: no skill named `poteto-mode`, `poteto-help`, `why`, `how`, `unslop`, `architect`, `arena`, `swarm`, `teach`, `recall` or `reflect` without the prefix (checked by exact-name listing; `skills/imported` listing for those names was empty). `~/.kiro/skills` has no `poteto*`/`why`/`how`. Not checked: the other 49 pstack leaf names versus every installed skill, and project-level `.kiro/skills` of other projects.
- Options (not done, nothing was changed): (a) install aliases such as `poteto-mode` next to `pstack-poteto-mode`: works with `$poteto-mode`, but two copies of one body and the "use only when named" description would need care; short names like `why`/`how`/`recall`/`reflect` are generic and a user or built-in skill with the same leaf makes the token ambiguous and silently unresolved. (b) keep the prefix: no collision risk, longer to type. Recommendation: alias only `poteto-mode` (and maybe `poteto-help`), keep the rest prefixed.

## Failures / permission errors
- First child `work_brief` in both runs: not_bound (expected for a plain child).
- Run 2: `skill_search` call failed once because the tool was not loaded; the child recovered with `load_resource`.
- kiro.dev fetch returned almost no content (see 5).

## Not checked
- Whether `spawn_run` ever expands `$` (spawn code not read in full; the child's prompt was not visible).
- A `/` menu in the dashboard UI.
- Conductor-level skill selection.
