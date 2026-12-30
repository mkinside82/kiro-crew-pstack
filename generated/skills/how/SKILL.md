---
name: how
description: "Use only when the user or a pstack skill names how. Use for \"how does X work\", code walkthroughs before changing something, and placement / ownership / layering questions (\"where should this live\", \"which package owns this\", \"is this the right layer\"). Explains subsystem architecture, runtime flow, onboarding mental models. Use why for motivation."
---
<!-- generated-by: kiro-crew-pstack 0.1.0-dev from cursor/plugins@3f7f415a493a, do not edit -->

> **Loading a pstack skill.** `$<name>` in this port means the skill `<name>`. Read `<pstack root>/<name>/SKILL.md` with a file read. `<pstack root>` is `~/.kiro/crew/skills/pstack/` by default and `<dir>/.kiro/skills/pstack/` for a `--project <dir>` install. Only if you cannot read files, call `load_resource` with the id the catalogue lists for that skill, then `skill_search`. If none works, stop and tell your parent or the user. Crew expands `$<name>` only in a message a user types in the dashboard, so never hand a child or helper just `$<name>`: write the absolute path and "Read this file first".

# How

Explore the codebase to answer "how does X work?" questions.

If the scope is ambiguous, state your interpretation and explore. The user can redirect.

## 1. Explain

Spawn one subagent with `spawn_run` (there is no read-only parameter, so its brief says it must not write) that explores and explains in one pass. Give it the user's question and this brief:

> You are writing an architectural explanation for a senior engineer. Explore the codebase and write an explanation that a senior engineer unfamiliar with this area could read and walk away with a solid mental model. They should understand the architecture well enough to start working in it confidently. You have read-only access to the codebase.

## 2. Present

Present the subagent's output. Light edits for clarity or context from the conversation are fine. Do not substantially rewrite it.
