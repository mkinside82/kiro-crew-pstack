# ADR-0015: Shipping reviewed upstream scripts

- Status: Deferred (R2, 2026-12-28; raised by review B1)
- Date: 2026-12-28

## Context

Facts:
- ADR-0003 fixes the v1 position: no upstream executable is shipped. The matrix classifies `watch-pr`, `bootstrap.ts`, `package.json`, `bun.lock`, `worktree-audit.sh`, `show-me-your-work/scripts/log.sh` and `statechart` as C5-deferred.
- Those scripts need runtimes the tooling ADR (0002) excludes: Bun for `watch-pr`, Node 22.18+ or Bun plus `mise` and a Java download for `statechart`.
- Without them, Babysit and Shipping use port-authored `gh` prose (matrix P7, class C4) and `statechart` is unavailable.

## Decision

Deferred. Nothing is decided now except the shape any future decision must have:
1. Scripts are shipped only through an allowlist `rules/scripts-allow.json` keyed by git blob hash of each file at the locked commit. A script whose blob is not on the list is not shipped, and a changed blob stops the sync.
2. Each allowlist entry records who reviewed it, what it executes, network and filesystem effects, and the runtime it needs.
3. The installer check for the runtime (Bun, Java) is part of `doctor`, never an install step that downloads software.
4. Shipping any script needs an amendment to ADR-0003 and a new Accepted ADR replacing this one.

## Consequences

- Positive: v1 stays free of executables and of new runtimes.
- Negative: `watch-pr` features (queued stacks, policy lists) are missing in v1.

## Alternatives

- Ship scripts verbatim: rejected, it executes unreviewed upstream code (0003).
- Port-author replacement scripts: allowed by this ADR's allowlist route, but they would be new code with their own tests; deferred for the same reason.

## Open items

- Decide after the Round 2 spike whether `cron_add` / `monitor_*` prose is enough for PR monitoring; if it is, this ADR may be closed as Rejected.
