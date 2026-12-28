# Architecture Decision Records

Decisions for the Kiro Crew port of Pstack. One decision per file: `NNNN-title.md` with Context, Decision, Consequences, Alternatives.

All ADRs are **Proposed** (2026-12-28) until the maintainer accepts them. Change a status in the file and in this index together.

## How to read the evidence

- "Facts" cite the research notes: [Kiro Crew native](../research/kiro-crew-native.md), [upstream pstack](../research/upstream-pstack.md), [orca-pstack and other ports](../research/orca-pstack.md). Their own verified/docs-only/unknown labels carry over.
- Everything under "Decision" is a proposal for this repo, not a description of existing code. Only `.github/workflows/upstream-watch.yml` exists today.
- "Unverified" and "Open" mark items that need a test on a real Kiro Crew install or an owner action.

## Index

| ADR | Decision | Component |
|---|---|---|
| [0001](0001-component-boundaries-and-repo-layout.md) | Ten components, one responsibility each; repository layout | all |
| [0002](0002-implementation-language-and-runtime.md) | Node.js 20+, standard library only, no LLM or extra network in tooling | cross-cutting |
| [0003](0003-upstream-content-is-untrusted-data.md) | Upstream code and prompts are untrusted data; never executed | Upstream Source |
| [0004](0004-upstream-version-lock.md) | Upstream pinned by full commit SHA with per-file blob hashes | Upstream Version Lock |
| [0005](0005-sync-engine.md) | Deterministic sync that stops on anything unsupported or failing | Sync Engine |
| [0006](0006-transformation-rules-and-overrides.md) | No hand edits to generated files; changes go to rules, adapter or declared overrides | Transformation Rules |
| [0007](0007-kiro-crew-adapter.md) | Kiro-specific naming (`pstack-` prefix), frontmatter, agent JSON, model mapping | Kiro Crew Adapter |
| [0008](0008-generated-artifacts.md) | Generated output committed, reproducible, checked in CI | Generated Artifacts |
| [0009](0009-runtime-integration-poteto-mode-and-conductor.md) | Conductor orchestrates; Poteto Mode selects playbooks and quality bar | Runtime Integration |
| [0010](0010-validation-and-evaluation.md) | Static checks in CI, Crew conformance locally, behavior evals manual | Validation & Evaluation |
| [0011](0011-installer-and-updater.md) | Crew-only, namespaced install; manifest; never overwrite foreign files | Installer & Updater |
| [0012](0012-rollback.md) | Revert sync PR, immutable release tags, per-run installer backups | Installer & Updater |
| [0013](0013-ci-cd-least-privilege.md) | Read-only by default, SHA-pinned actions, write only in PR job, no auto-merge | CI/CD |
| [0014](0014-license-and-attribution.md) | Verbatim upstream MIT license, SHA-pinned NOTICE, shipped with installs | cross-cutting |

## Required decisions and where they are recorded

| Required decision | ADR |
|---|---|
| No manual edits of generated files (use adapter, rules, explicit override) | 0006, 0008 |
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

1. Confirm `pstack/LICENSE` text at the locked SHA; confirm this repo's own license (0014).
2. Enable "Allow GitHub Actions to create pull requests" and branch protection on `main` (0013).
3. Test on a scratch `KIROCREW_HOME`: skill precedence, `skills.extra_paths`, agent file discovery, `disable-model-invocation` equivalent, index budget (0007, 0010, 0011).
4. Verify native equivalents for `Task` read-only/background fields and for `/loop` before mapping them (0009). Until then they are dropped or the sync stops.
5. Minimum Kiro Crew version and whether Node 20 is available to users (0002, 0011).

The compatibility matrix is a separate document (`docs/compatibility-matrix.md`) and is not part of these ADRs.
