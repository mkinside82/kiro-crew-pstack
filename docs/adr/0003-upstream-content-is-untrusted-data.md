# ADR-0003: Upstream code and prompts are untrusted data

- Status: Accepted (R2, 2026-12-28; revised per review B1, security 1)
- Date: 2026-12-28

## Context

Facts:
- Pstack skills are prose that agents will follow as instructions, so a malicious or mistaken upstream commit becomes agent behavior after install.
- `jtdelia/pstack-for-kiro` follows upstream `main` unpinned (research B). That path moves upstream text straight into agent instructions.
- Upstream ships executable scripts (`watch-pr`, `bootstrap.ts`, `worktree-audit.sh`, `statechart` toolchain with a `mise`/Java download).
- The current `SECURITY.md` and `upstream-watch.yml` already forbid executing upstream code during monitoring.

## Decision

1. Upstream files are data. No tool in this repo executes, imports, `require`s, installs dependencies from, or evaluates anything from upstream, at any stage (watch, sync, validate, CI).
2. Upstream files are read as bytes via the GitHub API or archive download at an exact SHA, written to a temporary directory, and processed only by this repo's own code using string and JSON operations.
3. Parsing is restricted: frontmatter is parsed by a small own parser; no YAML tag/anchor evaluation; symlinks, absolute paths, `..` segments, case/Unicode path collisions, and files above a size cap are rejected (fail closed).
4. Upstream executable content (scripts, `package.json`, lockfiles, test fixtures) is excluded from `generated/` by default (`rules/exclude.json`). Including any script requires a declared override, a review note, and a separate ADR amendment. **Amended 2026-12-30 (owner-approved full parity): upstream executables ship only when listed by blob hash in `rules/scripts-allow.json` under ADR-0015 (Accepted); everything else stays excluded, and the sync still never executes any of it.** The original v1 position was: no upstream executable is shipped. This covers `watch-pr`, `bootstrap.ts`, `package.json`, `bun.lock`, `worktree-audit.sh`, `show-me-your-work/scripts/log.sh`, and the `statechart` code. The compatibility matrix classifies them C5-deferred. Shipping reviewed scripts is decided in ADR-0015.
5. Upstream prose is scanned, not obeyed. The validator flags text that addresses the tooling or the sync reviewer rather than the end agent, and flags new URLs, new tool names, new shell commands and new file-write paths compared with the previous locked revision, and flags added or removed autonomy language ("never pause", "force push", "merge", "delete", "without asking") because injection payloads are phrased as instructions, not as commands (see 0010). A flag stops the sync until a human reviews it.
6. Any summary of upstream changes (for example in a PR body) is produced by the deterministic tool from file lists and diffs. No model reads upstream text during sync.

## Consequences

- Positive: a compromised upstream commit cannot run code in CI or on a maintainer machine through this pipeline.
- Positive: prompt-injection through upstream text cannot steer an automated agent, because none is in the loop.
- Negative: upstream scripts such as `watch-pr` are not available in the port at first; the Babysit and Shipping playbooks lose their status helper. v1 replaces it with port-authored prose that calls `gh pr view` / `gh pr checks --json` and schedules re-checks with `cron_add` or `monitor_*` (matrix class C4, no code; behavior of those tools is [?] until the spike). A reviewed-script path is ADR-0015 (Deferred).
- Residual risk: reviewed upstream prose is still instructions to agents at runtime. Human review of every sync PR (0013) and the pin (0004) are the controls. This is not eliminated.

- Review gate: the sync PR checklist requires reading the rendered diff of `generated/`, not only `SYNC_REPORT.md`, because the generated text is what agents will follow.

## Alternatives

- Run upstream tests or validators in CI for assurance: rejected, it executes upstream code.
- Use an LLM to review upstream diffs for injection: rejected for the sync path (free-tier and determinism goals, and an LLM reading hostile text is itself an attack surface). A human or a separate manual review may use one outside CI.

## Open items

Unverified premises that remain open after acceptance. Each needs a Kiro Crew test or an owner action; none is assumed true.

- ADR-0015 (reviewed scripts, Accepted 2026-12-30): owner review of the allowlisted scripts is pending.
