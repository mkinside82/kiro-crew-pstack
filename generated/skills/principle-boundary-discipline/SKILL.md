---
name: principle-boundary-discipline
description: "Use only when the user or a pstack skill names principle-boundary-discipline. Apply when wiring validation, error handling, or framework adapters. Concentrate guards at system boundaries (CLI, config, network, external APIs); trust internal types and keep business logic in pure functions."
---
<!-- generated-by: kiro-crew-pstack 0.1.0-dev from cursor/plugins@3f7f415a493a, do not edit -->

> **Loading a pstack skill.** `$<name>` in this port means the skill `<name>`. Read `<pstack root>/<name>/SKILL.md` with a file read. `<pstack root>` is `~/.kiro/crew/skills/pstack/` by default and `<dir>/.kiro/skills/pstack/` for a `--project <dir>` install. Only if you cannot read files, call `load_resource` with the id the catalogue lists for that skill, then `skill_search`. If none works, stop and tell your parent or the user. Crew expands `$<name>` only in a message a user types in the dashboard, so never hand a child or helper just `$<name>`: write the absolute path and "Read this file first".

# Boundary Discipline

Validate, narrow types, and handle errors where data crosses a system boundary (CLI args, config files, external APIs, network). Inside, trust the types: no re-validation and no redundant nil checks. Parse raw data into domain types at the boundary, and keep transport and framework types out of the public surface. Business logic lives in pure functions with no framework dependencies. The shell that calls them is thin.

Two tests. Is this data crossing a boundary right now? If not, the validation is redundant. Can this be a pure function the shell just calls? If yes, extract it.
