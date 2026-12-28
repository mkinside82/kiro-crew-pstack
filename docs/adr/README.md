# Architecture Decision Records

Decisions for the Kiro Crew port of Pstack. One decision per file: `NNNN-title.md` with Context, Decision, Consequences, Alternatives.

ADRs 0001 to 0014 are **Accepted** (R2, 2026-12-28), revised per the independent review `docs/reviews/r1-design-review.md`; how each finding was handled is in `docs/reviews/r1-resolution.md`. ADR-0015 is **Deferred**. Acceptance covers the decisions, not the unverified premises: those are listed in each ADR's "Open items" section and stay open until a Kiro Crew test or an owner action closes them. Change a status in the file and in this index together.

## How to read the evidence

- "Facts" cite the research notes: [Kiro Crew native](../research/kiro-crew-native.md), [upstream pstack](../research/upstream-pstack.md), [orca-pstack and other ports](../research/orca-pstack.md). Their own verified/docs-only/unknown labels carry over.
- Everything under "Decision" is an accepted design for this repo, not a description of existing code. Only `.github/workflows/upstream-watch.yml` exists today.
- Evidence tags used across ADRs and the matrix: [V] verified on disk or in a session's tool list; [V-schema] parameter verified by schema text only (0007); [D] docs only; [?] unknown.
- "Unverified" and "Open" mark items that need a test on a real Kiro Crew install or an owner action.

## Index

| ADR | Decision | Component |
|---|---|---|
| [0001](0001-component-boundaries-and-repo-layout.md) | Ten components, one responsibility each; repository layout; owner kinds | all |
| [0002](0002-implementation-language-and-runtime.md) | Node.js 20+, standard library only, no LLM or extra network in tooling | cross-cutting |
| [0003](0003-upstream-content-is-untrusted-data.md) | Upstream code and prompts are untrusted data; never executed | Upstream Source |
| [0004](0004-upstream-version-lock.md) | Upstream pinned by full commit SHA with per-file blob hashes | Upstream Version Lock |
| [0005](0005-sync-engine.md) | Deterministic sync that stops on anything unsupported or failing | Sync Engine |
| [0006](0006-transformation-rules-and-overrides.md) | No hand edits to generated files; changes go to rules, adapter or declared overrides | Transformation Rules |
| [0007](0007-kiro-crew-adapter.md) | Kiro-specific naming (upstream names; prefix withdrawn), frontmatter, agent JSON, model mapping | Kiro Crew Adapter |
| [0008](0008-generated-artifacts.md) | Generated output committed, reproducible, checked in CI | Generated Artifacts |
| [0009](0009-runtime-integration-poteto-mode-and-conductor.md) | Conductor orchestrates; Poteto Mode selects playbooks and quality bar | Runtime Integration |
| [0010](0010-validation-and-evaluation.md) | Static checks in CI, Crew conformance locally, behavior evals manual | Validation & Evaluation |
| [0011](0011-installer-and-updater.md) | Crew-only, namespaced install; manifest; never overwrite foreign files | Installer & Updater |
| [0012](0012-rollback.md) | Revert sync PR, immutable release tags, per-run installer backups | Installer & Updater |
| [0013](0013-ci-cd-least-privilege.md) | Read-only by default, SHA-pinned actions, write only in PR job, no auto-merge | CI/CD |
| [0014](0014-license-and-attribution.md) | Verbatim upstream MIT license, SHA-pinned NOTICE, shipped with installs | cross-cutting |
| [0015](0015-reviewed-script-shipping.md) | Shipping reviewed upstream scripts by blob-hash allowlist (Deferred) | Transformation Rules, Installer |

## Required decisions and where they are recorded

| Required decision | ADR |
|---|---|
| No manual edits of generated files (use adapter, rules, explicit override) | 0006, 0008 |
| Where port-authored text lives (append, split, port-only) | 0006, 0007 |
| `pin`, user overrides, Crew touching installed skills | 0011 |
| Upstream SHA pinned | 0004 |
| Unsupported change or validation failure stops safely | 0005, 0010 |
| Sync PRs never auto-merged | 0013 |
| Upstream code and prompts are untrusted data | 0003 |
| GitHub Actions least privilege, SHA-pinned, write only in PR job | 0013 |
| Install only to Kiro Crew; do not overwrite existing config; prefix and manifest | 0011 |
| Poteto Mode vs Conductor boundary | 0009 |
| Rollback | 0012 |
| License and NOTICE | 0014 |
| Free tier, no LLM in sync | 0002, 0005, 0013 |

## Open items that need an owner or a real Crew test

Each ADR lists its own premises under "Open items". Shared ones:

1. Confirm `pstack/LICENSE` text at the locked SHA; confirm this repo's own license (0014).
2. Enable "Allow GitHub Actions to create pull requests"; create the `sync/*` ruleset with a maintainer bypass (0013).
3. Round 2 spike on a scratch `KIROCREW_HOME`, in this order: agent JSON discovery; skill index and description selection; `disable-model-invocation` equivalent; whether Crew rewrites or archives non-built-in skills; `spawn_run` return fields; `cron_add` / `monitor_*` semantics (0007, 0010, 0011).
4. Minimum Kiro Crew version and whether Node 20 is available to users (0002, 0011).

## Implementation order

Adopted from review section 8. Steps 2 and later that depend on spike facts wait for step 1.

0. **Doc fixes**: done in R2 (this revision): B1 to B3, M1 to M8, m1 to m10.
1. **Crew spike** (item 3 above). Output: a verified-facts note that updates the research and the capability table.
2. **Schemas first**: `upstream/lock.json`, `release.json`, manifest, `rules/*.json`, `adapter/capabilities.json`, with validators and `node:test` tests. No behavior yet.
3. **Sync engine** against fixture trees under `tests/fixtures/`, with hostile fixtures (symlink, `..`, case collision, oversize, hash mismatch, reworded anchor). Dry-run at the pin must produce zero diff.
4. **Rules and adapter for the C1 set** (24 principles and the prose-only skills): lowest risk, proves the pipeline end to end.
5. **Installer** (install, update, pin, status, doctor, uninstall, rollback) tested in a temp `HOME` with a pre-existing foreign file. Independent of step 4 once the manifest schema exists, so it can run in parallel with 3 and 4.
6. **Poteto Mode core**: `poteto-mode` with `append`, `worker-contract` with `split`, the 22 playbooks, `poteto-agent`. Needs spike results.
7. **P2, P3, P4** (swarm, verifier, arena, interrogate, comment-sicko); then **P6 reflect**; then **P7 monitoring (prose version)**; then **P5 (prose only)**.
8. **CI workflows** (ci, extended watch, sync, release) can start after step 3 and run in parallel with 4 to 7. Write permissions stay in the `open-pr` job only.
9. **Evals and release checklist**, then the first `v0.1.0` after an owner-run install on a clean machine.

Parallel pairs: step 2 after 1, then {3, 5, 8}; {4, 6} after 3. Steps 3, 5 and 8 each get a reviewer who did not write them (path handling, workflow permissions).

The compatibility matrix is a separate document (`docs/compatibility-matrix.md`) and is not part of these ADRs.
