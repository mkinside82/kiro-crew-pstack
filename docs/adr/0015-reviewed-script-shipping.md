# ADR-0015: Shipping reviewed upstream scripts

- Status: Accepted (2026-12-30; was Deferred in R2. The owner ordered full parity with upstream pstack, which approves this amendment)
- Date: 2026-12-28

## Context

Facts:
- ADR-0003 fixes the v1 position: no upstream executable is shipped. The matrix classifies `watch-pr`, `bootstrap.ts`, `package.json`, `bun.lock`, `worktree-audit.sh`, `show-me-your-work/scripts/log.sh` and `statechart` as C5-deferred.
- Those scripts need runtimes the tooling ADR (0002) excludes: Bun for `watch-pr`, Node 22.18+ or Bun plus `mise` and a Java download for `statechart`.
- Without them, Babysit and Shipping use port-authored `gh` prose (matrix P7, class C4) and `statechart` is unavailable.

## Decision

Accepted. Reviewed scripts ship, only through this route:
1. Scripts are shipped only through the allowlist `rules/scripts-allow.json`, keyed by the git blob hash of each file at the locked commit. A script whose blob is not on the list is not shipped. A changed blob, or an allowlisted path that upstream removed, stops the sync until a human re-reviews it and updates the list.
2. Each entry records who reviewed it, what it executes, network and filesystem effects, and the runtime it needs. The first review is a static read and grep by an agent; owner review is still pending and the entries say so.
3. A port-authored script (`ported` entries) is pinned to the blob of the upstream script it derives from, and stops the sync when that base changes.
4. The installer copies files and runs nothing. Installed files are read-only and not executable, so skills call them through `bash`, `sh` or `bun`. The runtime check (`tools/runtime-check.mjs`, called by `doctor`) only reports; it never installs.
5. Allowlisted scripts are exempt from the prose denylist (they are blob-pinned bytes, and `watch-pr` legitimately names Bugbot). Prose files stay under the denylist.
6. Shipped: `show-me-your-work` (`log.sh`, template), `watch-pr` with `bootstrap.ts`, `package.json`, `bun.lock`, `statechart` runtime scripts (not its 443 test fixtures), and a ported `worktree-audit.sh`. A script that downloads software on first run (`bootstrap.ts`, `statechart`) says so in its skill or README and the agent asks first.

## Consequences

- Positive: `watch-pr`, `statechart`, `show-me-your-work` and the worktree audit match upstream.
- Negative: shipped executables are reviewed text the owner must still read; first runs of `watch-pr` and `statechart` download dependencies.

## Alternatives

- Ship scripts verbatim: rejected, it executes unreviewed upstream code (0003).
- Port-author replacement scripts: allowed by this ADR's allowlist route, but they would be new code with their own tests; deferred for the same reason.

## Open items

- Owner review of the three allowlist entries. Nothing here was run end to end.
