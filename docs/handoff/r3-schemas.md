# R3 handoff: schemas, validators and scaffold

Implements ADR README "Implementation order" step 2. No sync, transform or installer behavior exists yet.

## What exists

| Path | Owner | Content |
|---|---|---|
| `package.json` | scaffold (shared) | `npm test`, `npm run validate`. ESM, Node >= 20, no dependencies. |
| `schemas/<name>.schema.json` | schemas (this step; extend only with ADR change) | One schema per data file. |
| `tools/lib/schema.mjs` | schemas | Tiny JSON-Schema subset engine. Unknown schema keywords throw. |
| `tools/lib/safe-path.mjs` | schemas | Path safety helpers (below). Sync engine and installer must use these. |
| `tools/lib/validators.mjs` | schemas | `validateX(data) -> string[]` plus `REGISTRY` (file -> validator). |
| `tools/validate.mjs` | validation (ADR-0010) | CLI. Today: schema checks over `REGISTRY`. Later work adds structural, reference, drift checks here. |
| `upstream/lock.json` | sync engine only (ADR-0004) | Real lock at the pin, 643 files. |
| `tests/*.test.mjs`, `tests/fixtures/<kind>/{valid,invalid}/*.json` | tests | One valid and several invalid fixtures per schema. |

Reserved, not created: `tools/sync.mjs`, `generate.mjs`, `install.mjs` (steps 3, 5), `rules/*.json` and `adapter/*` data files (step 4; the validators accept them once they exist), `generated/` (generator only).

Decisions beyond the ADRs (kept minimal): a top-level `schemas/` directory; every file has `"schema": 1`; schemas reject unknown properties (`additionalProperties: false`), so a new field requires a schema change reviewed with its ADR.

## Conventions

- Errors are strings `"<json-pointer>: <message>"`. An empty array means valid. `tools/validate.mjs` prints `STOP validation-failure: <error> [<file>]` per error and exits `3` (ADR-0005 format).
- Hashes are lowercase hex only: git blob/commit = 40 chars, SHA-256 = 64 chars.
- Every path-valued key or value is checked with `unsafePathReason` and collision-checked (`checkPathSet`).

## Path helpers (`tools/lib/safe-path.mjs`)

- `unsafePathReason(p)`: returns a reason or `null`. Rejects empty, NUL, backslash, absolute (`/x`, `C:`), non-NFC, empty segment (`a//b`, trailing `/`), `.` and `..` segments.
- `checkPathSet(paths)`: unsafe paths plus case/Unicode collisions (NFC + lower case).
- `resolveInside(root, rel)`: throws if `rel` is unsafe, escapes `root`, or any existing component (including the leaf) is a symlink. Missing targets are allowed. Callers must still re-check right before writing (time-of-check gap) and open with no-follow flags where possible.

## Schemas

All objects: unknown properties rejected; all listed fields required unless marked `?`.

### `upstream/lock.json` (`lock.schema.json`, ADR-0004)
`schema` (=1), `repository` (="cursor/plugins"), `path` (="pstack"), `commit` (40 hex, tree commit used to fetch), `last_pstack_commit` (40 hex, newest commit touching `pstack/`), `version` (informational), `license {spdx, file, blob}`, `files { "<path relative to pstack/>": {blob (40 hex git blob sha1), size (int >= 0)} }`.
Semantic: file paths safe and collision-free; `license.file` starts with `pstack/` and, minus that prefix, is in `files` with the same `blob`.
Current values: commit `3f7f415a493a0d5d42c8a178469f0146e8e7f6a1`, last_pstack_commit `aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb`, version 0.15.51, MIT, `pstack/LICENSE` blob `6b5400237fdf6545be0b8fae370d6f2fcff8fb25`. The `files` map was taken from the GitHub tree API for that commit (643 blobs, not truncated), blob SHAs as returned by GitHub. **Not re-verified by downloading bytes**; the sync engine's blob recomputation (ADR-0004 rule 2) is the check. File modes are not stored (5 upstream files are 100755, all under `scripts/`, which are excluded by ADR-0006).

### `generated/release.json` (`release.schema.json`, ADR-0008 item 3)
`schema`, `release`, `adapter_version`, `min_crew_version` (installer version gate, ADR-0011 item 6), `upstream {repository, commit, last_pstack_commit}`, `lock_sha256` (64 hex, hash of `upstream/lock.json` bytes; the generator defines the exact byte rule), `files { "<path relative to generated/>": {sha256, size, owner, source?} }`.
`owner` is one of `rules | append | split | port-only | override` (one owner per file, ADR-0006). Semantic: `port-only` must not have `source`; every other owner requires `source` (upstream path relative to `pstack/`).

