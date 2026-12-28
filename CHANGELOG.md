# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). No release has been published yet; the version in `generated/release.json` is `0.1.0-dev`.

## [Unreleased]

### Added
- Architecture decision records ADR-0001 to ADR-0015 (0015 is deferred) and an independent design review with its resolution.
- Research notes: Kiro Crew native features, a runtime spike on a scratch home, upstream pstack structure, and orca-pstack with other ports. Compatibility matrix for upstream pstack.
- JSON schemas, validators and path-safety helpers; `upstream/lock.json` pinning `cursor/plugins` at `3f7f415a493a0d5d42c8a178469f0146e8e7f6a1` (pstack 0.15.51).
- Sync engine with deterministic transform; 38 generated `pstack-*` skills, port-only license files and `generated/release.json`.
- Installer: `install`, `update`, `status`, `doctor`, `uninstall`, `pin`, `rollback`, `prune`.
- GitHub Actions workflows (`ci`, `upstream-watch`, `sync`, `release` skeleton) with SHA-pinned actions and least-privilege permissions; Dependabot config. Not yet run on GitHub.
- Documentation set in English and Japanese (this round).

### Not yet implemented
- Poteto Mode skill, playbooks and worker contract (matrix classes C3/C4), port agents, compose and override handling.
- Root `NOTICE.md` generation by the sync engine.
- `tools/generate.mjs`; CI currently skips the steps that call it.
