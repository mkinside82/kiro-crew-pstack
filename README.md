# Kiro Crew Pstack

[日本語版 / Japanese](README.ja.md)

> **Unofficial, independent port.** This project is not affiliated with, endorsed by, or sponsored by Cursor, Kiro, or the author of the upstream project. It is a separate work that adapts [pstack](https://github.com/cursor/plugins/tree/main/pstack) (MIT, by Lauren Tan) for [Kiro Crew](https://kiro.dev/docs/crew). A reference implementation for another runtime, [chhoumann/orca-pstack](https://github.com/chhoumann/orca-pstack) (MIT), informed the design; no code from it is copied here. See [NOTICE.md](NOTICE.md) for attribution.

## Status: experimental, pre-release

Version `0.1.0-dev`. The tooling works on a scratch machine, but nothing here has been verified on a real Kiro Crew install. Do not use it as a production harness.

| Area | State |
|---|---|
| Sync engine (pin, fetch, classify, transform, generate) | Implemented, 120 unit tests pass (Node v26 locally) |
| Generated skills | 38 skills (24 `pstack-principle-*` plus 14 others), committed under `generated/` |
| Installer (install, update, status, doctor, uninstall, pin, rollback, prune) | Implemented, tested against temporary directories and a fake `kirocrew` binary |
| Poteto Mode itself (`poteto-mode` skill, playbooks, worker contract) | **Not implemented.** Planned; see [known limitations](docs/known-limitations.md) |
| Port agents (`pstack-*.json`) | **Not implemented** |
| Install into a real Kiro Crew | **Not verified** |
| Run on Node 20 | **Not verified** (only Node v26 was available) |
| GitHub Actions workflows | Written, linted locally, **never run on GitHub** |

## What it does

1. Pins an upstream commit of `cursor/plugins` in `upstream/lock.json` (full SHA plus per-file blob hashes).
2. Applies fixed text rules (`rules/`, `adapter/`) to produce Kiro Crew skills in `generated/`. No LLM is used; upstream content is treated as untrusted data and is never executed.
3. Installs the result under a `pstack-` prefix, tracked by a manifest, never overwriting files it does not own, with backups and rollback.

## Quick start (from a clone)

Requires Node.js 20 or newer and, for `sync`, the GitHub CLI (`gh`).

```sh
npm test                                  # unit tests
npm run validate                          # schema checks on data files
node tools/install.mjs install --dry-run  # show what an install would do
```

See [installation](docs/installation.md) for the real install and the status of that path.

## Documentation

- [Installation](docs/installation.md)
- [Architecture](docs/architecture.md) and the [ADRs](docs/adr/README.md)
- [Upstream sync](docs/upstream-sync.md)
- [Evaluation and testing](docs/evaluation.md)
- [Troubleshooting](docs/troubleshooting.md)
- [Known limitations](docs/known-limitations.md)
- [Repository settings the owner must apply](docs/repo-settings.md)
- [Compatibility matrix](docs/compatibility-matrix.md)
- [Contributing](CONTRIBUTING.md), [Changelog](CHANGELOG.md), [Security](SECURITY.md)
- Japanese: [README.ja.md](README.ja.md), [docs/ja/](docs/ja/)

## License and attribution

This repository is MIT licensed ([LICENSE](LICENSE)). The generated skills are derived from pstack, MIT, copyright 2026 Lauren Tan; the verbatim upstream license ships in `generated/licenses/LICENSE-upstream-pstack`. See [NOTICE.md](NOTICE.md).
