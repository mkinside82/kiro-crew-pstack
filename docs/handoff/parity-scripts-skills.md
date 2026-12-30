# Parity: scripts and skills-missing lines

Rows from `docs/reviews/parity-gaps.md`. ADR-0003 amended, ADR-0015 now Accepted (no new ADR).

## How scripts ship
- `rules/scripts-allow.json` lists upstream files by git blob hash (`scripts`) and port-authored scripts pinned to an upstream base blob (`ported`). Schema: `schemas/scripts-allow.schema.json`.
- Sync stops when an allowlisted blob changes, an allowlisted path disappears, or a ported script's base changes. Everything else under `**/scripts/**` stays excluded. Allowlisted files are copied byte for byte (`owner: rules`) and are exempt from the prose denylist.
- The installer runs nothing. Installed files are read-only and not executable: call them as `bash ...`, `sh ...`, `bun ...`.
- Review depth: static read and grep by an agent, not execution. Owner review is pending (recorded in each entry).

## Rows
- 5 `show-me-your-work`: ported by override (`adapter/overrides/show-me-your-work/SKILL.md`); `log.sh` and the template ship by allowlist. Transcript audit uses `get_chat_session`. Playbook line can now revert its "plain log file (no show-me-your-work skill in this port)" wording (substitutions in `rules/substitutions.json`; not touched here) back to the skill.
- 6 `statechart`: `SKILL.md` override (prerequisites, `sh <skill dir>/scripts/statechart`), `references/render.md` generated, 51 runtime scripts by allowlist; 443 test fixtures, `package.json`, `tsconfig.json` excluded. Needs node 22.18+/bun/deno; TLA+ needs mise and downloads Java and tla2tools.jar on first run; Lean may download Lean v4.34.1. The skill tells the agent to ask first. Follow-up for the substitutions owner: rule `cf-statechart` still says statechart "is not available in this port" in `create-formal-verification-skill`; also the poteto-help table row rule and `SKILL.md` line 116 of poteto-mode.
- 7, 9 `watch-pr`: `bootstrap.ts`, `package.json`, `bun.lock`, `watch-pr/{watch-pr,cli,github,policy,render,types}` shipped under `poteto-mode/scripts/`. `bootstrap.ts` runs `bun install --frozen-lockfile` on first launch (network, writes `node_modules` in the skill folder); README (`poteto-mode/scripts/README.md`) tells to run it on purpose. Calling it from Babysit/Shipping is the playbook line's job: `bun <pstack root>/poteto-mode/scripts/watch-pr/watch-pr ...`. Runtime probe: `tools/runtime-check.mjs` `checkRuntimes()` returns `{name, ok, version, needed_for, note}` rows (bun, bash, git, jq, gh, node, mise, java, ffmpeg). Installer line: import it in `doctor` and print the rows; it never installs.
- 8 `worktree-audit.sh`: port-authored (`adapter/overrides/poteto-mode/scripts/worktree-audit.sh`), pinned to the upstream blob. No Cursor transcript lookup or `origin` CLI; adds a CREW column for `<repo>-wt-<run id>` dirs from `isolate:"worktree"`; LAST_CHAT is the last HEAD reflog write. Playbook text still says "audit script is not shipped"; it can now point to `bash <pstack root>/poteto-mode/scripts/worktree-audit.sh`.
- 32: scripts count is now 3 allowlist entries plus 1 ported.
- 26 `reflect`/`user-rules`: destinations checked against the bundled Crew docs (`~/.kiro/crew/skills/`, `~/.kiro/steering/`, `<project>/.kiro/skills/` with trust, `learn_add`). Added steering and project skills, `learn_add` refusal cases, and "`pinned_memory` is one chat only" via `adapter/append/reflect.md` and `adapter/port-only/user-rules.md` (edited in place: the compose validator requires port-only text under `adapter/port-only/`).
- 27 `ketchup-video`: override; checks `ffmpeg` and a slide source first, falls back to `ketchup` text, delivers with `file_send`.

## Other changes
`rules/overrides.json` (new), `overrides.schema.json` gets optional `owner_file`, `docs/compatibility-matrix.md` rows for statechart, ketchup-video, show-me-your-work, `rules/include.json`/`exclude.json`, `tools/sync/{generate,rules}.mjs`, `tools/lib/validators.mjs`, `tests/sync/scripts-allow.test.mjs`, `tests/sync/update.test.mjs` (denylist check skips non-Markdown).

## Unverified
Nothing was executed except `worktree-audit.sh` (read-only, on this repo). Not run: `watch-pr`, `statechart`, `log.sh`, ffmpeg slides, any LLM flow. Crew's `file_send` behaviour for video and `bun install` inside the read-only installed skill folder are untested.
