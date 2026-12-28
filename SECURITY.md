# Security

Do not post credentials, private code or exploit details in public issues. Contact the maintainer privately for sensitive reports.

CI should default to contents: read. Never execute upstream scripts during monitoring. Do not use personal access tokens or model credentials for upstream monitoring. Review generated changes before release. Runtime permissions must be scoped to the target project; destructive actions and merges require explicit authorization.

## Scope notes

This is an unofficial, independent project and is not affiliated with Cursor or Kiro. Report vulnerabilities in this repository privately to the maintainer. Problems in upstream pstack or in Kiro Crew itself belong to their own maintainers. The installer writes only `pstack-*` paths it tracks in a manifest and never reads Crew's `config.json`, `config.local.json` or hooks. Required GitHub repository settings are listed in [docs/repo-settings.md](docs/repo-settings.md); they are not yet applied.
