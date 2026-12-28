# MVP independent verification

Verifier: independent worker (did not implement). Target: `main` HEAD `55528d0`. Date: 2026-12-28. No code or generated file was changed. All writes went to `/tmp/mvpv` (scratch HOME and `KIROCREW_HOME`); real `~/.kiro` was not touched. Node 26, kirocrew 0.17.0.

## Verdict: conditional pass (条件付き合格)

Install, update, pin, rollback, uninstall, sync and the CI design work as claimed. Poteto Mode is usable, but the generated text still contains Cursor-only model instructions (finding F1), and live delegation was not run (item 5).

| # | Item | Run? | Result |
|---|---|---|---|
| 1 | `npm test`, `npm run validate`, sync `--check` twice | Run | Pass. 191/191 tests, validate ok (8 data files), `sync:check` twice: `diff vs disk +0 ~0 -0`, `git status` clean |
| 2 | install -> status -> doctor -> update -> pin -> rollback -> uninstall with foreign skill/agent | Run | Pass. Foreign files byte-identical (sha1 checked) after every step. After uninstall no `pstack-*` file remains outside `backups/` |
| 3 | Skills load; poteto-mode has no Cursor-only leftovers | Run + read | Partial. 57 `pstack-*` skills listed `LIVE`. Cursor model slugs remain in 4 playbooks (F1) |
| 4 | `kirocrew agent validate` on all pstack agents | Run | Pass. Directory run: `Checked 3 agent spec(s): 0 problem(s)` (2 pstack + 1 foreign). Both agents are in Crew's roster (`list_agents`) |
| 5 | Delegation / parallel with real `spawn_run` | Not run | Unverified. See below |
| 6 | Sync follows upstream, fail-closed, report | Run | Pass. See below |
| 7 | Workflow security (static read) | Read | Pass with one note |

## Evidence

### 1. Tests
`npm test` tail: `tests 191 / pass 191 / fail 0` (27 s). `npm run sync:check` twice: `check ok: 92 generated files, diff vs disk +0 ~0 -0 (no changes)`, `git status --short` empty.

### 2. Installer (scratch `HOME=/tmp/mvpv/home`, `--prefix`)
Pre-planted `.kiro/crew/skills/foreign-skill/SKILL.md` and `.kiro/agents/foreign-agent.json`.
- `install` rc=0; 97 files under `.kiro`, 2 pstack agents, 59 skill dirs (57 pstack + `pstack-licenses` + foreign).
- `status`: `counts: ok 91, modified 0, missing 0, extra 0`. `doctor`: `healthy`. `update`: rc=0. `pin 0.1.0-dev`: rc=0. `rollback`: restored manifest, rc=0. `uninstall`: rc=0, `user overrides left in place`.
- After uninstall, the only new files are Crew's own logs and installer `backups/` (kept so `rollback` can restore). Foreign skill and agent sha1 unchanged.

### 3. Skills
`kirocrew skills list --live` (scratch `KIROCREW_HOME`): 57 `pstack-*` rows plus `foreign-skill`, all `LIVE`. Every description starts with the opt-in prefix "Use only when the user or a pstack skill names ...".
Read in full: `pstack-poteto-mode/SKILL.md`, `playbooks/hillclimb.md`, `eval.md`, `runtime-forensics.md`. The main SKILL.md and the appended Kiro runtime section are consistent (Conductor is root, `spawn_run`, helper cap 3, no second orchestration layer).

**F1 (important): Cursor-only model instructions remain in generated playbooks.** The handoff says a grep for model slugs found none. Reproduce:
```
cd generated && grep -rn "claude-opus-5-5-xhigh-fast" skills
```
Hits: `playbooks/bug-fix.md:11`, `feature.md:14`, `hillclimb.md:14`, `perf-issue.md:19`, `refactoring.md:13` ("Delegate ... using your configured <role> model (default `claude-opus-5-5-xhigh-fast`)"). Kiro Crew has no per-role model file, and `SKILL.md` itself says "never pass a slug you have not seen listed". A helper following the playbook can pass an invalid `model` to `spawn_run`. Also:
- `eval.md:23` "from a vendor other than yours" and `eval.md:20` "on different models" conflict with "second model family only when the user names one".
- `bug-fix.md:9`, `prototype.md:13`, `perf-issue.md:7`, `runtime-forensics.md:7` say "via the control skill", while `SKILL.md:23` says "pstack ships no control skill". The playbooks do not say what to do instead.
- `pstack-poteto-help/SKILL.md:58` and `:119` still mention "cloud agents" (not available in Crew).
Impact: wrong or confusing instructions at run time, not a crash. Fix is a few substitution rules.

