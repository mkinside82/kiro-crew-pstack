# Kiro Crew Pstack

Experimental, native-first port of [Lauren Tan's Pstack](https://github.com/cursor/plugins/tree/main/pstack) for Kiro Crew. Independent project; not affiliated with Cursor or Kiro.

## Status
Scaffold only. No working Kiro Crew integration yet. Do not install as a production harness.

## Goals
- Preserve upstream Poteto Mode behavior and single-responsibility delegation.
- Adapt orchestration to Kiro Crew Conductor where appropriate.
- Track upstream changes automatically; require validation and review before promotion.
- Keep adapters separate from generated artifacts.
- Avoid credentials, private project information and upstream code execution in CI.

See [security policy](SECURITY.md) and [design](docs/design.md). Upstream is MIT licensed; preserve attribution when redistributing.
