# Parity: docs refresh (W4)

Sources used: `README.md` and `docs/handoff/parity-*.md` only. Code, `generated/` and README were not touched. English and Japanese were changed together.

## Fixed
- `known-limitations.md` / `ja/`: rewritten. Removed "not ported" (`show-me-your-work`, `setup-pstack`), "per-role models unsupported", "upstream scripts unsupported", and the removed-skill list (deslop, control-ui, `/loop`...). Added the unverified items from the README, the live check, the 9 partly reproduced items (pointer to the README table), the 65% index budget. Sync now "has run"; `open-pr` stays untested.
- `installation.md` / `ja/`: status is pre-release with the live check (was "unverified, nothing real touched" in ja); Crew 0.17.0 and 0.17.1; `doctor` also checks index share and runtimes; added scripts and `models.md` notes; ja gained the name-collision and 0.1.x (`pstack-` prefix) upgrade bullets and the corrected licenses path `skills/pstack/licenses/`; opt-in prefix reason reworded.
- `upstream-sync.md` / `ja/`: removed stale counts, the "written, never run" automation text, the "tools/sync.mjs does not exist" mismatch and the "Not generated yet" list; added a scripts allowlist and compose/overrides section.
- `architecture.md` / `ja/`: ADR-0015 Accepted; compose, overrides, C3/C4 and agent generation marked implemented; CI row updated; "text not implemented" removed.
- `troubleshooting.md` / `ja/`: deferred-class and "mentions `how`/`arena`" rows no longer say "not implemented / not generated".
- `compatibility-matrix.md`: header status line, Status cells for agents, `setup-pstack`, `ketchup-video`, `statechart`, `show-me-your-work`, `worktree-audit.sh`, `watch-pr`, decision D5, and the C-class summary rows.

## Kept on purpose
`pstack-` appears only for the 0.1.x migration, `.pstack-new` files and the `sync/pstack-<sha12>` branch name.

## Not checked
Other `compatibility-matrix.md` rows still say `not-started` (noted in its header); `design.md`, `evaluation.md`, `repo-settings.md` and `docs/adr/` were out of scope.
