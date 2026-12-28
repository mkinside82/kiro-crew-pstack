# ADR-0002: Implementation language and runtime

- Status: Accepted (R2, 2026-12-28; revised per review m8, m10)
- Date: 2026-12-28

## Context

Facts:
- Upstream's own scripts need Bun (watch-pr, bootstrap) or Node/Bun/Deno (statechart). orca-pstack uses Bun with `.mjs` tools and runtime dependencies for tests (`fast-check`, `typebox`). Its installer targets Node >= 18.11.
- The existing workflow needs only `gh` and bash.
- Kiro Crew itself ships a `kirocrew` CLI; `kirocrew agent validate` exists in docs for 0.13.0+.
- Requirements here: minimal dependencies, deterministic output, free-tier CI, a user-run installer on macOS/Linux machines that already have Kiro Crew (Windows support for project skills is documented as not available, so Windows is out of scope).

Unverified: which Node version users of Kiro Crew have installed. Kiro Crew's own runtime (Python wheel per the docs on `kirocrew update`) does not guarantee Node.

## Decision

- Language: JavaScript (ES modules, `.mjs`), no TypeScript build step.
- Runtime: Node.js 20 LTS or newer. Use only the standard library: `node:fs`, `node:path`, `node:crypto`, `node:test`, `node:assert`, `node:child_process` (only for `git merge-file` and `git hash-object`, with argument arrays, never a shell string).
- No npm dependencies in `package.json` (`dependencies` and `devDependencies` empty). No lockfile needed, no install step in CI.
- Determinism rules: sorted directory traversal, LF line endings, UTF-8 without BOM, JSON written with sorted keys and 2-space indent, no timestamps or absolute paths in generated files, file modes normalized. Timestamps live only in the installer's local state, never in `generated/`.
- No LLM or network call in any `tools/` command except the Sync Engine's read-only GitHub fetch. This keeps the pipeline free to run on the GitHub free tier and reproducible.

- Missing Node on a user machine: every user-run command starts with a Node version check (`node --version` >= 20) and, if it fails, prints the required version and a pointer to the install docs, then exits non-zero before touching any file. The release archive is zero-dependency (plain files plus `tools/*.mjs`), so Node is the only prerequisite. Whether to also offer a Python or shell fallback is an owner question (Open items).
- Credentials: tools read a GitHub token only from the `GH_TOKEN` environment variable (never from an argument or a file). In CI that is the workflow's `GITHUB_TOKEN`; locally it is optional and absent means unauthenticated public reads, with a rate-limit stop (0005).

## Consequences

- Positive: nothing to install in CI beyond `actions/checkout` and `actions/setup-node`; the supply-chain surface is Node itself plus pinned actions.
- Positive: byte-identical regeneration makes `generate --check` a meaningful gate.
- Negative: hand-written validators instead of a schema library (typebox). Mitigated by small, tested validator functions.
- Negative: users need Node 20+ to run the installer. Proposal: also publish a release archive so the installer can be run from a checkout; revisit if Node is commonly missing (unverified).

## Alternatives

- Bun: matches upstream scripts and orca-pstack, but is a less common install and adds a runtime that CI must fetch.
- Python (Kiro Crew's own language, per docs): attractive for users, but I found no evidence that a system Python of a suitable version is guaranteed, and the team's prior tools (`tools/*.mjs` in references) are JS. Revisit if the Crew install is found to ship a usable interpreter.
- Bash only: fine for the watch job, too fragile for three-way merge, JSON handling and manifest hashing.
- Deno: permission model is attractive, but the least common install.

## Open items

Unverified premises that remain open after acceptance. Each needs a Kiro Crew test or an owner action; none is assumed true.

- Which Node version Kiro Crew users have is unknown (Crew itself is a Python wheel per docs). Owner decides whether a non-Node fallback is worth maintaining.
- Whether a system Python of a suitable version is guaranteed (alternative left open).
