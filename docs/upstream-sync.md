# Upstream sync

> Unofficial, independent port. Not affiliated with Cursor, Kiro, or the upstream author. Japanese: [docs/ja/upstream-sync.md](ja/upstream-sync.md).

## The pin

`upstream/lock.json` records `cursor/plugins`, path `pstack`, at one full commit SHA, plus a blob hash and size for every upstream file. Current pin:

- Commit: `3f7f415a493a0d5d42c8a178469f0146e8e7f6a1`
- Last commit touching `pstack/`: `aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb`
- pstack version: `0.15.51`, license MIT (`pstack/LICENSE`)

Only the sync engine writes this file ([ADR-0004](adr/0004-upstream-version-lock.md)).

## Commands

```sh
npm run sync                       # regenerate generated/ from the lock
npm run sync:check                 # regenerate in memory; exit 3 on any difference
node tools/sync/index.mjs --dry-run            # print the report, write nothing
node tools/sync/index.mjs --update <40-hex>    # take a new upstream commit
```

Options: `--source gh` (default, uses `gh api`; blobs cached by hash in the temp directory), `--source git:<dir>` (a local clone of `cursor/plugins`), `--report <file>`.

Exit codes: `2` unsupported or unclassified input, `3` validation failure or drift, `4` network or API error, `1` internal error. Every check runs before the first write, so a stop writes nothing.

## What a run does

1. Validate the lock, `rules/*` and `adapter/adapter.json`.
2. Fetch the `pstack/` tree. Reject symlinks, submodules, odd modes, unsafe paths and case or Unicode collisions. At the locked commit, the tree must equal the lock exactly.
3. Classify every upstream path exactly once: license, exclude, or include (`generate` or `defer`). A path with no match, or two matches, stops the run.
4. For `generate` files: verify the blob hash, size cap (1 MiB), UTF-8 text, then apply `rules/substitutions.json` in order. A rule that matches fewer times than expected stops the run (upstream wording changed).
5. Normalize `SKILL.md` frontmatter. Keep `name` and `description`; drop Cursor-only keys; stop on unknown keys. Names get the `pstack-` prefix.
6. Check output: denylist tokens fail the run; references to skills that are neither generated nor known-deferred fail the run.
7. Write `generated/`, then the lock (for `--update`), then `SYNC_REPORT.md`.

Result at the current pin: 643 upstream files classified as 39 generated (38 skills), 1 license, 51 deferred (20 entries) and 552 excluded.

## Updating upstream

`--update <sha>` writes a new lock and regenerates. A change to the upstream license blob stops the run for human review. The report lists added, modified, removed and renamed upstream paths. Review the diff of `generated/` like any other change; upstream text is data, so also read it for instructions aimed at agents.

## Automation (written, never run)

The workflows in `.github/workflows/` are intended to do this on a schedule, but **none has run on GitHub**:

- `upstream-watch.yml`: daily read-only report of lock versus upstream.
- `sync.yml`: a read-only `sync` job produces an artifact; a separate `open-pr` job with write access applies it to a `sync/pstack-<sha12>` branch and opens a pull request. Nothing merges automatically ([ADR-0013](adr/0013-ci-cd-least-privilege.md)).

Known mismatch: the workflows call `tools/sync.mjs` and `tools/generate.mjs`, which do not exist. The engine lives at `tools/sync/index.mjs` and uses `--update <sha>` rather than a positional SHA. `ci.yml` skips those steps with a warning; `sync.yml` is set to fail. Fix workflows and tools together before enabling sync. See [known limitations](known-limitations.md) and [repo settings](repo-settings.md).

## Not generated yet

Skills in matrix classes C3/C4 (`poteto-mode`, `poteto-help`, `figure-it-out`, `automate-me`, `swarm`, `arena`, `interrogate`, `how`, `recall`, `ketchup`, `no-comments`, the four verification skills, `reflect`, `no-prose`, `show-me-your-work`, `setup-pstack`) and upstream `agents/`. `SYNC_REPORT.md` lists them. Some generated skills still name `pstack-how` and `pstack-arena`, which do not exist yet.
