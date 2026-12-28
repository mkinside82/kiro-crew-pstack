# ADR-0005: Sync Engine: deterministic, fail closed, no LLM

- Status: Accepted (R2, 2026-12-28; revised per review B3, m10, section 7)
- Date: 2026-12-28

## Context

Facts:
- orca-pstack's `tools/sync.mjs` does a three-way comparison per file (old derived, new derived, port copy) with `git merge-file`, fails closed on undeclared forks, conflicts, a substitution rule that matches nothing, binary differences, symlinks and path collisions, and advances the pin only on success (research B, 1.3).
- `pstack-agent-plugin` uses an agent-run SOP as the sync mechanism; the research judges this less auditable, based on reading the prompt only.
- Requirement here: free tier, no secrets beyond `GITHUB_TOKEN`, no LLM in sync.

## Decision

`tools/sync.mjs <target-sha> [--dry-run]` performs these steps in a temporary directory and writes to the working tree only at the end:

1. Read `upstream/lock.json` (old state) and validate the target SHA format.
2. Fetch the target tree listing and file bytes for `pstack/` at the target SHA (read-only GitHub API or archive). Verify blob hashes (0004). Apply `rules/exclude.json`.
3. Classify upstream changes against the lock: added, removed, modified, renamed (by blob hash), mode change.
4. Derive new outputs: apply `rules/substitutions.json` then adapter normalization (0006, 0007) to the new upstream bytes.
5. Three-way step per file, with these inputs: previous derived output (committed in `generated/`), new derived output, and any declared override (0006). Because the previous derived output is the committed generated file, old upstream does not need to be re-fetched.
   - Unchanged: nothing.
   - Upstream changed, no override: replace with new derived output. This includes files that use the `append`, `prepend` or `split` primitives (0006): they are re-derived from the new upstream bytes plus the current adapter-owned text, so an upstream edit does not stop the sync. The run stops only when an `append`/`split` anchor no longer matches.
   - `port-only` files have no upstream input and are never touched by upstream changes.
   - Upstream changed, file has a full-replacement override (`base_blob` differs): stop unless the override declares a merge strategy that merges cleanly with `git merge-file`; a conflict stops the run.
6. Run the full validation suite (0010) on the staged result.
7. Only if everything passes: write `generated/`, update `upstream/lock.json`, and emit a deterministic change report (`SYNC_REPORT.md` content for the PR body: file counts, changed paths, new URLs/tools/commands flagged by the scanner, rules that matched, overrides touched).

Stop conditions (exit non-zero, write nothing, print the reason). The default for any case not listed is also to stop:
- A substitution rule matches zero times in a file where it matched before (upstream reworded its anchor).
- A denylist token (a Cursor-only term, 0006) survives in a derived file.
- A new upstream file has no classification (not included, not excluded, not mapped), or a new skill or agent frontmatter key is not in the adapter's known list.
- A new upstream tool name, slash command, or script is referenced that the adapter does not map or explicitly drop.
- Upstream removed or renamed a file that has an override.
- Symlink, path traversal, case/Unicode collision, binary difference, or file above size cap.
- Blob hash mismatch, unexpected GitHub API response, rate limit, or any network error (never write a partial result).
- Validation failure of any kind.
- License file changed (hash differs from lock): requires human review before continuing (0014).

`--dry-run` at the current pin prints an ownership map (overrides, adapter-owned files) and must report zero diff. CI runs it to prove the lock and `generated/` agree.

Exit codes and messages (one format for sync, generate, validate, install): exit `0` success; `2` stop on unsupported or unclassified input (fail closed); `3` validation failure; `4` network or API failure including rate limit; `1` internal error. Every stop prints one line `STOP <code-name>: <reason> [<path or rule id>]` to stderr and writes nothing.

Token handling: the engine reads a GitHub token only from the `GH_TOKEN` environment variable (CI passes `GITHUB_TOKEN`). Without a token it uses unauthenticated public reads and stops with exit `4` on a rate limit.

The engine uses no model and no network access other than the GitHub read endpoints. The only credential is the workflow's read-only `GITHUB_TOKEN` or none for public reads.

## Consequences

- Positive: same input, same output; testable with fixture trees under `tests/fixtures/`; runs in well under a minute on free runners.
- Positive: an upstream rewording becomes a visible failure rather than silent loss of Kiro-specific text.
- Negative: more human merges than an agent-run sync; each override is a permanent cost, so overrides need a reason and a review (0006).
- Unverified: the exact GitHub API rate limits for unauthenticated archive downloads; the workflow uses `GITHUB_TOKEN`.

## Alternatives

- LLM-run sync SOP (`pstack-agent-plugin` approach): not deterministic, needs model credentials or quota, and reads hostile text. May be used by a human outside CI to draft explanations.
- Plain `rsync`/copy with sed: no fail-closed semantics.
- Git subtree merge from upstream: merges unclassified content automatically, the opposite of fail closed.

## Open items

Unverified premises that remain open after acceptance. Each needs a Kiro Crew test or an owner action; none is assumed true.

- Exact GitHub API rate limits for unauthenticated archive downloads.
