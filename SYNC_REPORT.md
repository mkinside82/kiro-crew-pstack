# Sync report

- Upstream: cursor/plugins@3f7f415a493a0d5d42c8a178469f0146e8e7f6a1 (pstack 0.15.51)
- Last commit touching pstack/: aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb
- Release: 0.1.0-dev, adapter 1
- Generated files: 41 (skills: 38); classes generated: C1 only
- Not generated yet: 51 upstream files in 20 entries; excluded: 552 files

## Generated changes (vs generated/ on disk before this run)

### Added (42)
- `licenses/LICENSE-upstream-pstack`
- `licenses/NOTICE.md`
- `release.json`
- `skills/pstack-architect/SKILL.md`
- `skills/pstack-benchmark-checklist/SKILL.md`
- `skills/pstack-blast-radius/SKILL.md`
- `skills/pstack-bro/SKILL.md`
- `skills/pstack-correct/SKILL.md`
- `skills/pstack-in-your-own-words/SKILL.md`
- `skills/pstack-principle-attack-the-premise/SKILL.md`
- `skills/pstack-principle-boundary-discipline/SKILL.md`
- `skills/pstack-principle-build-the-lever/SKILL.md`
- `skills/pstack-principle-encode-lessons-in-structure/SKILL.md`
- `skills/pstack-principle-exhaust-the-design-space/SKILL.md`
- `skills/pstack-principle-experience-first/SKILL.md`
- `skills/pstack-principle-explain-the-number/SKILL.md`
- `skills/pstack-principle-fix-root-causes/SKILL.md`
- `skills/pstack-principle-foundational-thinking/SKILL.md`
- `skills/pstack-principle-guard-the-context-window/SKILL.md`
- `skills/pstack-principle-laziness-protocol/SKILL.md`
- `skills/pstack-principle-make-operations-idempotent/SKILL.md`
- `skills/pstack-principle-migrate-callers-then-delete-legacy-apis/SKILL.md`
- `skills/pstack-principle-minimize-reader-load/SKILL.md`
- `skills/pstack-principle-model-the-domain/SKILL.md`
- `skills/pstack-principle-never-block-on-the-human/SKILL.md`
- `skills/pstack-principle-outcome-oriented-execution/SKILL.md`
- `skills/pstack-principle-prove-it-works/SKILL.md`
- `skills/pstack-principle-redesign-from-first-principles/SKILL.md`
- `skills/pstack-principle-separate-before-serializing-shared-state/SKILL.md`
- `skills/pstack-principle-sequence-verifiable-units/SKILL.md`
- `skills/pstack-principle-subtract-before-you-add/SKILL.md`
- `skills/pstack-principle-test-behavior-not-implementation/SKILL.md`
- `skills/pstack-principle-type-system-discipline/SKILL.md`
- `skills/pstack-reframe/SKILL.md`
- `skills/pstack-sharpen/SKILL.md`
- `skills/pstack-tdd/SKILL.md`
- `skills/pstack-teach/SKILL.md`
- `skills/pstack-technical-writing/SKILL.md`
- `skills/pstack-typescript-best-practices/SKILL.md`
- `skills/pstack-typescript-best-practices/references/patterns.md`
- `skills/pstack-unslop/SKILL.md`
- `skills/pstack-why/SKILL.md`

### Changed (0)
- none

### Removed (0)
- none

## Generated skills

- pstack-architect
- pstack-benchmark-checklist
- pstack-blast-radius
- pstack-bro
- pstack-correct
- pstack-in-your-own-words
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
- pstack-reframe
- pstack-sharpen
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
| C3+C2 | `skills/automate-me/**` | 1 | transcript source maps to Crew chat-history tools |
| C3+C2 | `skills/recall/**` | 1 | chat-history tools |
| C3+C2 | `skills/reflect/**` | 1 | matrix P6 |
| C3+C2 | `skills/swarm/**` | 1 | parallel execution maps to spawn_run (matrix P2) |
| C3+C4 | `skills/interrogate/**` | 1 | adversarial review panel (matrix P4) |
| C3 | `agents/**` | 2 | poteto-agent and comment-sicko agent JSON need the adapter agent template (ADR-0007) |
| C3 | `skills/arena/**` | 1 | cloud runners map to worktree isolation; cross-judge (matrix P3) |
| C3 | `skills/create-formal-verification-skill/**` | 1 | needs appended note: statechart not shipped |
| C3 | `skills/create-verification-skill/**` | 4 | output location becomes .kiro/skills |
| C3 | `skills/figure-it-out/**` | 1 | Task/model wording needs substitutions |
| C3 | `skills/how/**` | 1 | one subagent mention; matrix lists C3 |
| C3 | `skills/ketchup/**` | 1 | chat-history source |
| C3 | `skills/maintain-formal-verification-skill/**` | 1 | needs appended note: statechart not shipped |
| C3 | `skills/maintain-verification-skill/**` | 1 | parallel readers via P2 |
| C3 | `skills/no-comments/**` | 1 | spawns comment-sicko (matrix P4) |
| C3 | `skills/no-prose/**` | 1 | 3 Cursor-token hits need substitutions |
| C3 | `skills/poteto-help/**` | 3 | recipes with cloud agents become unavailable; needs substitutions |
| C3 | `skills/poteto-mode/**` | 25 | router skill, worker contract split, 22 playbooks (4 provisional C1) need rules+append+split (matrix P1) |
| C3 | `skills/show-me-your-work/**` | 2 | log.sh step rewritten by rule; scripts C5-deferred |
| C4 | `skills/setup-pstack/**` | 1 | port-only rewrite: Crew setup writes the port model data file |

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
| c1-slash-use-for | 6 |
| c1-link-prefix | 1 |
| c1-principle-bold-ref | 5 |
| c1-skill-bold-ref | 4 |
| c1-skill-code-ref | 19 |
| c1-why-desc-how | 1 |

## References to skills that are not generated yet

- `skills/pstack-architect/SKILL.md` -> pstack-arena
- `skills/pstack-blast-radius/SKILL.md` -> pstack-arena, pstack-how
- `skills/pstack-teach/SKILL.md` -> pstack-how
- `skills/pstack-why/SKILL.md` -> pstack-how

