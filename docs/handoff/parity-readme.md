# Parity: README (W3)

## Changes
`README.md` and `README.ja.md`: status (235 tests, no "MVP"), contents (61 skills, 3 agents, 55 slash prompts), Usage (slash prompts, `poteto` agent, `setup-pstack`, scripts and allowlist, update with `adopt`), a table of partly reproduced items with one-sentence reasons, and Known limitations with unverified items. Sources: `docs/reviews/parity-gaps.md` and `docs/handoff/parity-*.md` only. Removed: the "not supported: setup-pstack, show-me-your-work, per-role models" text, which is now stale.

## Items listed in the README (9 rows, all partial; none is wholly not reproducible)
1. `disable-model-invocation`
2. `paths:` auto-activation (`typescript-best-practices`)
3. Gemini in the reviewer panel
4. Cursor model slugs (`-fast` variants)
5. Model pin on a non-default backend
6. Cursor cloud agents
7. Cursor Automations (Benny) and `make-bot-ui`
8. `statechart`
9. `ketchup-video`

## Not verified
README claims about live behaviour (slash expansion, steering file, loops, scripts other than `worktree-audit.sh`) are stated as unverified, following the handoffs. `docs/known-limitations.md`, `docs/ja/*` and `docs/compatibility-matrix.md` were not touched and may still say `setup-pstack` is not ported.
