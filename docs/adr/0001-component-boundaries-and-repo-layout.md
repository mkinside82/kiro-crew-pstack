# ADR-0001: Component boundaries and repository layout

- Status: Accepted (R2, 2026-12-28; revised per review B3, M3, m8)
- Date: 2026-12-28
- Inputs: `docs/design.md`, `docs/research/upstream-pstack.md`, `docs/research/orca-pstack.md`, `docs/research/kiro-crew-native.md`

## Context

Facts (from the research notes and this repo):
- This repo is a scaffold. `docs/design.md` lists five steps (detect, pin, generate, validate, propose). Only `.github/workflows/upstream-watch.yml` exists; it reads the latest SHA for `cursor/plugins` path `pstack` and runs no upstream code.
- Upstream pstack (`cursor/plugins`, `pstack/`, version 0.15.51 when read) is 643 files: 60 skills, 2 agents, 22 playbooks, no hooks, plus Bun/TypeScript scripts. It is mostly prose that agents follow, with Cursor-specific mechanics (`Task` tool, `/loop`, `.cursor/` paths, model slugs).
- The most mature reference port (orca-pstack) separates pin, substitution rules, declared forks, a sync tool, a generator with a `--check` mode, an installer and CI. It is multi-host, which this project does not need.
- Kiro Crew has native Conductor, skills (`~/.kiro/crew/skills/<name>/SKILL.md`), agent JSON files (`~/.kiro/agents/`), subagents and hooks. It does not load Agent Plugins as of the version documented (0.17.0, docs only).

Proposal: one component per responsibility, each with one owner directory, so that a change in one (for example a new Cursor-to-Kiro word mapping) does not touch the others.

## Decision

The system is split into ten components. Each has exactly one responsibility and one location.

| # | Component | Responsibility | Location | ADR |
|---|---|---|---|---|
| 1 | Upstream Source | The untrusted input: `cursor/plugins` `pstack/` at one commit. Fetched read-only, never executed. | not stored in the repo; fetched by SHA | 0003 |
| 2 | Upstream Version Lock | The single record of which upstream SHA and which file hashes are in use. | `upstream/lock.json` | 0004 |
| 3 | Sync Engine | Deterministic, offline-testable tool that fetches the locked/target revision, computes changes, and applies rules. No network except GitHub read, no LLM. | `tools/sync.mjs`, `tools/lib/` | 0005 |
| 4 | Transformation Rules | Data that says how upstream text becomes Kiro Crew text: substitutions, exclusions, denylist, and declared overrides. | `rules/` | 0006 |
| 5 | Kiro Crew Adapter | Kiro-specific knowledge: name and path mapping, frontmatter normalization, agent JSON template, model mapping. Holds no upstream text. | `adapter/` | 0007 |
| 6 | Generated Artifacts | The committed output (skills, agents, notices, manifest). Written only by the generator. | `generated/` | 0008 |
| 7 | Runtime Integration | How Poteto Mode content cooperates with the Kiro Crew Conductor at run time. A design boundary expressed as adapter-owned text that the generator appends to named skills (primitive `append`, 0006). | `adapter/append/runtime.md` (source), appears inside generated skills | 0009 |
| 8 | Validation & Evaluation | Structural checks, reference checks, drift checks, and behavior evaluation. | `tools/validate.mjs`, `tests/`, `evals/` | 0010 |
| 9 | Installer & Updater | User-run tool that copies `generated/` into Kiro Crew locations, records a manifest, updates, and rolls back. | `tools/install.mjs` | 0011, 0012 |
| 10 | CI/CD | Workflows that run watch, sync, validation and release with least privilege. | `.github/workflows/` | 0013 |

Cross-cutting decisions: language and runtime (0002), license and attribution (0014).

Data flow, one direction only:

```
Upstream Source -> Sync Engine (+ Lock, Rules, Adapter) -> Generated Artifacts -> Installer -> Kiro Crew
                          ^ Validation gates every arrow after the first
```

Repository layout:

```
upstream/lock.json
rules/{substitutions.json,exclude.json,denylist.json,overrides.json,overrides/}
adapter/{names.json,models.json,agent.template.json,capabilities.json,VERSION}
adapter/append/        # adapter-owned text appended or prepended to named upstream files (0006 primitive `append`)
adapter/port-only/     # files with no upstream source: pstack-user-rules skill, pstack-doctor notes, license notices (0006 primitive `port-only`)
tools/{sync.mjs,generate.mjs,validate.mjs,install.mjs,lib/}
generated/{skills/,agents/,licenses/,release.json}
tests/  evals/
docs/adr/  docs/research/  docs/reviews/
docs/ja/   # Japanese translations of the user-facing docs; created in round R4, not before. English docs are the source of truth.
NOTICE.md  LICENSE  LICENSE-upstream-pstack
.github/workflows/
```

Ownership of every generated file is one of four kinds, recorded per component in the `Class` column of `docs/compatibility-matrix.md`: `[rules]` (upstream bytes plus substitutions), `[append]` (upstream bytes plus an adapter-owned append/prepend), `[split]` (derived from named upstream sections), `[port-only]` (no upstream source). `[override]` (full replacement) is the last resort (0006). The matrix is the source of truth for class and owner; `rules/exclude.json` and `adapter/names.json` are checked against it by `tests/matrix-vs-rules` (0010).

Dependency rule: `tools/` may read `rules/`, `adapter/`, `upstream/`; nothing reads `generated/` except the validator and installer. The adapter and rules never contain copied upstream prose except inside an explicit override file (0006).

## Consequences

- Positive: each Kiro Crew format change touches `adapter/` only; each upstream rewording touches `rules/` only.
- Positive: reviewers can see which component a PR changes from the path.
- Negative: more directories than a single-script port such as `jtdelia/pstack-for-kiro`. Accepted because the sync must fail closed, which needs data separated from code.
- The layout is a proposal. Names may change during implementation if the ADR index is updated.

## Alternatives

- Copy upstream into the repo and edit it directly (`auaii/Pstack-kiro-harness` style): simplest, but upstream updates become manual merges with no drift detection.
- Follow upstream `main` at install time without a repo layer (`pstack-for-kiro` style): no review point; rejected in 0004.
- Copy orca-pstack's full multi-host structure: oversized for one host (research doc, "Avoid or defer" item 1).

## Open items

Unverified premises that remain open after acceptance. Each needs a Kiro Crew test or an owner action; none is assumed true.

- Layout names may change during implementation; update this ADR and the index together.
