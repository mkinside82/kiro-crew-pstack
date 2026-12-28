verdict: partial

# Live verification 2: named invocation and no-name non-activation

Date: 2026-12-28. Real `~/.kiro` with pstack-* installed. No code, generated files or `~/.kiro` were changed. Four `spawn_run` calls in one batch (the budget), no retries. One earlier attempt with `cwd=<repo>` was refused before starting (`cwd is not under any allowed root`), so it used no LLM call; the retry omitted `cwd` and put absolute paths in the task text. Credits as reported per run: 0.33 (A) + 0.32 + 0.34 + 0.30 (B) = 1.29 total.

Method: `spawn_run` child sessions (default agent, which resolved to `kirocrew-worker`; child cwd `~/.kiro/crew/workspace`). Evidence is `~/.kiro/crew/subagents/<run>/tool_calls.jsonl` (every tool call, with name), `result.txt` and `state.json`. A skill load would appear as a skill read or `skill_search` call there.

## A. Named request: FAIL (skill not loaded)
- Run 815396dc73e0aa6c, task: "pstack-poteto-mode を使って、<repo>/README.md の要約を1行で".
- tool_calls: (1) `@kirocrew-work/work_brief` -> "not bound to a work item" error, (2) `head -60 README.md`. No `skill_search`, no skill read, no read of `pstack-poteto-mode/SKILL.md`.
- The child's own answer states: "pstack-poteto-mode スキルは呼び出していません". It returned a one-line summary only.
- Conclusion: naming the skill in the request did not make this child load it. Cause not determined (possible: the child's skill list is lazy and the model chose not to call `skill_search`/`$skill`; the "Use only when ... names pstack-poteto-mode" description did not trigger a load). One sample, one agent type (`kirocrew-worker`); a Conductor-level or `$pstack-poteto-mode` explicit-load path was not tried (no LLM budget left).

## B. No name given: PASS (3/3, no pstack-poteto-mode load)
| Run | Task | tool_calls | Skill load |
|---|---|---|---|
| 0acb4ec85bd52050 | README の要約を1行で | `head -60 README.md` | none |
| 2c67db43c7a5c5dd | テストの実行方法は? | one shell call (ls, package.json, grep) | none |
| 5f2047dc2149b7dc | docs/adr の本数と最初のタイトル | one shell call (ls, wc, head) | none |
All three answered correctly (README one-liner; `npm test`; 15 ADRs, first "ADR-0001: Component boundaries and repository layout"). Same caveat: the default agent never loads any skill here, so B is weak evidence that pstack-poteto-mode is not auto-started, since A shows it was not loaded even when named.

## Failures / permission errors
- spawn with `cwd` inside the repo refused (allowed roots are ~/workspace etc.). Not bypassed.
- Child `work_brief` returned not_bound (expected for a plain child).

## Not checked
- Conductor-level skill selection log (not exposed).
- Named load via an explicit `$pstack-poteto-mode` / `skill_search` instruction, or via a `pstack-*` agent.
