---
name: setup-pstack
description: Use only when the user or a pstack skill names setup-pstack. Choose which model pstack uses per role and at what reasoning effort, then write the steering file that poteto-mode, arena, swarm and interrogate read.
---
<!-- generated-by: kiro-crew-pstack 0.1.0-dev from port-only, do not edit -->

# Setup pstack

> **Loading a pstack skill.** `$<name>` in this port means the skill `<name>`. Read `<pstack root>/<name>/SKILL.md` with a file read. `<pstack root>` is `~/.kiro/crew/skills/pstack/` by default and `<dir>/.kiro/skills/pstack/` for a `--project <dir>` install. Only if you cannot read files, call `load_resource` with the id the catalogue lists for that skill, then `skill_search`. If none works, stop and tell your parent or the user. Crew expands `$<name>` only in a message a user types in the dashboard, so never hand a child or helper just `$<name>`: write the absolute path and "Read this file first".

Write `~/.kiro/steering/pstack/models.md`, a Kiro Crew steering file (loaded into every session) that sets pstack's model per role.

## Steps

### 1. Detect available models

Run `kirocrew models --json` and use the `name` values as the only valid slugs. Never write a slug that is not listed. `inherit` (leave `model` unset, so the helper runs on the default model) is always valid; `auto` is also a listed id. A `model` pin applies only on the default backend. Gemini is not in the Crew list, so a panel cannot include it; tell the user once.

### 2. Load current state

If `~/.kiro/steering/pstack/models.md` exists, read it. Its `# budget` line and role values are the current choices. Drop any line whose role is not in step 5.

### 3. Budget, map and confirm

Ask for a budget with `ask_question`, naming the current one:

- `large — xhigh reasoning`
- `medium — high reasoning`
- `small — medium reasoning`

The budget sets `reasoning_effort` for every role: `xhigh`, `high` or `medium`. Effort is a separate `spawn_run` parameter, not part of the slug. Show every role with its model and effort and ask whether to accept or change roles, offering the detected models plus `inherit`. For panel roles (`arena runners`, `interrogate reviewers`) the value is a list and one helper runs per entry. `arena cross-judge pool` is a list too, but Arena runs one judge: the first entry whose family differs from the parent's. Claude models are one family. An `inherit` entry never judges. `swarm workers` is the default for every worker unless a race names a model per arm.

### 4. Validate

Every real slug must appear in `kirocrew models --json`. If one does not, stop and ask again.

### 5. Write the file

Overwrite the whole file so re-runs stay idempotent. Shape:

```
# pstack model configuration. One line per role. Delete a line to fall back to the default model.
# `inherit` as a value: pass no `model` to spawn_run. Entries in a panel list still count toward its fan-out.
# Every helper also gets `reasoning_effort` from the budget line.
# budget: large (xhigh)
feature, refactoring: claude-opus-5.5
bug-fix: claude-opus-5.5
perf-issue: claude-opus-5.5
hillclimb: claude-opus-5.5
judgment and prose: claude-opus-5.5
arena runners: claude-opus-5.5, gpt-5.6-sol, grok-4.7
arena cross-judge pool: gpt-5.6-sol, claude-opus-5.5, grok-4.7
swarm workers: claude-sonnet-5.5
interrogate reviewers: claude-opus-5.5, gpt-5.6-sol, grok-4.7
```

Use only slugs that step 1 listed; the shape above is an example. Setting `reasoning_effort` starts each helper as its own process, which costs memory and start time.

### 6. Confirm

Tell the user the file was written and applies to new sessions. Re-running this skill updates it. Saving the file is the only write; never push or open a PR for it.
