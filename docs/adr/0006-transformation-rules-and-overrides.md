# ADR-0006: Transformation rules, overrides, and the no-hand-edit rule

- Status: Accepted (R2, 2026-12-28; revised per review B1, B3, m4)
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
2. `exclude.json`: upstream paths not shipped, each with a reason. Initial list (not yet implemented), consistent with the matrix C5 rows: `automations/benny/**` (Cursor Automations only), `**/scripts/**` (this covers `watch-pr/`, `bootstrap.ts`, `worktree-audit.sh`, `show-me-your-work/scripts/log.sh`, the `statechart` code; ADR-0003, matrix C5-deferred), `**/package.json`, `**/bun.lock`, `docs/**`, `assets/**`, `.cursor-plugin/**`, `plugin.json`, `skills/make-bot-ui/**` (Cursor webhooks), `skills/statechart/**` (needs Java/mise/network at first run; deferred), `skills/ketchup-video/**` (needs a renderer). The matrix is the source of truth for the class of every path; `tests/matrix-vs-rules` fails when `exclude.json` and the matrix disagree.
3. `denylist.json`: tokens that must not appear in any generated file (for example `.cursor/`, `cursor.com`, `AskQuestion`, `subagent_type`, `pstack-models.mdc`, `cursor-team-kit`, `run_in_background`, `/loop`). `rules/denylist.json` is the only denylist; the matrix section 2.3 and the validator reference it. A hit is a hard failure. There is no "unless mapped" exception: a file that must keep a denylisted token needs a declared override entry that names the token and the reason.
4. `overrides.json` plus `overrides/`: the registry of files whose generated form is a **full replacement** that is hand-authored. Each entry: `path`, `kind` (`port-feature` or `policy`), `why`, `since`, `upstream_status`, `base_blob` (the upstream blob the override was written against). An override is the last resort. If upstream changes `base_blob`, the sync stops until a human re-bases the override. The `base_blob` stop applies **only** to full replacements, not to the three primitives below.

Composition primitives (declared in `rules/compose.json`; each entry has `id`, `rationale`, and the owner file under `adapter/`):

5. `append` / `prepend`: attach an adapter-owned file (`adapter/append/<name>.md`) to the end or start of a named upstream file after substitutions. The upstream bytes keep flowing from upstream; only the anchor (end of file, or after the frontmatter for `prepend`) must exist. No `base_blob`, so upstream edits to the file do not stop the sync. Example: the runtime and Conductor rule (`adapter/append/runtime.md`, ADR-0009) appended to `skills/poteto-mode/SKILL.md`.
6. `split` / `derive`: create a new generated skill or file from named upstream sections, selected by heading or by an anchored start/end marker pair (for example `skills/poteto-mode/worker.md` becomes `pstack-worker-contract/SKILL.md` with adapter-owned frontmatter). The sync stops if a named section disappears or is renamed; edits inside a section flow through.
7. `port-only`: files with no upstream source, owned wholly by `adapter/port-only/`: the `pstack-user-rules` skill (0011), `pstack-doctor` notes, license notices (0014). They are never compared with upstream and never trigger a sync stop.

Ownership: every generated file has exactly one owner kind (`rules`, `append`, `split`, `port-only`, `override`), recorded in the `Class` column of the matrix and in `generated/release.json` per file. A file with two owner kinds is a validation failure.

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

## Open items

Unverified premises that remain open after acceptance. Each needs a Kiro Crew test or an owner action; none is assumed true.

- Whether `poteto-mode/SKILL.md` needs more than the expected number of substitution rules (about 400 Cursor-token hits found by the reviewer); measure in the first implementation pass and consider `split` plus a smaller router if it is fragile.
- Heading structure of upstream `worker.md` and `poteto-mode/SKILL.md` must be read in full before `split` anchors are fixed.
