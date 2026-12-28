# R3 handoff: sync engine, deterministic transform, C1 skill generation

Implements ADR README "Implementation order" steps 3 and 4 for matrix class C1 only. No LLM, Node >= 20 built-ins only.

## Commands

```
node tools/sync/index.mjs                      # regenerate generated/ from upstream/lock.json (+ SYNC_REPORT.md when something changed)
node tools/sync/index.mjs --check              # regenerate in memory, exit 3 on any difference (extra/missing/changed file, symlink)
node tools/sync/index.mjs --dry-run            # print the report, write nothing
node tools/sync/index.mjs --update <40-hex>    # take a new upstream commit: new lock + regenerate (separate mode, ADR-0004 rule 3)
  --source gh            (default) GitHub API through `gh api`; blobs cached by hash in $TMPDIR/kcp-sync-blobs
  --source git:<dir>     local clone of cursor/plugins (git plumbing only)
  --report <file>        report path relative to the repo root (default SYNC_REPORT.md)
npm run sync / npm run sync:check / npm test
```

Exit codes and the `STOP <code-name>: <reason> [<where>]` line follow ADR-0005: 2 unsupported or unclassified input, 3 validation failure or generated drift, 4 network or API, 1 internal. Every check runs before the first write, so a stop writes nothing. `generated/` is replaced by a staged directory rename, then the lock, then the report.

## What a run does

1. Read and validate `upstream/lock.json` and `rules/*`, `adapter/adapter.json`. Compose or override entries stop the run (not implemented yet).
2. Fetch the tree at the target commit (`pstack/` subtree, truncation is an error). Reject symlinks (mode 120000), submodules, odd modes, unsafe paths and case/NFC collisions (`tools/lib/safe-path.mjs`). At the locked commit the live tree must equal the lock exactly (blob, size, path set).
3. Classify every upstream path exactly once: license, `rules/exclude.json` (wins over defer), `rules/include.json` (`generate` or `defer`, matrix class). No match or two matches stops the run. Exclude plus generate on one path stops.
4. For `generate` files: recompute the git blob hash and size of the downloaded bytes, enforce the size cap (1 MiB, `adapter.json`), UTF-8, no NUL, no CR. Apply `rules/substitutions.json` in order. Each rule must match at least `expect.min` (default 1) times in total, else exit 2 (reworded anchor).
5. Normalize `SKILL.md` frontmatter: flat `key: value` lines only; `name`/`description` kept, `disable-model-invocation`, `paths`, `icon`, `color`, `model`, `is_background` dropped, any other key stops the run; `name` must equal the directory and becomes `pstack-<name>`. Where upstream had `disable-model-invocation: true`, the description gets the ADR-0007 opt-in prefix "Use only when the user or a pstack skill names pstack-<name>. " (no colon, so plain YAML stays valid). Then the marker `<!-- generated-by: kiro-crew-pstack <release> from cursor/plugins@<sha12>, do not edit -->` follows the frontmatter.
6. Output checks: denylist tokens (hard failure), every `pstack-<x>` reference must be a generated skill or a known deferred skill (listed in the report), slash commands naming an upstream skill stop the run.
7. Port-only files: `licenses/LICENSE-upstream-pstack` (locked bytes, hash checked against the lock) and `licenses/NOTICE.md`. Then `release.json` (sorted keys, owner and source per file, `lock_sha256` = SHA-256 of the raw lock bytes), validated with `validateRelease`.
8. `--update`: license blob change stops (exit 2, human review); new lock has `last_pstack_commit` from `commits?path=pstack`, `version` from `plugin.json`; the report lists added, modified, removed and renamed (same blob) upstream paths.

Determinism: no clock, no host paths, all collections sorted by code unit. Tests reverse input order and fake `Date.now`.

## Files and ownership

| Path | Content |
|---|---|
| `tools/sync/{index,fetch,tree,generate,rules,report}.mjs` | engine (`runSync` is the library entry; the CLI wraps it) |
| `tools/lib/{errors,hash,glob,frontmatter}.mjs` | shared helpers added by this item |
| `rules/substitutions.json` | 6 rules (slash command `Use for /x`, relative links, principle and skill references, `pstack-how` in `why`) |
| `rules/exclude.json` | the ADR-0006 list plus README, `.gitignore` (matrix C5) |
| `rules/denylist.json` | 12 tokens from matrix 2.3 |
| `rules/include.json` | new file, no schema yet: one entry per skill dir with matrix class and action |
| `adapter/adapter.json` | new file, no schema yet: release `0.1.0-dev`, adapter_version `1`, min_crew_version `0.17.0`, frontmatter lists, size cap |
| `generated/` | 38 skills (39 files), `licenses/` (2), `release.json` |
| `SYNC_REPORT.md` | report from the first generation (committed; rewritten only when `generated/` or the lock changes) |
| `tests/sync/` | `helpers.mjs` (fake upstream world), `sync.test.mjs`, `update.test.mjs` |

## Result at lock 3f7f415a493a0d5d42c8a178469f0146e8e7f6a1

