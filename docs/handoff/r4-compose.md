# R4 handoff: compose engine, overrides, missing schemas, attribution files

Closes items 1, 2, 7, 8, 9 of "Remaining work" in `docs/handoff/r3-sync.md`. Node >= 20 built-ins only, no LLM. No Poteto Mode text exists yet: the engine is proven on fixtures, the real `rules/compose.json` comes next round.

## What changed

| Area | Change |
|---|---|
| `tools/sync/compose.mjs` (new) | Pure text ops: `extractSection`, `appendText`, `prependText`. |
| `tools/sync/generate.mjs` | Applies overrides, then `rules/compose.json` entries in file order. Adds repo-root `NOTICE.md` and `LICENSE-upstream-pstack` (returned as `build.rootFiles`). |
| `tools/sync/rules.mjs` | Validates `compose.json` / `overrides.json`, reads the adapter-owned files they point to (regular file, UTF-8, LF, non-empty, no symlink). The old "compose/override present, stop" guard is gone. |
| `tools/sync/index.mjs` | Writes and `--check`s the two root files. `main(argv)` is now exported. |
| `tools/sync.mjs`, `tools/generate.mjs` (new) | The CI entry points named in `docs/handoff/r3-ci.md` (see "CI contract"). |
| `schemas/include.schema.json`, `schemas/adapter.schema.json` (new) | Plus `validateInclude`, `validateAdapter` and two `REGISTRY` rows in `tools/lib/validators.mjs`. `generate` is now allowed for classes C1 to C4 (was C1 only); C5 cannot be generated. |
| `tools/lib/matrix.mjs` (new) | Matrix 4.3 Class-column parser and the matrix-vs-rules checker. |
| Tests | `tests/sync/compose.test.mjs`, `tests/sync/ci-contract.test.mjs`, `tests/matrix-vs-rules/`, fixtures for include and adapter, rows added in `tests/schemas.test.mjs`, one obsolete test removed from `tests/sync/sync.test.mjs`. |
| Generated | Repo root `NOTICE.md` and `LICENSE-upstream-pstack` (byte-equal to `generated/licenses/LICENSE-upstream-pstack`). `generated/` and `SYNC_REPORT.md` are unchanged. |

## Rule notation (`rules/compose.json`)

Schema `compose.schema.json` is unchanged. Each entry: `id`, `op`, `rationale`, `owner_file`, plus the fields of its op. Entries apply in file order, after substitutions and frontmatter normalization.

```json
{ "schema": 1, "entries": [
  { "id": "runtime", "op": "append", "rationale": "Conductor rule (ADR-0009)",
    "owner_file": "adapter/append/runtime.md", "target": "skills/poteto-mode/SKILL.md" },
  { "id": "head", "op": "prepend", "rationale": "...",
    "owner_file": "adapter/append/head.md", "target": "skills/alpha/SKILL.md" },
  { "id": "worker", "op": "split", "rationale": "worker contract as its own skill",
    "owner_file": "adapter/split/worker.md", "source": "skills/poteto-mode/worker.md",
    "output": "skills/pstack-worker-contract/SKILL.md",
    "sections": [ { "heading": "## Worker" },
                  { "start": "<!-- contract:start -->", "end": "<!-- contract:end -->" } ] },
  { "id": "user-rules", "op": "port-only", "rationale": "ADR-0011",
    "owner_file": "adapter/port-only/user-rules.md", "output": "skills/pstack-user-rules/SKILL.md" }
] }
```

Semantics:

- **append / prepend.** `target` is an upstream path that must be a `generate` file. The owner file text is added at the end (append) or right after the `generated-by` marker line (prepend), behind an `<!-- adapter:append <id> -->` line. The anchor is the marker line; if the target is gone or not generated, the run stops. There is no `base_blob`: upstream edits to the target flow through. Release owner: `append`, `source` = target.
- **split / derive.** `source` is any non-excluded upstream `.md`; substitutions apply to it first. Each section is chosen by `heading` (exact full heading line such as `## Worker`, ends at the next heading of the same or higher level, headings inside code fences ignored) or by `start` + `end` (exact lines, content between them, markers excluded, start before end). A section that matches zero times (removed or renamed) or more than once (ambiguous) or is empty stops the run. Output = owner file text (adapter-owned frontmatter for `SKILL.md`: flat, keys from the adapter keep list, `name` equal to the output directory, a description) + sections joined by a blank line. `derive` behaves like `split`. Release owner: `split`, `source` = upstream source.
- **port-only.** The owner file is the whole output (marker added after the frontmatter). No upstream source, never compared with upstream. Release owner: `port-only`.
- Outputs must live under `skills/pstack-<name>/`. An output that equals any existing generated file stops (one owner per file). Append or prepend onto an override stops.
- All composed text goes through the same denylist, unknown-skill-reference and slash-command checks as generated text.

## Overrides (`rules/overrides.json`)

Schema unchanged. The replacement text is `rules/overrides/<path>` (for `skills/alpha/SKILL.md`: `rules/overrides/skills/alpha/SKILL.md`), with adapter-owned frontmatter like a split output. The path must be a `generate` file. If `upstream/lock.json` lists a blob other than `base_blob` for that path, the run stops ("override base_blob ... is stale: a human must re-base"). Substitutions are not applied to override text. Release owner: `override`. No override exists in the repo today.

