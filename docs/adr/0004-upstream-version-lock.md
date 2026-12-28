# ADR-0004: Upstream version lock by commit SHA

- Status: Accepted (R2, 2026-12-28; revised per review m2)
- Date: 2026-12-28

## Context

Facts:
- Upstream `pstack/` version was 0.15.51 when read; research A pinned reading to `cursor/plugins` `3f7f415a493a0d5d42c8a178469f0146e8e7f6a1` (repo HEAD), while the last commit touching `pstack/` was `aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb`.
- The upstream repo root has no LICENSE; `pstack/LICENSE` is MIT, Copyright (c) 2026 Lauren Tan.
- orca-pstack pins one SHA per component in `tools/upstream.json`; posaune0423/pstack-orca records per-file blob SHAs in `vendor/upstream.lock.json`. k-stack's pin went stale; pstack-for-kiro does not pin.
- Tags and branches in a Git remote can move; a full 40-hex commit SHA cannot.

## Decision

`upstream/lock.json` is the only place that says which upstream revision is in use. Format (proposed):

```json
{
  "schema": 1,
  "repository": "cursor/plugins",
  "path": "pstack",
  "commit": "<40 hex>",
  "last_pstack_commit": "<40 hex>",
  "version": "<from upstream plugin.json, informational>",
  "license": { "spdx": "MIT", "file": "pstack/LICENSE", "blob": "<sha>" },
  "files": { "<path relative to pstack/>": { "blob": "<git blob sha1>", "size": 123 } }
}
```

Rules:
1. `commit` must match `^[0-9a-f]{40}$`. Branch names, tags and short SHAs are rejected by the lock parser.
2. Every ingested file is recorded with its git blob SHA. The Sync Engine recomputes the blob hash of downloaded bytes and fails if it differs from the API tree (detects truncated or substituted downloads).
3. The lock changes only in a sync PR produced by the Sync Engine, together with the regenerated artifacts, after validation passes (0005, 0010). A hand edit of `upstream/lock.json` fails CI because the generator check recomputes everything from the lock.
4. The watch job (`upstream-watch.yml`) only reports. It compares the latest `commits?path=pstack` SHA with the lock and prints "behind by N, changed paths: ...". It never writes the lock.
5. The "tree commit" used for fetching and the "last commit touching pstack/" are different things and live in two fields. `commit` is the tree commit used to fetch the files (initial value `3f7f415a493a0d5d42c8a178469f0146e8e7f6a1`). `last_pstack_commit` is the newest commit that touched `pstack/` at that tree (initial value `aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb`). Both are 40-hex and validated. Watch compares the path-filtered latest commit from `commits?path=pstack` with `last_pstack_commit`, and the sync PR body records both fields old and new.
6. Rollback of an upstream bump is a revert of the sync PR (0012).

## Consequences

- Positive: builds are reproducible; an upstream force-push, tag move or malicious later commit cannot change what we ship.
- Positive: the per-file hash list makes unexpected additions visible in review.
- Negative: users do not get upstream fixes until a sync PR is merged. Accepted: safety over freshness.
- Open (unverified): whether GitHub can still serve a pinned SHA if upstream rewrites history and garbage-collects. Mitigation: the generated artifacts and lock are committed here, so already-synced content survives; only re-fetching an old SHA could fail, which the three-way sync handles by recording the old derived outputs in `generated/` instead of re-fetching (0005).

## Alternatives

- Track `main` (pstack-for-kiro): rejected, see 0003.
- Git submodule of `cursor/plugins`: pulls the whole monorepo including third-party plugins and makes `git submodule update` a code-fetch step in every clone; rejected.
- Vendor a full copy of upstream in this repo: gives offline three-way merge but adds ~640 files of mostly unused content; the lock plus `generated/` is enough. Revisit if re-fetching old SHAs proves unreliable.

## Open items

Unverified premises that remain open after acceptance. Each needs a Kiro Crew test or an owner action; none is assumed true.

- Whether GitHub keeps serving a pinned SHA after an upstream history rewrite (mitigated by committed `generated/`).
