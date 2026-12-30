# Parity: playbooks line

Rows from `docs/reviews/parity-gaps.md`:

- Row 24 (transcripts): session-pickup, eval, recall and automate-me now use `list_sessions`, `search_chat_history`, `get_chat_session` and the recall skill (rules `pl-sp-list`, `pl-rc-order`, `pl-rc-tr2`, `pl-am-tr`, `rc-tr`). Returned formats remain unverified.
- Row 22 (control-ui/cli): shipping, autopilot-full and poteto-mode name the `browser` tool, `web-verify` skill, `computer_*` tools and the app's own CLI (rules `pb-ship-cloud`, `pb-ap-ctl`, `p-control`). All names exist in `~/.kiro/crew/skills` or the tool list.
- Row 23 (create-skill): authoring playbook points to `crystallize` and dashboard Create Skill (`pb-author`).
- Row 21 (/deslop): already `unslop` via existing rules; the "not available" line in poteto-mode comes from `adapter/append/runtime.md`, owned by another line, so it still names deslop.
- Row 25 (Cursor-specific steps): removed `origin pr`/Origin forge text in shipping, babysit, autopilot-full, opening-a-pr, bugbot-triage; sidebar -> `list_sessions`. Denylist adds `origin pr`, `command -v origin`, `Origin's CLI`, `Project workers`, `Application Support/Cursor`, `~/.cursor`.

Changed: `rules/substitutions.json`, `rules/denylist.json`, `generated/**`, `tests/sync/playbook-parity.test.mjs`.

Tests: `npm test`, `generate --check`, `validate`, `sync --check` (see final run).

Unverified: no live LLM run; upstream "Project workers" text does not exist at the pinned commit, so only a denylist token was added. `SKILL.md` line in poteto-mode listing deslop/control-ui is in another line's file.
