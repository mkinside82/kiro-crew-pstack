status: paused

# Parity: playbooks line (paused)

- Done (on branch `wip/parity-playbooks`, NOT on main): new rules in `rules/substitutions.json` (forge/`origin pr` removal, `list_sessions`/`get_chat_session`/recall for transcripts, `browser`/`web-verify`/`computer_*` for control-ui/cli, crystallize for create-skill, sidebar -> `list_sessions`) and new tokens in `rules/denylist.json`.
- Remaining: `node tools/sync/index.mjs` stops with "substitution matched 0 times: pl-bab-use" (babysit line 6 is already rewritten by rule `pb-bab-watch`, so drop or retarget `pl-bab-use`, `pl-bab-origin`). Then re-run sync until clean, regenerate `generated/`, run `npm test`, `node tools/generate.mjs --check`, `node tools/validate.mjs`, `node tools/sync/index.mjs --check`, add a test, and rebase onto main.
- Not verified: no generated output, no tests run for these rules. Sync needs network (gh) to fetch upstream blobs.