## Attribution files (ADR-0014)

`node tools/sync/index.mjs` writes `NOTICE.md` (upstream, author, license, commit-pinned link, what changed, table of port-authored owner files from compose and overrides) and `LICENSE-upstream-pstack` (locked blob bytes, hash checked). `--check` fails with `generated-drift` when either differs, is missing, or is a symlink. `tools/generate.mjs --check` also verifies them offline.

## CI contract (item 9)

`.github/` is untouched. `docs/handoff/r3-ci.md` expects these commands, and they now exist:

| CI calls | Provided by | Behavior |
|---|---|---|
| `node tools/sync.mjs <40-hex>` | `tools/sync.mjs` -> `--update <sha>` | Writes `generated/`, lock, `NOTICE.md`, `LICENSE-upstream-pstack`, `SYNC_REPORT.md`. Needs `GH_TOKEN` (gh source). |
| `node tools/sync.mjs --dry-run` | `tools/sync.mjs` -> `--check` | Differs from the contract text only in strictness: exits 3 on drift, as the contract requires ("exits 0 when lock and generated agree"). Needs network. |
| `node tools/generate.mjs --check` | `tools/generate.mjs` | Offline: release.json vs files (hash, size, extra, missing, symlink), `lock_sha256`, locked license blob, root and installed license equal, `NOTICE.md` names the locked commit. It does not re-derive from upstream bytes (those are not on disk); that is `npm run sync:check`. |
| `npm test`, `npm run validate` | `package.json` | `npm test` now includes `tests/matrix-vs-rules`. `validate` covers `rules/include.json` and `adapter/adapter.json`. |

Left for the CI owner: `ci.yml` still has `REQUIRE_TOOLS: "0"` and may now flip to `"1"` (both tools exist). The artifact allowlist in `verify-artifact.sh` already permits `NOTICE.md` and `LICENSE-upstream-pstack`; `SYNC_REPORT.md` is not in it, which matches the contract (untracked, PR body).

## matrix-vs-rules

`tools/lib/matrix.mjs` reads the Class column of every table in matrix section 4.3 (24 principles take C1 from their heading) and checks, for each of the 60 upstream skills: it has a row; C5 rows are excluded and not generated; other rows have exactly one include entry with the same class (rows such as "C1 (`why`, `teach`), C3 (`how`)" are resolved per skill); C1 is `generate`; nothing is both generated and excluded. Each `compose.json` entry needs the matching `[append]` / `[split]` tag in the matrix row of its skill (port-only entries have no upstream row and are skipped). Agents, playbooks and section 4.4 are not checked (no per-file Class table that maps to a rule path).

## Tests

`npm test`: **182 pass, 0 fail** (was 120). Node v26 locally; Node 20 not available.

- `tests/sync/compose.test.mjs` (32): outputs and owners for all four ops; heading ends and code fences; marker sections; idempotence; determinism (reversed order, fake clock); `--check` drift on a composed file; upstream edits flow through `--update` without a stop; stops with nothing written for: target gone, target deferred, heading renamed, heading duplicated, end marker gone, markers reversed, owner file missing/empty/CRLF/symlink, output collisions (with a rules file, between two entries, outside `skills/pstack-*`), bad frontmatter name or key or none, denylisted token and unknown skill in adapter text, schema failure, excluded source, an upstream edit that removes a split section during `--update` (lock untouched); overrides: replaces while `base_blob` matches, stale `base_blob` stops, non-generate path stops, append onto an override stops, missing replacement stops; root `NOTICE.md` / license generated, listed, drift, missing, symlink.
- `tests/matrix-vs-rules` (10): the committed matrix and rules agree; 60 skills all have rows; mutation tests for C5 not excluded, C1 excluded, C1 deferred, class mismatch, missing include, unknown upstream skill, generated+excluded, owner tag, per-skill mixed classes.
- `tests/sync/ci-contract.test.mjs` (7), 13 new schema fixtures.
- Real repo: `node tools/sync/index.mjs` against GitHub: "42 generated files, +0 ~0 -0" (generated output unchanged), root files created. `node tools/generate.mjs --check` and `node tools/sync.mjs --dry-run` exit 0. `npm run validate` ok.

## Open points

- The split owner-file format (text with frontmatter, sections appended) is my reading of the matrix row "adapter-owned frontmatter, helper-cap text appended"; the compose schema only names a path. If the next round wants helper-cap text after the sections, add a second owner file or a `suffix` field (schema change).
- A prepend onto a `SKILL.md` lands after the marker, i.e. after the frontmatter, before the upstream body. Whether Crew treats text before the first heading differently is untested.
- Matrix sections 4.1 (playbooks) and 4.2 (agents) are not checked against the rules; `agents/**` still has no engine support (R3 item 4).
- `generate` for classes C2 to C4 is now accepted by the schema, but the 19 deferred entries stay `defer` until their substitution rules exist (R3 item 3).
- Not run: Node 20, a live Crew install, a real `compose.json` (none exists yet), `ci.yml` with the new tools.
