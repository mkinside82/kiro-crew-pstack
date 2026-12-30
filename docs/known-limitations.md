# Known limitations

> Unofficial, independent port. Not affiliated with Cursor, Kiro, or the upstream author. Japanese: [docs/ja/known-limitations.md](ja/known-limitations.md).

Each item is **Not verified** (code or config exists, never run in the real environment), **Not fully reproduced**, **Not supported** (left out on purpose), or a **Constraint** (a fact about the platform or the output).

## Not verified

- **Slash prompts.** Whether Crew expands `/why` and `/poteto-mode`, including inside a Conductor chat. The built-in command list the installer checks is a static copy of Crew 0.17.1; a newer Crew may reserve more names.
- **Per-role models.** Whether sessions load `~/.kiro/steering/pstack/models.md` and whether helpers follow it.
- **Loops and PR polling** (`monitor_start`, `cron_add`), `spawn_continue` and `isolate: "worktree"` with pstack playbooks.
- **Scripts.** Only `worktree-audit.sh` was run. `watch-pr`, `statechart`, the `show-me-your-work` log script and `ffmpeg` slides were not. Script review was a static read by an agent; owner review is pending.
- **Transcript lookups** (`list_sessions`, `search_chat_history`, `get_chat_session`): return formats unverified.
- **Model-invocation guard.** The opt-in description prefix is untested beyond three unnamed requests that did not load Poteto Mode.
- **Playbooks.** No LLM flow of any playbook has been run end to end.
- **Delegation in a real Kiro Crew chat.** A minimal live check passed for delegation to `poteto-agent` and for two parallel `spawn_run` calls ([result](reviews/live-verification.md)). `$name` expands only in a message typed in the dashboard, not in `spawn_run` children, so briefs carry absolute skill paths ([live check 2](reviews/live-verification-2.md), [live check 3](reviews/live-verification-3.md)).
- **GitHub Actions.** CI, the upstream watch and Sync have run successfully. Sync PR creation (`open-pr`) is untested, as is the ruleset and environment setup in [repo-settings.md](repo-settings.md).
- **Node 20.** Only Node v26 was used.
- **Project layout.** `.kiro/skills/` (verification skills) and `.kiro/steering/` (`no-prose`) are guesses of the Kiro layout.

## Not fully reproduced

No upstream item was found to be impossible on Kiro Crew. Nine items are only partly reproduced (`disable-model-invocation`, `paths:` auto-activation, Gemini in the reviewer panel, Cursor model slugs, model pin on another backend, Cursor cloud agents, Cursor Automations and `make-bot-ui`, `statechart`, `ketchup-video`). Each has a one-sentence reason in the [README](../README.md#not-fully-reproduced); the full audit is [reviews/parity-gaps.md](reviews/parity-gaps.md).

## Not supported

- **Windows.**
- **Signed releases.** `release.json` is trusted through the lock in the same tree; there is no signature.
- **Project-scope slash prompts.** Slash prompts are user scope only (`~/.kiro/prompts`).

## Constraints

- **Crew version.** Only Crew 0.17.0 and 0.17.1 were examined. `min_crew_version` is set to 0.17.0.
- **Push access.** The Crew sandbox used for development cannot push to GitHub; the maintainer pushes from a local terminal.
- **Skill index budget.** The pstack skill descriptions use about 65% of Crew's skill index (cap 24,750 characters). `doctor` warns above 60% and counts only pstack rows.
- **Denylist gaps.** The tokens `Task` and `readonly` are not on the denylist because a substring match would hit normal text. A human read of every playbook for leftover Cursor wording was not done.
- **Crew platform facts** ([spike](research/kiro-crew-spike.md), Crew 0.17.0): unknown frontmatter keys are ignored; descriptions in the skill index are cut at 300 characters; `session_create` is not exposed to agents, so only `spawn_run` is used; Crew does not archive skills outside `skills/auto/`.
