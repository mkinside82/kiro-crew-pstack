# MVP final handoff (MVP-D)

## Fixed

- **F1.** Nine new rules in `rules/substitutions.json` (ids `f1-*`) remove the Cursor model slug `claude-opus-5-5-xhigh-fast` and "configured <role> model" (bug-fix, feature, hillclimb, perf-issue, refactoring playbooks), "via the (matching) control skill" (bug-fix, prototype, perf-issue, runtime-forensics), "vendor other than yours" and "on different models" (eval), and "cloud agents" (poteto-help, two places). Replacement text matches `runtime.md`: default model, another model only if the user names one. `generated/` was regenerated with `npm run sync`, not edited by hand (15 files changed).
- **F2.** The six `pstack-show-me-your-work` references (hillclimb, autonomous-run, autopilot-full, figure-it-out, poteto-mode SKILL.md, poteto-help recipe) now say "a plain log file (no show-me-your-work skill in this port)". The name is removed from `KNOWN_NOT_GENERATED` in `tests/sync/poteto.test.mjs`; only `pstack-setup-pstack` stays on the list.
- A new test fails if the slug, "configured <role> model", "vendor other than yours", "control skill" or "run them as cloud agents" return.
- `README.md`, `README.ja.md`, `docs/known-limitations.md`, `docs/ja/known-limitations.md`, `docs/installation.md` and `docs/ja/installation.md` were brought in line with the current state (Poteto Mode and 2 agents exist; quick start; sync and watch workflows; limits).

## Tests

- `npm test`: 192 pass, 0 fail (Node v26).
- `npm run sync:check`: `check ok: 92 generated files, diff vs disk +0 ~0 -0`.
- `npm run validate`: ok.
- Re-grep of `generated/` for model slugs, "configured ... model", control skill, cloud agents and `pstack-show-me-your-work`: no instruction left. Remaining hits are statements that a feature is unavailable, upstream links, and "Different models catch different real bugs" (blast-radius, interrogate row in poteto-help), which are advice, not a slug or a missing skill.

## Still unverified

- Real Kiro Crew: `spawn_run` delegation and parallel runs, agent selection, PR polling with `cron_add` / `monitor_*`.
- GitHub Actions: no workflow has run on GitHub.
- Node 20 (only Node v26).
- Opt-in description prefix (no `disable-model-invocation` equivalent), `.kiro/skills` layout.
- `show-me-your-work` and `setup-pstack` are not ported.
- No human read of every playbook for other Cursor wording.
- Not committed or checked: push (the user pushes), `NOTICE.md` content.
