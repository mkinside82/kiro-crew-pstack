# ADR-0010: Validation and evaluation

- Status: Proposed
- Date: 2026-12-28

## Context

Facts:
- orca-pstack's CI contract: `generate --check`, manifests stamped, links valid, frontmatter valid, no conflict markers, installer tests, real-CLI end-to-end gated by a flag.
- Kiro Crew provides `kirocrew agent validate [--print-schema] [path]` (0.13.0+, docs only), `kirocrew skills list --live`, and `kirocrew doctor`.
- Skills are prose. A passing structure check does not show that an agent behaves correctly.

## Decision

Three layers. Each failing layer blocks a sync PR and a release (0005, 0013).

**1. Static validation, `tools/validate.mjs` (deterministic, in CI, free):**
- Generator reproducibility (`generate --check`).
- Frontmatter: required keys, allowed keys only (unknown key fails), name equals directory, `pstack-` prefix, no name collision with `kirocrew-*` or other pstack items.
- Links and references: every relative link and every referenced skill, playbook or agent resolves inside `generated/`; every cross-reference rewritten by name map resolves.
- Denylist and conflict-marker scan (0006); rules still match (0005).
- Size budgets (skill body, index total) once measured.
- Agent JSON: parses, only allowed keys, no `hooks`, no `mcpServers`, no model slugs, permissions subset of the template.
- Upstream-change scanner: new URLs, shell commands, tool names, file-write paths versus the previous lock are listed; any new one needs reviewer acknowledgement in the PR (an `ack` file under `upstream/acks/` keyed by commit).
- License and NOTICE present and byte-identical to the locked upstream license (0014).
- Installer logic tests (0011) in a temp `HOME` with fake Crew directories, including a pre-existing user skill that must not be overwritten.

**2. Crew conformance, `tools/crew-check.mjs` (run by the maintainer locally and in release prep; not in CI because Crew is not available on free runners, unverified):** run `kirocrew agent validate` on every agent file, install into a scratch `KIROCREW_HOME`, and check `kirocrew skills list --live` shows the expected pstack skills. This also resolves open questions in the Kiro Crew research (precedence, `extra_paths`, `inject_on_trigger`). Results are recorded in `docs/compatibility-matrix.md` (owned by another work item).

**3. Behavior evaluation, `evals/` (manual or scripted, not in CI, may use a model):** a small fixed set of scenarios (for example: given a bug report, does the agent choose the bug-fix playbook; does it refuse to widen a Conductor item's acceptance; does it stop at an "always pause" action). Run by a maintainer through a Crew session before a release. Results are stored as text in the release notes. Models are used here only, never in the sync path.

Fail closed: a check that cannot run (missing tool, error) counts as a failure, not a skip.

## Consequences

- Positive: most breakage is caught by free, deterministic checks.
- Negative: behavior quality is only sampled and relies on a human. Accepted; there is no deterministic oracle for prose.
- Open: Crew conformance cannot gate CI. A release therefore needs a recorded local run (checklist in the release PR template).

## Alternatives

- Only structural checks: misses runtime incompatibility with Crew.
- LLM-judged evals in CI: costs credentials and quota, non-deterministic, violates the free-tier decision.
