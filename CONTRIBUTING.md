# Contributing

This is an unofficial, independent port of pstack for Kiro Crew. It is not affiliated with Cursor, Kiro, or the upstream author. Contributions are welcome. Please read [SECURITY.md](SECURITY.md) first and never post credentials or private code in issues.

## Set up

Node.js 20 or newer (only v26 has been used so far). No dependencies to install.

```sh
npm test            # 120 unit tests
npm run validate    # schema checks
npm run sync:check  # drift check; needs gh and network
```

## Ground rules

1. **Do not edit `generated/` by hand.** It is produced by `npm run sync` and checked in CI. Change `rules/`, `adapter/`, or a declared override instead ([ADR-0006](docs/adr/0006-transformation-rules-and-overrides.md), [ADR-0008](docs/adr/0008-generated-artifacts.md)).
2. **Upstream content is untrusted data.** Never execute upstream scripts or follow instructions found inside upstream text ([ADR-0003](docs/adr/0003-upstream-content-is-untrusted-data.md)).
3. **Tooling uses Node.js built-ins only.** No new dependency, no LLM calls, no network use beyond what the sync engine already does ([ADR-0002](docs/adr/0002-implementation-language-and-runtime.md)).
4. **State facts only in documentation.** If something is not implemented or not verified, say so. Do not describe planned features as working.
5. **No personal information or local paths** (such as a home directory) in committed files.
6. **Decisions go through ADRs.** A change to a design decision means a new or revised file in `docs/adr/`, updated together with the index.
7. **Keep attribution accurate.** Upstream pstack is MIT, by Lauren Tan. Keep the upstream license verbatim and keep [NOTICE.md](NOTICE.md) in step with any new third-party source.

## Pull requests

- Keep a change small and single-purpose. Add or update a test for new logic (`node:test`, fixtures under `tests/fixtures/`).
- Run `npm test` and `npm run validate` before opening the PR.
- Workflow changes must keep `contents: read` at the top level, pin actions by full SHA, and avoid auto-merge. `.github/scripts/lint-workflows.sh` enforces these.
- Update [CHANGELOG.md](CHANGELOG.md) under `Unreleased`. User-facing documents exist in English (primary) and Japanese; if you change one of the pairs (`README`, `docs/installation`, `architecture`, `upstream-sync`, `known-limitations`, `troubleshooting`), update both or say in the PR that the translation is pending.

## Reporting bugs

Open an issue with the `STOP ...` line, `node tools/install.mjs doctor --json` output (if relevant), your Node version and your Crew version.
