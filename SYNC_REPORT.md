# Sync report

- Upstream: cursor/plugins@3f7f415a493a0d5d42c8a178469f0146e8e7f6a1 (pstack 0.15.51)
- Last commit touching pstack/: aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb
- Release: 0.1.0-dev, adapter 1
- Generated files: 91 (skills: 55); classes generated: C1, C3, C3+C2, C3+C4
- Not generated yet: 3 upstream files in 2 entries; excluded: 552 files

## Generated changes (vs generated/ on disk before this run)

### Added (0)
- none

### Changed (15)
- `release.json`
- `skills/pstack-figure-it-out/SKILL.md`
- `skills/pstack-poteto-help/SKILL.md`
- `skills/pstack-poteto-help/references/recipes.md`
- `skills/pstack-poteto-mode/SKILL.md`
- `skills/pstack-poteto-mode/playbooks/autonomous-run.md`
- `skills/pstack-poteto-mode/playbooks/autopilot-full.md`
- `skills/pstack-poteto-mode/playbooks/bug-fix.md`
- `skills/pstack-poteto-mode/playbooks/eval.md`
- `skills/pstack-poteto-mode/playbooks/feature.md`
- `skills/pstack-poteto-mode/playbooks/hillclimb.md`
- `skills/pstack-poteto-mode/playbooks/perf-issue.md`
- `skills/pstack-poteto-mode/playbooks/prototype.md`
- `skills/pstack-poteto-mode/playbooks/refactoring.md`
- `skills/pstack-poteto-mode/playbooks/runtime-forensics.md`

### Removed (0)
- none

## Composed and overridden files

| File | Owner | Upstream source |
|---|---|---|
| `skills/pstack-poteto-mode/SKILL.md` | append | `skills/poteto-mode/SKILL.md` |
| `skills/pstack-worker-contract/SKILL.md` | port-only | none |
| `skills/pstack-user-rules/SKILL.md` | port-only | none |

## Generated skills

- pstack-architect
- pstack-arena
- pstack-automate-me
- pstack-benchmark-checklist
- pstack-blast-radius
- pstack-bro
- pstack-correct
- pstack-create-formal-verification-skill
- pstack-create-verification-skill
- pstack-figure-it-out
- pstack-how
- pstack-in-your-own-words
- pstack-interrogate
- pstack-ketchup
- pstack-maintain-formal-verification-skill
- pstack-maintain-verification-skill
- pstack-no-comments
- pstack-no-prose
- pstack-poteto-help
- pstack-poteto-mode
- pstack-principle-attack-the-premise
- pstack-principle-boundary-discipline
- pstack-principle-build-the-lever
- pstack-principle-encode-lessons-in-structure
- pstack-principle-exhaust-the-design-space
- pstack-principle-experience-first
- pstack-principle-explain-the-number
- pstack-principle-fix-root-causes
- pstack-principle-foundational-thinking
- pstack-principle-guard-the-context-window
- pstack-principle-laziness-protocol
- pstack-principle-make-operations-idempotent
- pstack-principle-migrate-callers-then-delete-legacy-apis
- pstack-principle-minimize-reader-load
- pstack-principle-model-the-domain
- pstack-principle-never-block-on-the-human
- pstack-principle-outcome-oriented-execution
- pstack-principle-prove-it-works
- pstack-principle-redesign-from-first-principles
- pstack-principle-separate-before-serializing-shared-state
- pstack-principle-sequence-verifiable-units
- pstack-principle-subtract-before-you-add
- pstack-principle-test-behavior-not-implementation
- pstack-principle-type-system-discipline
- pstack-recall
- pstack-reflect
- pstack-reframe
- pstack-sharpen
- pstack-swarm
- pstack-tdd
- pstack-teach
- pstack-technical-writing
- pstack-typescript-best-practices
- pstack-unslop
- pstack-why

## Unsupported: not generated in this run

These upstream components need compose rules, overrides or port-authored files that this engine version does not implement. They are listed, not guessed.

| Class | Upstream path | Files | Reason |
|---|---|---:|---|
| C3 | `skills/show-me-your-work/**` | 2 | log.sh step rewritten by rule; scripts C5-deferred (MVP-B: not generated; see SYNC_REPORT) |
| C4 | `skills/setup-pstack/**` | 1 | port-only rewrite: Crew setup writes the port model data file (MVP-B: not generated; see SYNC_REPORT) |

## Excluded (matrix C5, ADR-0006)

