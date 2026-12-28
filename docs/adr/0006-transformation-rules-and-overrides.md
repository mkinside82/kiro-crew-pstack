# ADR-0006: Transformation rules, overrides, and the no-hand-edit rule

- Status: Proposed
- Date: 2026-12-28

## Context

Facts:
- Upstream is mostly Cursor-phrased prose: `Task` tool fields, `subagent_type`, `run_in_background`, `AskQuestion`, `/loop`, `~/.cursor/...` paths, model slugs, `cursor-team-kit` skills, Cursor Automations (research A, section 5).
- orca-pstack handles this with ordered substitution rules (each with a mandatory rationale), a denylist of Cursor terms, and a registry of declared forks (research B, 1.2).
- Upstream's own mapping doc `docs/harness/claude-code.md` is a usable template for the vocabulary map.

## Decision

**Generated artifacts are never edited by hand.** A change to anything under `generated/` must be made in exactly one of: the Kiro Crew adapter (0007), a transformation rule, or an explicit override. CI fails if `generated/` differs from what the generator produces (0010, 0013).

Rule files (`rules/`):
1. `substitutions.json`: ordered list. Each rule has `id`, `files` (path regex relative to upstream `pstack/`), `pattern` (literal preferred; `regex` allowed), `replacement`, `rationale` (mandatory), `expect` (`min` matches, default 1), and `status` (`active`). Prefer anchored inserts: match an upstream sentence and keep it, then append Kiro text, so unrelated upstream edits still merge.
2. `exclude.json`: upstream paths not shipped, each with a reason. Initial proposals (not yet implemented): `automations/benny/**` (Cursor Automations only), `**/scripts/**` and `**/package.json`, `bun.lock` (0003), `docs/**`, `assets/**`, `.cursor-plugin/**`, `plugin.json`, `skills/make-bot-ui/**` (Cursor webhooks), `skills/statechart/**` (needs Java/mise/network at first run; revisit).
3. `denylist.json`: tokens that must not appear in any generated file (for example `.cursor/`, `cursor.com`, `AskQuestion`, `subagent_type`, `pstack-models.mdc`, `cursor-team-kit`, `run_in_background`, `/loop` unless mapped). A hit is a hard failure.
4. `overrides.json` plus `overrides/`: the registry of files whose generated form is hand-authored. Each entry: `path`, `kind` (`port-feature` or `policy`), `why`, `since`, `upstream_status`, `base_blob` (the upstream blob the override was written against). An override is the last resort. If upstream changes `base_blob`, the sync stops until a human re-bases the override.

Every rule and override change goes through PR review. A rule with no `rationale` fails validation.

Unsupported mappings are not guessed. If upstream uses a Cursor mechanism with no verified Kiro Crew equivalent, the rule either removes the skill/step with a visible note in the generated file ("not available in Kiro Crew: <reason>") or excludes the skill. Unverified equivalents stay in `docs/compatibility-matrix.md` (written by another work item) and are not encoded in rules until verified.

## Consequences

- Positive: every difference between upstream and shipped text is traceable to a rule id and a rationale.
- Positive: the "rule must still match" check catches upstream rewording.
- Negative: rule authoring is manual work and the first pass will need many rules; the denylist makes gaps visible instead of silent.
- Negative: overrides are a permanent maintenance cost; keep them to a small number (orca-pstack keeps a handful).

## Alternatives

- Allow hand edits in `generated/` with a "keep local changes" merge: easy short term, but breaks reproducibility and hides drift. Rejected.
- Unchanged upstream text with runtime translation by the agent (k-stack's `adapters/kiro.md` approach, which is applied at install time): leaves Cursor terms in the prompt and relies on the model to translate; weaker, not testable.
- LLM-rewrite per sync: non-deterministic and violates 0005.