**F2 (known, accepted by MVP-B): `pstack-show-me-your-work` is named in 6 places and does not exist.** Playbooks `hillclimb`, `autonomous-run`, `pause-safely`, `autopilot-full`, SKILL.md `:27`, `figure-it-out`. A helper will look for a missing skill. Already listed in the handoff; keep it in known limitations.

### 4. Agents
`pstack-poteto-agent` has `tools` read/grep/glob/code/write/shell, `allowedTools` read-only subset, no model, hooks or MCP. `pstack-comment-sicko` is read-only. Both pass `agent validate`. `kirocrew agent list` does not show them; that table is the configured-agent registry, not the file roster (same as the spike). `list_agents()` returns `['foreign-agent','pstack-comment-sicko','pstack-poteto-agent']`.

### 5. Delegation and parallel run: NOT VERIFIED
- A real run needs the agent installed in the real Crew home, which this task forbids. I called `spawn_run(agent="pstack-poteto-agent")` from the live session: refused before any LLM call (`agent 'pstack-poteto-agent' not found; available: kirocrew-dashboard-author, ...`). This confirms the agent is visible only after install, nothing more.
- Starting a separate scratch gateway needs a login and credits; not attempted.
- `kirocrew usage`: `No usage recorded in this window` (0 credits spent by this verification).
- Not verified: agent selection through `spawn_run`, helper cap 3, `isolate: "worktree"`, kickoff naming `pstack-worker-contract`. Recommend one manual run after install before v0.1.0: install to the real home, ask the Conductor to start `pstack-poteto-agent` with "list playbook names only".

### 6. Sync tracking (clone of upstream at `/tmp/mvpv/up`, repo copy at `/tmp/mvpv/repo`, `--source git:`)
| Fake upstream commit | Result |
|---|---|
| Reworded one anchored line in `poteto-mode/SKILL.md` | `STOP unsupported-input: substitution matched 0 times ... (anchor changed or rule dead) [p-kickoff]`, rc=2, nothing written |
| Added unclassified skill `newthing` | `STOP unsupported-input: unclassified upstream file ... [skills/newthing/SKILL.md]`, rc=2, nothing written |
| Deleted `sharpen` | `STOP unsupported-input: reference to unknown skill 'pstack-sharpen' [pstack-poteto-help]`, rc=2, nothing written |
| Modified `bro` and `unslop` | `sync ok ... ~87`; `SYNC_REPORT.md` lists "Modified (2): skills/bro/SKILL.md, skills/unslop/SKILL.md"; lock updated; following `--check` ok. 87 files change because the generated marker embeds the upstream commit |
`tests/sync` also pass (80/0).

### 7. Workflows (static read of all four)
- Default `permissions: contents: read`; write scopes only on `release/publish` (`contents: write`, `environment: release`) and `sync/open-pr` (`contents`, `pull-requests: write`).
- All `uses:` pinned to full commit SHAs (checkout, upload/download-artifact), `persist-credentials: false` everywhere.
- Sync runs upstream bytes only in the read-only job; the write job re-verifies the artifact, allowlists paths, and opens a PR. No auto-merge, no `pull_request_target`, untrusted inputs go through `env:`.
- Note: the workflows have never run on GitHub (the handoff says so). Whether the `release` environment has required reviewers is a repo setting, not checked.

## Definition of Done: not met or not verified
| DoD item | Status |
|---|---|
| Poteto Mode main features usable in Crew | Mostly. Fix F1 first; F2 missing skill |
| Auto-follow upstream | Verified locally (fail-closed, report). GitHub Actions never run; sync.yml needs network and `gh` |
| Install and update | Verified (item 2). Trust root for `release.json` is the lock in the same tree, no signature (known, out of MVP) |
| Main behavior verified | Delegation, parallel, `cron_add`/`monitor_*` polling, `.kiro/skills` project layout: **unverified** |
| Unsupported items stated | `setup-pstack`, `show-me-your-work`, per-role models, cloud agents, `disable-model-invocation` (opt-in prefix only, untested) are listed in handoff; add F1/F2 |
| Saved to GitHub | Not checked here; push is the user's step. Local commit only |

Not checked: Node 20 (only Node 26 available), Windows, a live Crew session using the installed skills.
