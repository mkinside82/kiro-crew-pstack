# R4 handoff: OSS documentation set

English is the primary language; Japanese versions are `README.ja.md` and `docs/ja/`. Every document opens by stating that the project is an unofficial, independent port, not affiliated with Cursor, Kiro or the upstream author. Attribution: upstream pstack (MIT, Copyright 2026 Lauren Tan, per `upstream/lock.json` and `generated/licenses/LICENSE-upstream-pstack`); orca-pstack (MIT) as design reference only, per `docs/research/orca-pstack.md`. `NOTICE.md` is only linked, not created or edited.

## Documents created or changed

| File | Change |
|---|---|
| `README.md` | rewritten (status table, quick start, doc index) |
| `README.ja.md` | new |
| `CONTRIBUTING.md` | new |
| `CHANGELOG.md` | new (Keep a Changelog, Unreleased) |
| `SECURITY.md` | appended "Scope notes" section only |
| `docs/installation.md`, `docs/ja/installation.md` | new |
| `docs/architecture.md`, `docs/ja/architecture.md` | new (ADR summary, mermaid data flow) |
| `docs/upstream-sync.md`, `docs/ja/upstream-sync.md` | new |
| `docs/troubleshooting.md`, `docs/ja/troubleshooting.md` | new |
| `docs/known-limitations.md`, `docs/ja/known-limitations.md` | new |
| `docs/evaluation.md` | new (English only) |
| `docs/repo-settings.md` | new (English only; based on `docs/handoff/r3-ci.md`) |

## Places marked "not implemented / not verified / planned"

- README (+ja): status table: Poteto Mode, port agents (not implemented); real Crew install, Node 20, GitHub Actions (not verified).
- installation: real Crew install, Node 20, opt-in description prefix effect, agent selection (unverified); no port agents; no package or release download.
- architecture: implementation status table (compose/overrides, C3/C4, agent generation, root NOTICE generation not implemented; installer and CI unverified); Poteto Mode text not implemented.
- upstream-sync: GitHub automation never run; workflows call nonexistent `tools/sync.mjs` and `tools/generate.mjs`; C3/C4 skills not generated; dangling `pstack-how` / `pstack-arena` references.
- troubleshooting: archive locations a guess; near-duplicate threshold unmeasured; deferred classes unimplemented; Node 20 not run.
- evaluation: Node 20, real Crew, live agent selection, Actions, behavior evals, index budget, `tests/matrix-vs-rules` not done.
- known-limitations: the full list (Not implemented / Not verified / Constraints).
- repo-settings: all eight settings unapplied and unverified; post-apply checks unverified.
- CHANGELOG: "Not yet implemented" subsection.

## Facts checked while writing

`npm test`: 120 pass. `npm run validate`: ok. A `--prefix` install, status, uninstall and doctor round trip on a temporary directory worked (the real `kirocrew` 0.17.0 was invoked for its version only).

## Update next round

- Statuses and counts once Poteto Mode (C3/C4), agents, compose/overrides land: README tables, architecture status, known-limitations, upstream-sync "not generated", changelog.
- When workflows and tools are aligned (`tools/generate.mjs`, sync call path, `REQUIRE_TOOLS`): upstream-sync, known-limitations, repo-settings, evaluation.
- After the owner applies GitHub settings or a first Actions run: repo-settings, known-limitations.
- After a real Crew install or a Node 20 run: installation, evaluation, known-limitations, README.
- Root `NOTICE.md` (other worker): confirm the links in README, README.ja and CONTRIBUTING resolve; drop it from "not implemented" if the sync engine generates it.
- Other workers had uncommitted edits (`tools/sync/compose.mjs`, include/adapter schemas) while this was written; the test count of 120 may change.
- CHANGELOG has no compare link since no tag exists. No Japanese versions of CONTRIBUTING, CHANGELOG, evaluation, repo-settings (by scope).
