# ADR-0003: Upstream code and prompts are untrusted data

- Status: Proposed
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
4. Upstream executable content (scripts, `package.json`, lockfiles, test fixtures) is excluded from `generated/` by default (`rules/exclude.json`). Including any script requires a declared override, a review note, and a separate ADR amendment. Initial position: no upstream scripts are shipped.
5. Upstream prose is scanned, not obeyed. The validator flags text that addresses the tooling or the sync reviewer rather than the end agent, and flags new URLs, new tool names, new shell commands and new file-write paths compared with the previous locked revision (see 0010). A flag stops the sync until a human reviews it.
6. Any summary of upstream changes (for example in a PR body) is produced by the deterministic tool from file lists and diffs. No model reads upstream text during sync.

## Consequences

- Positive: a compromised upstream commit cannot run code in CI or on a maintainer machine through this pipeline.
- Positive: prompt-injection through upstream text cannot steer an automated agent, because none is in the loop.
- Negative: upstream scripts such as `watch-pr` are not available in the port at first; the Babysit and Shipping playbooks lose their status helper until a reviewed replacement exists (see 0009).
- Residual risk: reviewed upstream prose is still instructions to agents at runtime. Human review of every sync PR (0013) and the pin (0004) are the controls. This is not eliminated.

## Alternatives

- Run upstream tests or validators in CI for assurance: rejected, it executes upstream code.
- Use an LLM to review upstream diffs for injection: rejected for the sync path (free-tier and determinism goals, and an LLM reading hostile text is itself an attack surface). A human or a separate manual review may use one outside CI.
