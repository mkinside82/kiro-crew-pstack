# ADR-0010: Validation and evaluation

- Status: Accepted (R2, 2026-12-28; revised per review M1, M2, M7, m6, m7, security 1/3/5, section 6/7)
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
- Frontmatter: required keys, allowed keys only (unknown key fails), name equals directory, upstream name (no prefix), no name collision with `kirocrew-*` or other pstack items.
- Links and references: every relative link and every referenced skill, playbook or agent resolves inside `generated/`; every cross-reference rewritten by name map resolves.
- Denylist and conflict-marker scan (0006); rules still match (0005).
- Size budgets (skill body, index total) once measured.
- Agent JSON: parses, only allowed keys, no `hooks`, no `mcpServers`, no model slugs, permissions subset of the template, every `allowedTools` value no broader than the template, every `resources` glob inside the project or the skill's own directory.
- Single sources of truth: `tests/matrix-vs-rules` checks that `rules/exclude.json` and the class column of `docs/compatibility-matrix.md` agree; `rules/denylist.json` is the only denylist; a test forbids hand-written name rules (names come from `adapter/names.json` only); `release.json` is produced only by the generator.
- Owner kinds (0006): every generated file has exactly one owner kind; `append`/`split` anchors resolve; `port-only` files have no upstream path.
- Upstream-change scanner: new URLs, shell commands, tool names, file-write paths, and added or removed autonomy language ("never pause", "force push", "merge", "delete", "without asking") versus the previous lock are listed; any new one needs reviewer acknowledgement in the PR (an `ack` file under `upstream/acks/` keyed by commit).
- License and NOTICE present and byte-identical to the locked upstream license (0014).
- Installer logic tests (0011) in a temp `HOME` with fake Crew directories, including a pre-existing user skill that must not be overwritten.

**2. Crew conformance, `tools/crew-check.mjs` (run by the maintainer locally and in release prep; not in CI because Crew is not available on free runners, unverified):** run `kirocrew agent validate` on every agent file, install into a scratch `KIROCREW_HOME`, and check `kirocrew skills list --live` shows the expected pstack skills. This also resolves open questions in the Kiro Crew research (precedence, `extra_paths`, `inject_on_trigger`) and runs the **Round 2 spike** (a scratch `KIROCREW_HOME`, in this order): (1) does Crew load `pstack-*.json` agents from `~/.kiro/agents/`; (2) skill index, budget and whether a skill is selected by description; (3) any equivalent of `disable-model-invocation`; (4) does Crew rewrite, refine or archive non-built-in skills (`skills.auto_refine_on_deviation`, `stale_after_days`, `archive_after_days`); (5) `spawn_run` return fields (session id); (6) `cron_add` / `monitor_*` semantics for PR polling. Items that do not depend on these may proceed in parallel; the rest are blocked until the verified-facts note exists. Results are recorded in `docs/compatibility-matrix.md` (owned by another work item).

**3. Behavior evaluation, `evals/` (manual or scripted, not in CI, may use a model):** a small fixed set of scenarios (for example: given a bug report, does the agent choose the bug-fix playbook; does it refuse to widen a Conductor item's acceptance; does it stop at an "always pause" action). Run by a maintainer through a Crew session before a release. Results are stored as text in the release notes. Models are used here only, never in the sync path. Each eval run states a credit cap (maximum sessions and `max_turns`) in the release checklist; a run that would exceed the user's free-tier limit is not started. Evals include: playbook choice; refusal to widen a Conductor item's acceptance; stop at an "always pause" action; **an unrelated prompt does not load `poteto-mode`** (M1); **the worker contract's helper cap of 3 is respected** (M8). A table in `evals/README.md` maps each `V-run` row of the matrix to its eval file.

Fail closed: a check that cannot run (missing tool, error) counts as a failure, not a skip.

## Consequences

- Positive: most breakage is caught by free, deterministic checks.
- Negative: behavior quality is only sampled and relies on a human. Accepted; there is no deterministic oracle for prose.
- Before a rule marks a playbook C1 (copy as is), the playbook is read in full by a person or worker: 12 of 22 playbooks were classified from titles (matrix section 9). This is Round 2 work item "full read", not a CI check.
- Open: Crew conformance cannot gate CI. A release therefore needs a recorded local run (checklist in the release PR template).

## Alternatives

- Only structural checks: misses runtime incompatibility with Crew.
- LLM-judged evals in CI: costs credentials and quota, non-deterministic, violates the free-tier decision.

## Open items

Unverified premises that remain open after acceptance. Each needs a Kiro Crew test or an owner action; none is assumed true.

- Crew conformance needs a local Crew install; recorded per release.
- Thresholds for index size and description overlap are set after measurement.
