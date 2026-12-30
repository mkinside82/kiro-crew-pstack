---
name: principle-type-system-discipline
description: "Use only when the user or a pstack skill names principle-type-system-discipline. Apply when designing types, reviewing a function signature, or writing code in any statically-typed language. Make illegal states unrepresentable, brand semantic primitives, parse external data at boundaries, exhaust variants, derive from authoritative schemas."
---
<!-- generated-by: kiro-crew-pstack 0.1.0-dev from cursor/plugins@3f7f415a493a, do not edit -->

> **Loading a pstack skill.** `$<name>` in this port means the skill `<name>`. Read `<pstack root>/<name>/SKILL.md` with a file read. `<pstack root>` is `~/.kiro/crew/skills/pstack/` by default and `<dir>/.kiro/skills/pstack/` for a `--project <dir>` install. Only if you cannot read files, call `load_resource` with the id the catalogue lists for that skill, then `skill_search`. If none works, stop and tell your parent or the user. Crew expands `$<name>` only in a message a user types in the dashboard, so never hand a child or helper just `$<name>`: write the absolute path and "Read this file first".

# Type System Discipline

Make the compiler reject impossible states, mismatched primitives, and unhandled variants.

- **Brand semantic primitives.** If two arguments share a primitive type but mean different things, give each its own type. Validate once at creation.
- **External data is untyped until parsed.** JSON, RPC payloads, CLI args, config, environment variables, and database rows go through a parse function at the boundary that returns the typed model.
- **Derive types from authoritative schemas.** When a schema file owns a shape, derive the type from it instead of hand-rolling a parallel one.

For TypeScript syntax, see the **typescript-best-practices** skill.
