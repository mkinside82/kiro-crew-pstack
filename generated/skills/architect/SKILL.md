---
name: architect
description: "Use only when the user or a pstack skill names architect. Sketch types, signatures, and module structure before code, then stay in the loop while implementation fills in. Use for $architect, 'architect this', 'design this', or non-trivial work where jumping to code would lock in the wrong shape."
---
<!-- generated-by: kiro-crew-pstack 0.1.0-dev from cursor/plugins@3f7f415a493a, do not edit -->

> **Loading a pstack skill.** `$<name>` in this port means the skill `<name>`. Read `<pstack root>/<name>/SKILL.md` with a file read. `<pstack root>` is `~/.kiro/crew/skills/pstack/` by default and `<dir>/.kiro/skills/pstack/` for a `--project <dir>` install. Only if you cannot read files, call `load_resource` with the id the catalogue lists for that skill, then `skill_search`. If none works, stop and tell your parent or the user. Crew expands `$<name>` only in a message a user types in the dashboard, so never hand a child or helper just `$<name>`: write the absolute path and "Read this file first".

# Architect

Before writing code, trace every system the change touches, then sketch two different shapes for it (types, signatures, module boundaries) and pick the one where each piece of state has one owner, each task has one way to do it, and callers need to know least. Redesign instead of patching if workarounds repeat.

For a large or contested design, run the **arena** skill instead of sketching alone.
