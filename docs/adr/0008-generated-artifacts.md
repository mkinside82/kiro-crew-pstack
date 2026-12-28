# ADR-0008: Generated artifacts are committed, reproducible, and read-only

- Status: Accepted (R2, 2026-12-28; revised per review m1, B3)
- Date: 2026-12-28

## Context

Facts:
- orca-pstack commits its derived plugin and checks it in CI (`generate.mjs --check`), so a hand edit fails the PR.
- Users install from a ready tree and should not need network access to upstream or to run a transform.
- `docs/design.md` says: generate with deterministic adapters, publish only validated revisions.

## Decision

1. `generated/` is committed to Git and contains exactly what the installer ships: `skills/pstack-*/`, `agents/pstack-*.json`, `licenses/` (upstream LICENSE verbatim plus `NOTICE`), and `release.json`. Files composed by `append`, `prepend` or `split` (0006) are generated like any other file; `release.json` records the owner kind of each file.
2. Every generated text file carries one marker line `generated-by: kiro-crew-pstack <release> from cursor/plugins@<sha12>, do not edit`. For Markdown it is an HTML comment placed after the frontmatter so Crew still parses frontmatter first; it is never a frontmatter key (the allowed-keys check in 0007 and 0010 stays strict). JSON files carry it in the release manifest only, not as an extra key. Files under `port-only` carry the marker with `port-only` in place of the upstream SHA.
3. `release.json` records: release version, adapter version, upstream commit, lock hash, and the SHA-256 of every shipped file. It is the input to the installer manifest (0011).
4. `tools/generate.mjs` is the only writer. `tools/generate.mjs --check` regenerates in memory and fails on any difference, including extra or missing files. CI runs `--check` on every PR and push (0013).
5. Changes arrive in three ways only: sync PR (0005), adapter/rule/override change (0006, 0007), or version bump. A PR touching `generated/` without a matching change in `upstream/lock.json`, `rules/`, `adapter/` or `tools/` fails a path-based CI check, because it would be a hand edit.
6. File mode: `generated/` files are normal files in Git; the installer sets installed files read-only (`0444`) so local edits are noticed (0011).
7. No timestamps, host paths, or random values in generated content.

## Consequences

- Positive: review of a sync PR is a normal diff of what users will get.
- Positive: installing needs no upstream access.
- Negative: repository growth with each release; skill prose is small (text only), so acceptable. Revisit if `generated/` exceeds a few MB.
- Negative: reviewers see both rule changes and their output diff; large diffs are expected for the first sync.

## Alternatives

- Generate at install time on the user's machine: needs upstream fetch at install, defeats pin and review.
- Publish only as release artifacts, keep `generated/` out of Git: smaller repo, but sync PRs would lose the reviewable diff.

## Open items

Unverified premises that remain open after acceptance. Each needs a Kiro Crew test or an owner action; none is assumed true.

- `generated/` size over time; revisit if it exceeds a few MB.