### Installer manifest (`manifest.schema.json`, ADR-0011 item 3)
`schema`, `installer_version`, `release`, `upstream_commit`, `last_pstack_commit`, `scope` (`user | project`), `pinned?` (release string), `files { "<path relative to its root>": {root (`skills | agents`), sha256, mode (e.g. `"0444"`)} }`. Paths are read back from disk and must pass the same path checks before any write. Which directory `root` maps to is the installer's decision (ADR-0011), not stored here.

### `rules/substitutions.json` (ADR-0006 item 1)
`rules[]`: `id` (`[a-z0-9-]`, unique), `files` (regex over path relative to `pstack/`), `pattern`, `regex?` (bool, pattern is a regex when true), `replacement`, `rationale` (non-blank), `expect? {min}` (default 1, applied by the engine), `status` (`active`). Semantic: regexes compile.

### `rules/exclude.json`
`exclude[]`: `path` (glob; `*`/`**` allowed; no absolute, no `..`), `reason`. Unique paths.

### `rules/denylist.json`
`tokens[]`: `token`, `reason`. Unique tokens. (Per-file override exceptions are expressed in `overrides.json`, not here.)

### `rules/overrides.json`
`overrides[]`: `path` (upstream path), `kind` (`port-feature | policy`), `why`, `since`, `upstream_status`, `base_blob` (40 hex). The replacement text lives at `rules/overrides/<path>` (not checked by the schema; reference check belongs to `validate.mjs` later). Unique, safe paths.

### `rules/compose.json` (ADR-0006 items 5 to 7)
`entries[]`: `id`, `op` (`append | prepend | split | derive | port-only`), `rationale`, `owner_file`, then per op:
- `append`/`prepend`: requires `target`; `owner_file` under `adapter/append/`; no `source`/`output`/`sections`.
- `split`/`derive`: requires `source`, `output`, `sections[]` (each `{heading}` or `{start, end}`, not mixed); `owner_file` under `adapter/`; no `target`.
- `port-only`: requires `output`; `owner_file` under `adapter/port-only/`; no `target`/`source`/`sections`.
Field names `target/source/output/sections` are my choice; the ADR names only `id`, `rationale`, owner file.

### `adapter/capabilities.json` (ADR-0007)
`capabilities[]`: `mechanism` (unique), `status` (`native | mapped | dropped | unsupported`), `evidence` (`V | V-schema | D | ?`), `kiro?`, `note?`. Semantic (ADR-0007 evidence rule, strict): `native`/`mapped` require `kiro` and evidence `V` or `V-schema`. Relax in the schema file's semantic block if a later ADR allows `[D]` mappings.

### Not covered (no schema yet)
`adapter/names.json`, `models.json`, `agent.template.json`, `VERSION`: ADRs give no field list; not asked. Add when step 4 needs them.

## Instructions for the next workers

- Sync engine (step 3): import `validateLock`; write the lock only via the engine; call `resolveInside` for every path from the tree API; exit codes per ADR-0005. Fixture trees go under `tests/fixtures/sync/` (the `tests/fixtures/<kind>/` directories here are schema fixtures only; `tests/schemas.test.mjs` iterates the kinds it knows, so other folders do not collide).
- Installer (step 5): import `validateManifest`, `validateRelease`, `checkPathSet`, `resolveInside`.
- CI (step 8): run `npm test` and `npm run validate`.
- Adding a data file: add schema, validator, `REGISTRY` row, one valid and invalid fixtures, and an entry in `tests/schemas.test.mjs`.

## Test evidence

Run on Node v26.12.1 (Node 20 not available locally; code uses only `node:` built-ins and ESM, no Node 22+ APIs knowingly):

```
$ npm test
ℹ tests 64
ℹ pass 64
ℹ fail 0
$ npm run validate
ok upstream/lock.json
```

Coverage: 9 schemas, each with one valid and 3 to 10 invalid fixtures (57 fixture files) pinning the failure reason (bad SHA forms, `..`, absolute, case collision, license mismatch, missing rationale, bad regex, wrong owner, unverified mapping, and so on); schema-engine unit tests; symlink, traversal and collision tests for `safe-path`; the real lock; the CLI exit code.