| Pattern | Files | Reason |
|---|---:|---|
| `automations/benny/**` | 12 | Cursor Automations only (matrix 4.4, C5) |
| `**/scripts/**` | 513 | Executable scripts are not shipped (ADR-0003, matrix C5-deferred) |
| `**/package.json` | 0 | Script dependency manifest, not shipped (ADR-0003) |
| `**/bun.lock` | 0 | Script dependency lock, not shipped (ADR-0003) |
| `docs/**` | 18 | Upstream guide, reference only, not installed (matrix 4.4) |
| `assets/**` | 1 | Logo, not copied (matrix 4.4) |
| `.cursor-plugin/**` | 1 | Cursor plugin manifest (matrix 4.4, C5) |
| `plugin.json` | 1 | Plugin manifest; replaced by the installer manifest (matrix 4.4, C5) |
| `README.md` | 1 | Upstream README not installed (matrix 4.4, C5) |
| `.gitignore` | 1 | Upstream ignore rules not installed (matrix 4.4, C5) |
| `skills/make-bot-ui/**` | 1 | Cursor webhooks (matrix 4.3.7, C5) |
| `skills/statechart/**` | 2 | Needs Java/mise/network at first run; deferred (matrix 4.3.6, C5-deferred) |
| `skills/ketchup-video/**` | 1 | Needs a renderer (matrix 4.3.4, C5) |

## Substitution rule matches

| Rule | Matches |
|---|---:|
| c1-slash-use-for | 15 |
| c1-link-prefix | 1 |
| c1-principle-bold-ref | 5 |
| c1-skill-bold-ref | 12 |
| c1-skill-code-ref | 19 |
| c1-why-desc-how | 1 |
| p-subagents-block | 1 |
| p-kickoff | 1 |
| p-deslop | 1 |
| p-control | 1 |
| p-babysit | 1 |
| p-todolist | 1 |
| p-todolist-open | 3 |
| p-todolist-word | 1 |
| p-task-spawn | 1 |
| a-desc | 1 |
| a-path | 1 |
| pb-author | 1 |
| pb-auto-loop | 1 |
| pb-auto-ask | 1 |
| pb-ap-owner | 1 |
| pb-ap-deslop | 1 |
| pb-ap-ctl | 1 |
| pb-ap-loop | 1 |
| pb-ship-cloud | 1 |
| pb-ship-watch | 1 |
| pb-bab-watch | 1 |
| pb-bug-loop | 1 |
| pb-eval-model | 1 |
| pb-eval-tr | 1 |
| pb-pr-deslop | 1 |
| pb-sp-tr | 1 |
| pb-vp-loop | 1 |
| pb-vp-ctl | 1 |
| pb-wc-audit | 1 |
| pb-wc-app | 1 |
| rc-tr | 1 |
| rc-agent | 1 |
| rf-dest | 1 |
| am-cs | 1 |
| am-find | 1 |
| am-ask1 | 1 |
| am-tr | 1 |
| am-ask2 | 1 |
| am-author | 1 |
| am-path | 1 |
| am-alone | 1 |
| how-spawn | 1 |
| nc-spawn | 1 |
| in-rev | 1 |
| ar-pick | 1 |
| ar-spawn | 1 |
| ar-judge | 1 |
| sw-model | 1 |
| sw-spawn | 1 |
| sw-branch | 1 |
| cf-statechart | 1 |
| ph-model-state | 1 |
| ph-model-ask | 1 |
| ph-setup | 1 |
| ph-modes | 1 |
| ph-rows | 5 |
| ph-notin | 1 |
| ph-t1 | 1 |
| ph-t2 | 1 |
| ph-t3 | 1 |
| ph-t4 | 1 |
| ph-babysit | 1 |
| ph-plan | 1 |
| ph-pr-loop | 1 |
| ph-rec-loop | 1 |
| g-docs-link | 5 |
| g-skill-link | 37 |
| g-bold-skill | 43 |
| g-slash-skill | 129 |
| g-principle | 19 |
| g-principle-tpl | 1 |
| g-proj-skills | 5 |
| g-rules-dir | 1 |
| g-bugbot | 13 |
| f1-role-model | 5 |
| f1-control-skill | 4 |
| f1-other-vendor | 1 |
| f1-diff-models | 1 |
| f1-cloud-swarm | 1 |
| f1-cloud-isolation | 1 |
| f2-smyw-skill | 4 |
| f2-smyw-route | 1 |
| f2-smyw-recipe | 1 |

## References to skills that are not generated yet

- none