- Generated: 24 `principle-*` plus `why, teach, bro, in-your-own-words, sharpen, reframe, unslop, technical-writing, architect, tdd, blast-radius, benchmark-checklist, correct, typescript-best-practices` (38 skills, 39 upstream files), + 2 license files + `release.json` = 42 files, 196 KB.
- All 643 upstream files are classified: 39 generated, 1 license, 51 deferred (20 entries), 552 excluded.
- Run twice: second run "no changes". `--check` passes with `--source git:` and with the default `gh` source (about 25 s, 40 blobs downloaded, blob hashes verified).
- Substitution matches: slash 6, link 1, principle ref 5, skill ref 4, code ref 19, why-desc 1.

## Tests

`npm test`: 120 pass, 0 fail (Node v26.12.1 locally; Node 20 not available, only `node:` built-ins used). `tests/sync` has 37 tests: generation and release.json; idempotence; determinism (reversed order, fake clock); `--check` drift (edit, extra, missing, symlink); `--dry-run`; and stops with nothing written for symlink, submodule, odd mode, `..`, absolute path, case collision, NFC collision, oversize file, hash mismatch, truncated blob, invalid UTF-8, CRLF, reworded anchor, unknown frontmatter key, nested frontmatter, name mismatch, denylisted token, unclassified file, unknown skill reference, unmapped slash command, tree vs lock mismatch, compose/override files present, network stop. `--update` tests cover the success path (lock, report, rename detection, fixed point) and stops on unclassified file, license change, reworded anchor, new symlink. Two tests check the committed `generated/` offline against `release.json`, the lock, the license blob and the denylist.

## Not generated: unsupported in this run (from SYNC_REPORT.md)

C3/C3+C2/C3+C4: `poteto-mode` (25 files), `poteto-help`, `figure-it-out`, `automate-me`, `swarm`, `arena`, `interrogate`, `how`, `recall`, `ketchup`, `no-comments`, `create-verification-skill`, `maintain-verification-skill`, `create-formal-verification-skill`, `maintain-formal-verification-skill`, `reflect`, `no-prose`, `show-me-your-work`, and `agents/**` (2 JSON). C4: `setup-pstack`. C5 (excluded with reasons): `ketchup-video`, `make-bot-ui`, `statechart`, `automations/benny`, scripts, docs, assets, manifests, README.

## Remaining work for Poteto Mode (C3/C4)

1. Compose engine: `rules/compose.json` ops `append`/`prepend` (anchor must exist), `split`/`derive` (heading or start/end markers; stop when a section disappears), `port-only` (files from `adapter/port-only/`). Today any entry in `compose.json` or `overrides.json` stops the run. Needs a decision on how release.json owners `append|split|port-only` map to files.
2. `overrides.json` handling (`base_blob` stop) if any override is ever needed.
3. Substitution rules for about 400 Cursor-token hits in `poteto-mode/SKILL.md`, playbooks and `worker.md` (ADR-0006 open item); read both files fully before fixing split anchors.
4. Agent template and `agents/pstack-*.json` generation (ADR-0007), then `kirocrew agent validate` in CI.
5. `adapter/append/runtime.md`, `pstack-worker-contract` split, `pstack-user-rules`, `pstack-doctor` notes (port-authored text).
6. Index-budget measurement with all skills present; the opt-in prefix uses about 60 to 80 description characters per skill, descriptions are cut at 300 in the Crew index (spike section 3).
7. Add schemas and `REGISTRY` rows for `rules/include.json` and `adapter/adapter.json`; add `tests/matrix-vs-rules` (parses the matrix Class column against `exclude.json`/`include.json`). Today `include.json` was filled by hand from the matrix.
8. Repo-root `NOTICE.md` and `LICENSE-upstream-pstack` (ADR-0014 items 1 and 2) are not generated yet; only `generated/licenses/` is.
9. A CI step: `npm run sync:check` (needs `GH_TOKEN`; or run `--source git:` against a checkout). Not added: `.github/` belongs to the CI worker.

## Open points and risks

- `typescript-best-practices` is classed C1 (matrix: provisional). My grep of its two files found only `readonly` in TypeScript code samples and the denylist found nothing. `paths:` frontmatter (auto-activation on `*.ts`) is dropped because Crew has no verified equivalent.
- `teach`, `blast-radius`, `architect` and `why` reference `pstack-how` and `pstack-arena`, which are not generated until their C3 work lands. The report lists these references under "References to skills that are not generated yet". Installing C1 alone leaves dangling names.
- The denylist omits `Task` and `readonly` (matrix 2.3 lists them) because a plain substring match would hit normal English and TypeScript. Needs a word-aware or file-scoped form if they should be enforced.
- Pstack-prefixed opt-in text is the ADR-0007 workaround for the missing `disable-model-invocation`; whether it keeps Crew from auto-selecting is untested ([?]).
- `exclude` counts in the report use first match, so `**/scripts/**` also counts the statechart script files.
- Not run: Node 20, a live Crew install (`kirocrew skills list --live`), `--update` against a real newer upstream commit (only fake trees).
