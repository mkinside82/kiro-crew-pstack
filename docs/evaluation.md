# Evaluation and testing

> Unofficial, independent port. Not affiliated with Cursor, Kiro, or the upstream author.

Policy is in [ADR-0010](adr/0010-validation-and-evaluation.md): static checks in CI, Crew conformance locally, behavior evaluations manual. This page states what exists and what does not.

## Checks that exist

| Check | Command | What it covers |
|---|---|---|
| Unit tests | `npm test` | Schema engine, path safety, validators, validate CLI, sync engine (generation, idempotence, determinism, drift, unsafe input stops), installer (lifecycle, rollback, foreign files, modified files, doctor). 120 tests, 0 failures, run on Node v26.12.1. |
| Data validation | `npm run validate` | Every data file against its schema in `schemas/`. |
| Drift check | `npm run sync:check` | Regenerates in memory and compares with `generated/`. Needs `gh` and network (or `--source git:<dir>`). Exit 3 on any difference. |
| Installer dry run | `node tools/install.mjs install --dry-run` | Shows planned writes, writes nothing. |
| Full installer round trip | `install`, `doctor`, `uninstall` with `--prefix <tmp>` | Done once on the real `generated/` (41 files) in a temporary prefix. |

## Checks that do not exist or were not run

- **Node 20.** Never run; only Node v26 was available. Code uses only `node:` built-ins.
- **Real Kiro Crew install.** Not done. Only `kirocrew --version`-style calls and the CLI examined in the [spike](research/kiro-crew-spike.md) touched a real Crew (version 0.17.0), on a scratch home.
- **Live selection of a `pstack-*` agent** in a chat or `spawn_run`. Not run; no port agents exist.
- **GitHub Actions.** No workflow has run. Local lint (`.github/scripts/lint-workflows.sh`) passes; `actionlint` and `shellcheck` were unavailable.
- **Behavior evaluations** (does a skill change agent behavior as intended). Not designed beyond ADR-0010; nothing implemented.
- **Index budget with all skills present.** Crew cuts descriptions at 300 characters and has a default index budget of 24,750 characters; not measured with the full set.
- **`tests/matrix-vs-rules`** (comparing the compatibility matrix with the rules) is planned, not written.

## How to add a test

Tests use `node:test` in `tests/`. Fixtures live in `tests/fixtures/<kind>/{valid,invalid}/`. Sync tests build a fake upstream in `tests/sync/helpers.mjs`; installer tests run against a temporary `--prefix` with the fake `kirocrew` in `tests/fixtures/installer/bin/`.
