# Architecture

> Unofficial, independent port. Not affiliated with Cursor, Kiro, or the upstream author. Japanese: [docs/ja/architecture.md](ja/architecture.md).

This page summarizes the accepted ADRs in [docs/adr/](adr/README.md). ADRs 0001 to 0014 are Accepted (2026-12-28); 0015 is also Accepted. Acceptance covers the decisions, not their unverified premises, which each ADR lists under "Open items". The table at the end gives the implementation status.

## Data flow

```mermaid
flowchart LR
  U[cursor/plugins pstack<br/>untrusted data] -->|fetch at pinned SHA| S[Sync engine]
  L[upstream/lock.json<br/>commit + blob hashes] --> S
  R[rules/ and adapter/<br/>substitutions, exclude, include] --> S
  S -->|deterministic transform| G[generated/<br/>skills, licenses, release.json]
  G -->|npm run validate, sync:check| V[Validation]
  G --> I[Installer]
  I -->|pstack/ folder, manifest, backups| C[Kiro Crew home]
  W[GitHub Actions] -.->|sync PR, never auto-merged| S
```

## Decisions in short

| ADR | Decision |
|---|---|
| 0001 | Ten components with one responsibility each; fixed repository layout; each file has one owner kind. |
| 0002 | Node.js 20+, standard library only. No LLM and no extra network use in tooling. |
| 0003 | Upstream code and prompts are untrusted data. They are read and transformed, never executed. |
| 0004 | Upstream is pinned by full commit SHA with a blob hash per file. Updating the pin is a separate mode. |
| 0005 | Sync is deterministic and stops (nonzero exit, nothing written) on anything unsupported or failing. |
| 0006 | Generated files are never edited by hand. Changes go to rules, adapter, or declared overrides. |
| 0007 | Kiro-specific naming (upstream names; the `pstack-` prefix was withdrawn), frontmatter normalization, agent JSON and model mapping. |
| 0008 | Generated output is committed, reproducible, and checked in CI. |
| 0009 | Kiro Crew's Conductor orchestrates; Poteto Mode selects playbooks and the quality bar. No second orchestrator. |
| 0010 | Static checks in CI, Crew conformance run locally, behavior evaluations manual. |
| 0011 | Crew-only, namespaced install with a manifest; never overwrite foreign files. |
| 0012 | Rollback by reverting the sync PR, immutable release tags, per-run installer backups. |
| 0013 | CI is read-only by default, actions are SHA-pinned, writes happen only in the PR job, no auto-merge. |
| 0014 | Upstream MIT license kept verbatim; NOTICE is pinned to a SHA and ships with installs. |
| 0015 | Shipping reviewed upstream scripts by blob-hash allowlist. Accepted. |

## Responsibility split at runtime (ADR-0009)

| Concern | Owner |
|---|---|
| Goal decomposition, dispatch, acceptance checks, round decisions, escalation | Kiro Crew Conductor |
| Playbook choice, principles, quality bar, worker contract | Poteto Mode (pstack skills) |
| Subagents inside one task | Poteto Mode asks; Crew's subagent facility runs them |
| State of what is done | Conductor's ledger. Skills do not write their own |

Kiro Crew approvals and sandbox rules outrank everything else. The Poteto Mode text that implements this split is generated (`poteto-mode`, `worker-contract`, runtime text); its behavior in a live Crew session is only partly verified ([known limitations](known-limitations.md)).

## Implementation status

| Component | Status |
|---|---|
| Schemas, validators, path safety | Implemented (`schemas/`, `tools/lib/`) |
| Upstream lock | Implemented (`upstream/lock.json`) |
| Sync engine, class C1 skills | Implemented (`tools/sync/`) |
| Compose, overrides, class C3/C4 (Poteto Mode, port-only skills) | Implemented (`rules/compose.json`, `rules/overrides.json`, `adapter/`) |
| Agent generation | Implemented (`poteto-agent`, `comment-sicko`); the installer writes `poteto` |
| Installer | Implemented. Slash prompts, `poteto` agent, `adopt`. A minimal live check passed; most features are not run in a live Crew session |
| CI workflows | CI, upstream watch and Sync have run successfully on GitHub; Sync PR creation (`open-pr`) is untested |
| Root `NOTICE.md` generation | **Not implemented** in the sync engine; the file is maintained separately |

Evidence tags in the ADRs: `[V]` verified on disk, `[V-schema]` verified by schema text only, `[D]` docs only, `[?]` unknown.
