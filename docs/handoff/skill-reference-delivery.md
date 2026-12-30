# Skill reference delivery

Goal: a skill must load, and a delegation must work, with no `skill_search` and no `$` expansion.

## Choice
Option (b), one shared note in every upstream skill, plus a general delegation rule. Not (a) links: about 130 `$<name>` mentions sit in prose, descriptions and quoted example prompts, where a rewritten link would change meaning and break the user-facing `$<name>` examples. One note per skill is a single rule, applied by one substitution (`s-load-procedure` in `rules/substitutions.json`), so it cannot drift. Skill index size is unchanged (it uses descriptions only).

## Load procedure (in each skill, after the frontmatter)
1. Read `<pstack root>/<name>/SKILL.md` with a file read. Root: `~/.kiro/crew/skills/pstack/` by default, `<dir>/.kiro/skills/pstack/` for `--project <dir>`.
2. Only if file reads are unavailable: `load_resource` with the id the catalogue lists for that skill, then `skill_search`.
3. If none works, stop and tell the parent or user.

The `load_resource` id is written as "the id the catalogue lists". In this session's catalogue skills appear as `skill::<name>`, but that was seen in the worker's own catalogue, not in a pstack child, so it is not hard-coded.

## Delegation
`adapter/append/runtime.md` (Poteto Mode) now says, for any skill: never put `$<name>` or `skill_search` in a brief; give absolute paths and "Read this file first". This replaces the earlier Poteto-only line. The `worker.md` kickoff uses the absolute skill folder.

## Changes
- `rules/substitutions.json` (new rule), `adapter/append/runtime.md`, README.md and README.ja.md (known-limits line; README.md also points to the compatibility matrix for per-item reasons on what was not ported).
- Regenerated with `node tools/sync/index.mjs`. Nothing under `generated/` was hand-edited. Port-only skills (`user-rules`, `worker-contract`) do not carry the note.
- New test in `tests/sync/poteto.test.mjs`: every upstream skill has the procedure, and Poteto Mode carries the delegation rule.

## Tests
- `npm test`: 215 pass, 0 fail. `generate --check`, `validate`, `sync --check`: ok.

## Not verified
- A real child following the note in live Kiro Crew; the real `~/.kiro` was not touched.
- The `load_resource` id format inside a pstack child.

## Owner commands
```
node tools/install.mjs update
node tools/install.mjs doctor
```
