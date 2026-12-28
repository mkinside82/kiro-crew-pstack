# R1 independent design review

Reviewer: independent worker (did not write the reviewed documents). Date: 2026-12-28.
Scope: `docs/compatibility-matrix.md` (389 lines), `docs/adr/0001..0014` + README, background `docs/research/*.md`, `docs/design.md`, `.github/workflows/upstream-watch.yml`.
Repo state reviewed: `1448df9` (HEAD of main when review started).
Method: read all documents; shallow-cloned `cursor/plugins` to `/tmp/up` (read only, nothing executed) and re-checked upstream claims; queried `gh api repos/cursor/plugins/commits?path=pstack`. Kiro Crew behavior was NOT exercised; Crew claims are checked only against `docs/research/kiro-crew-native.md` (K).
Severity: **blocker** = implementation round cannot start or will build contradictory things; **major** = likely rework or security/behavior defect; **minor** = fix when convenient.

## 0. Verdict

The upstream facts are accurate and the architecture is sound. Two things block Round 2: (1) the matrix and the ADRs disagree on whether upstream scripts, autopilot and `statechart` ship (B1, B2); (2) there is no owner for port-authored prose (Kiro-specific text, split `worker-contract`, reflect overrides), which the sync model cannot carry without freezing files (B3). Fix those three in the documents before assigning implementation work.

## 1. Upstream facts checked (confirmed)

| Claim | Result |
|---|---|
| Upstream `3f7f415a493a0d5d42c8a178469f0146e8e7f6a1` is repo HEAD; last commit touching `pstack/` is `aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb` (2026-12-04) | Confirmed (HEAD of shallow clone; `gh api` path-filtered). |
| pstack 0.15.51, 643 files, MIT | Confirmed (`plugin.json`, `find -type f` = 643). |
| 60 skills, 24 `principle-*`, 22 playbooks, 2 agents, no hooks | Confirmed. Skill group counts in matrix 4.3 add up to 60. |
| `poteto-mode/SKILL.md` 11,238 bytes; `scripts/` = `bootstrap.ts`, `bun.lock`, `package.json`, `watch-pr/` (12 files), `worktree-audit.sh` | Confirmed. `package.json` depends on `commander` 14.0.0, dev deps `bun-types@latest`, `typescript@latest`. |
| `statechart` runs on Node 22.18+/Bun/Deno and installs TLC+Java via `mise` on first TLA+ run | Confirmed in `skills/statechart/SKILL.md`. |

No factual error about upstream structure was found. Errors below are in classification and cross-document consistency.

## 2. Findings

### Blockers

**B1. Matrix ships upstream scripts; ADR-0003/0006 forbid them.**
- Evidence: matrix P7 (line ~176) and 4.4 classify `watch-pr/*`, `bootstrap.ts`, `package.json`, `bun.lock` as **C1** "use as is"; 4.4 does the same for `worktree-audit.sh`; 4.3.7 ships `show-me-your-work/scripts/log.sh`; D5 installs 54 `statechart` files. ADR-0003 rule 4 and ADR-0006 `exclude.json` (`**/scripts/**`, `**/package.json`, `bun.lock`, `skills/statechart/**`) ship none ("initial position: no upstream scripts are shipped"). ADR-0003 consequences admit Babysit/Shipping lose their helper.
- Also: ADR-0002 limits tools to Node 20 stdlib; `watch-pr` needs Bun, `statechart` needs Node 22.18+ or Bun and `mise`/Java download. The matrix itself notes Bun is a new dependency (P7 constraint 1).
- Impact: the sync engine, exclude rules and validator will be built to the ADRs, then the P7 acceptance (`watch-pr --status-only` runs) can never pass. Two work items will push against each other.
- Fix: choose one. Recommended: v1 ships **no** upstream executables (follow ADR-0003). Reclassify `watch-pr`, `bootstrap.ts`, `statechart`, `worktree-audit.sh` as **C5-deferred** in the matrix. Replace PR monitoring with port-authored prose that calls `gh pr view/checks --json` through `cron_add`/`monitor_*` (C4, no code). Decide `log.sh` explicitly: it is 1 small bash file, either port it as a reviewed override or have the skill say "append a TSV row by hand". Add a later ADR (shipping reviewed scripts) with an allowlist keyed by blob hash.

**B2. Autopilot, `autonomous-run`, `babysit` drive mode: matrix builds them, ADR-0009 excludes them.**
- Evidence: matrix P5 class C4, "Re-express as: Conductor is the root layer ...", priority 5 in section 8; ADR-0009 rule 1: those playbooks "are either excluded or rewritten to say 'ask the Conductor to schedule this'". ADR-0009 also says unverified `Task`-field mappings "stop the sync", while the matrix maps `Task` -> `spawn_run` using [V] marks that only mean "the tool is in my tool list" (matrix 1.2 admits this).
- Impact: P5 acceptance ("Conductor creates two items ... reach verified") belongs to the Conductor, not to a skill; no one can implement it as a file transform. ADR evidence rule and matrix evidence rule differ, so the capability table (ADR-0007) cannot be populated consistently.
- Fix: in the matrix, P5 becomes "prose-only playbook text that tells the lead to ask the Conductor for items", with the per-PR acceptance template as a documentation snippet. Add one sentence to ADR-0007/0009: a mapping may be encoded when the *tool and parameter* are verified by schema text; behavior claims stay [?]. List the exact `spawn_run` params you consider verified: `agent, tasks, cwd, isolate:"worktree", silent, max_turns, model, reasoning_effort, backend, keep`.

**B3. No mechanism for port-authored text inside generated skills.**
- Evidence: matrix classes several rows **C3+C4** or **C4**: `poteto-mode` (runtime/Conductor rule), `pstack-worker-contract` split from `worker.md`, `setup-pstack`, P6 `reflect` target, snapshot-diff helper, installed licenses under `pstack-poteto-mode/references/licenses/` (ADR-0014). ADR-0006 allows only substitutions (anchored inserts) and overrides, and an override whose `base_blob` changes **stops the sync**. ADR-0001 says `adapter/runtime.md` "appears in generated/" but no ADR says how it is injected. `poteto-mode/SKILL.md` has 400 Cursor-token hits (my grep), so the rule count there will be large and fragile.
- Impact: every upstream edit to `poteto-mode` (upstream churns fast; 0.15.51) halts the sync. Splitting one upstream file into two generated skills is not expressible in `substitutions.json`.
- Fix: add to ADR-0006/0007 three explicit primitives: (a) `append`/`prepend` of an adapter-owned file to a named upstream file (no `base_blob` stop; the stop applies only to full replacement overrides); (b) `split`/`derive` rules that create a new generated skill from named upstream sections; (c) `port-only` files (no upstream source, e.g. `pstack-doctor` notes, licenses). Decide who owns each in the matrix "Class" column.

### Majors

**M1. `disable-model-invocation: true` dropped silently (ADR-0007, matrix P1 / 4.3).**
Upstream sets it on `poteto-mode` and `statechart` (checked `SKILL.md` frontmatter). Dropping it can make Poteto Mode loadable from Crew's skill index, which ADR-0009 rule 5 forbids ("opt-in by naming"). ADR-0007 records this as a risk but gives no control. Fix: since an unverified equivalent exists nowhere, make the default install exclude auto-loading by a different means that is verified: keep descriptions neutral ("Use only when the user names pstack-poteto-mode") and add an eval in ADR-0010 that checks an unrelated prompt does not trigger it. Add this to the Round 2 spike list.

**M2. Crew may modify or archive installed skills (hash and 0444 model).**
K line 40 lists `skills.auto_refine_on_deviation`, `auto_create_from_sessions`, `stale_after_days`, `archive_after_days`, `lazy_load`. ADR-0011 assumes only the user edits installed files and that `0444` surfaces edits. Crew could refine, archive or move `pstack-*` skills, producing "modified/missing" in `doctor` and breaking update/uninstall. Neither document tests this. Fix: add to the spike (ADR README open item 3): with a scratch `KIROCREW_HOME`, observe whether Crew rewrites or archives non-built-in skills; have the installer detect "moved to archive" as its own state; document the recommended `skills.auto_refine_on_deviation=false` as a manual user step (installer must not edit `config.json`).

**M3. Reflect writes into a path the ADRs never define.**
Matrix P6 proposes `~/.kiro/crew/skills/pstack-<name>.user/` as an override copy ("[inference]"). A directory with that name is just another skill directory; two skills with the same frontmatter `name` or near-duplicate descriptions may both be indexed. No ADR covers it, the installer would treat it as a foreign file, and `0444` makes edits fail. Reflect is also in the requested scope. Fix: add an ADR section "user overrides": a single directory outside Crew-managed dirs (e.g. `<state>/user-overrides/`) plus a thin `pstack-user-rules` skill that the manifest owns and that reads it; `reflect` writes only there (or uses `learn_add`). Update matrix P6 and ADR-0011.

**M4. Sync-PR job writes from an artifact produced from untrusted input (ADR-0013).**
Design is mostly good (read-only `sync` job, write-only `open-pr`). Gaps: (a) the `open-pr` job "applies the artifact", but the artifact is attacker-influenced bytes; nothing says it re-runs `generate --check`/path-allowlist/symlink rejection before commit. A compromised `sync` job (it executes only our code, but Node on untrusted paths) could write outside `generated/`, `upstream/lock.json`. (b) Branch name `sync/pstack-<sha12>` is safe, but the PR title/body from the report must be written via file (`--body-file`), not interpolated. Fix: `open-pr` must (1) validate the artifact against an allowlist of paths (`generated/**`, `upstream/lock.json`, `NOTICE.md`), regular files only, no `.github/**`; (2) run `tools/validate.mjs` again with no upstream access; (3) use `gh pr create --body-file`.

**M5. Sole-maintainer review gate may deadlock (ADR-0013 rule 5, README open item 2).**
"Require one human review" on `main`: if the maintainer authors commits and a sync PR is by `github-actions`, the maintainer can approve it. For maintainer-authored PRs (rules, ADRs), GitHub does not allow self-approval, so the same protection blocks the maintainer. Also the project policy commits straight to `main`. Fix: state the real setting (e.g. require PR + passing CI for sync branches only, via a ruleset on `sync/*`, with the maintainer allowed to bypass for direct commits).

**M6. Missing `pin` command and `disable/enable`; command list differs from the plan.**
Requested commands: install/update/status/doctor/uninstall/pin/rollback. ADR-0011/0012 define the first six minus `pin`. `pin` is ambiguous: (a) pin which *release* the installer installs (user-side, prevents update past version X), or (b) the upstream lock (maintainer-side, only by sync PR per ADR-0004), or (c) Crew's `kirocrew agent pin`. Fix: define (a) in ADR-0011 as `install --release <version>` / `pin` writing `pinned` in the manifest, state that (b) has no command by design, and avoid the name clash with (c). Add `status` fields (release, upstream SHA, modified files, Crew version).

**M7. `worktree-audit.sh` and others classed C1 contain Cursor paths.**
`worktree-audit.sh` lines 72-74 read `~/.cursor/projects/.../agent-transcripts`; denylist (`.cursor`, `agent-transcripts`) would fail it. Matrix says "Copy, review" C1 (4.4). Also `show-me-your-work` class C1 yet matrix says 4 `agent-transcripts` hits (my grep: 1). With B1 resolved this mostly goes away; otherwise class **C3** and add a rule.

**M8. Subagent context leakage and depth multiplication (matrix P2, section 5).**
Matrix notes subagents get "full memory injection" and nested fan-out multiplies sessions; section 5 limits depth to 1, but that is prose in a skill. Under a Conductor, a worker (like this one) that fans out 3 verifiers and 3 adversaries can exceed the free-tier budget quickly. The user requirement is "free tier only; stop new Agents on overage". Fix: add a hard numeric cap in the worker contract text (default max 3 concurrent helpers, 0 when the item brief says so) and an eval that checks it; state that arena/interrogate default to `spawn_run` `max_turns` set.

### Minors

- **m1.** ADR-0008 puts `generated-by` as a frontmatter field; ADR-0007 keeps only `name`/`description` and ADR-0010 fails on unknown keys. Pick the HTML-comment form only (the ADR already offers it for Markdown).
- **m2.** Pin choice: matrix D1 recommends `aa9d1df` for `pstack/`; ADR-0004 locks "the commit used to fetch the tree" (`3f7f415` in the research) and only records `aa9d1df` as informational. They give identical content today but the `commit` field value must be one thing. Recommended: lock `3f7f415...` (tree), keep `last_pstack_commit: aa9d1df...` as a separate field, and compare the watch result with that field. Matrix D1 should be rewritten.
- **m3.** `upstream-watch.yml` compares nothing yet and `cancel-in-progress: true` conflicts with ADR-0013 rule 7 (off for sync/release only; fine for watch). No action; note when extending.
- **m4.** ADR-0006 denylist says `/loop` "unless mapped"; matrix 2.3 makes it a hard failure unless the row is a declared exception. Use one rule.
- **m5.** ADR-0007 says "`role_models` keys per docs" (K line 49, docs-only [D]); fine, but the capability table must label it [D].
- **m6.** Matrix 4.3.4 says `how`/`why`/`teach`/`recall`/`ketchup` clash with names in this session's skill catalog. `pstack-` prefix solves naming but the descriptions will compete in the index; ADR-0007 size guard only checks length, not semantic overlap. Add a doctor warning for duplicate descriptions.
- **m7.** Matrix 4.1 admits 12 of 22 playbooks were classified from titles. Fine as stated, but make "full read" an explicit Round 2 work item before C1 is applied (a C1 assignment skips the Cursor-token rules and the denylist will catch it only at lint time).
- **m8.** ADR-0002 requires Node 20 on user machines; K shows Crew itself is a Python wheel. Add the install fallback: `doctor`-style `node --version` check with a clear message, and consider a zero-dependency release archive. (ADR notes this as unverified; keep as an owner question.)
- **m9.** ADR-0011 atomic rename "per directory" across `~/.kiro/crew/skills/` and `~/.kiro/agents/` is two filesystems operations; a crash between them leaves half an install. The backup/restore covers it, but say explicitly that the manifest is written last and `doctor` detects partial state.
- **m10.** ADR-0005: "rate limit" as stop condition. Use the authenticated `GITHUB_TOKEN` in CI; locally `sync.mjs` should accept a token from `GH_TOKEN` only via env. Not stated.

## 3. Classification checks

| Item | Matrix class | My view |
|---|---|---|
| `watch-pr`, `bootstrap.ts`, `bun.lock`, `package.json` | C1 | Contradicts ADR-0003. Make **C5 deferred** (B1). |
| `worktree-audit.sh` | C1 | **C3** if shipped (Cursor path), else deferred (B1/M7). |
| `statechart` | C1 + C5 | **C5 deferred** (ADR-0006 already excludes it); matrix D5 contradicts. Also drags `create/maintain-formal-verification-skill` which depend on it: keep as C3 with a "needs statechart" note or defer both. |
| `autopilot-full/-stack` | C4 | Prose-only C3 with Conductor hand-off (B2). |
| `setup-pstack` | C4 | Reasonable, but ADR-0007 bans mutating Crew config, so it can only write the port's own model data file. State it. |
| `reflect` | C3+C2 | Fine; destination fix per M3. |
| `ketchup-video`, `make-bot-ui`, `automations/benny`, plugin manifests | C5 | Agree. |
| `principle-*`, `bro`, `sharpen`, `reframe`, `unslop`, `technical-writing`, `architect`, `tdd`, ... | C1 | Agree: zero Cursor tokens in my grep (excluding `poteto-mode`, `poteto-help`, `setup-pstack`, `automate-me`, `typescript-best-practices` (3), `create-verification-skill` (3), `arena` (3), `swarm` (2), `recall` (2), `how` (1), `reflect` (1), `no-prose` (1), `no-comments` (1), `maintain-verification-skill` (1), `show-me-your-work` (1), `make-bot-ui` (1)). `typescript-best-practices` has 3 hits but is classed C1; check them (likely model words). |

## 4. Features that may not exist in Kiro Crew (speculation check)

The matrix labels these [?] honestly; the problem is only that the ADRs build on some of them.
- Slash command / custom mode: not found; matrix D4 (name-based entry) is correct. ADR-0009 consistent.
- `skills.extra_paths`, precedence of `~/.kiro/skills` vs `~/.kiro/crew/skills`, `inject_on_trigger`, agent discovery of non-`kirocrew*` JSON in `~/.kiro/agents/`: all [?] in K. ADR-0011 default placement depends on the last one. **Make it the first spike** (see section 6); if Crew does not load `pstack-*.json`, `pstack-poteto-agent` and `pstack-comment-sicko` do not work and the plan for P2/P4 changes (fallback: `spawn_run` with an inline prompt from a skill).
- `isolate: "worktree"` ("detached at HEAD") is from schema text only. The matrix handles the uncommitted-changes gap with a snapshot helper (C4 script), which conflicts with B1 (a new shipped script). Prefer: the skill tells the lead to commit a WIP commit on a throwaway branch first.
- `accept_eval` is cited as an evaluator the Conductor runs; this worker's own prompt confirms it exists, but a *skill* cannot call it. Good that section 5 gives it to the Conductor.
- Hook-based "load Skills" action for injecting the worker contract (matrix section 5 open point): [D], keep opt-in.

## 5. Security review

1. Upstream prose is treated as data, never executed: ADR-0003 is strong. Residual risk (reviewed prose still instructs agents at runtime) is stated. Add: the diff scanner flags *changes in autonomy language* ("never pause", "force push", "merge", "delete") compared with the previous lock, not only URLs/commands/tools, since prompt-injection payloads are phrased as instructions.
2. Installed content is instructions with the user's full Crew permissions. A malicious sync that passes human review is the main threat; the review checklist in the PR body should require reading the *rendered* diff of `generated/`, not only `SYNC_REPORT.md`.
3. `install.mjs` runs in the user's terminal with their rights and writes `~/.kiro/agents/*.json`. Agent JSON can carry `tools`, `allowedTools`, `hooks`, `mcpServers`; ADR-0007/0010 forbid hooks and mcpServers and require permissions subset: good. Add: reject any `allowedTools` value broader than the template, and `resources` globs outside the project.
4. Path handling in the installer: manifest paths must be validated (no `..`, no absolute paths, no symlink targets) when read back from `manifest.json` and from `release.json`, since the archive may be user-downloaded. ADR-0011 covers the sync side only.
5. ADR-0013: `GITHUB_TOKEN` write job described well. Add that `persist-credentials: false` also applies to `ci.yml`, and that Dependabot PRs are subject to the same human review.
6. The Crew sandbox policy in project memory forbids `git push` from sessions; ADR-0011 says the installer is user-run from a terminal, consistent. Matrix P5 notes the same.

## 6. Implementation-round hand-off conflicts (who owns what)

Items likely to be assigned to different work items that will collide unless ownership is written down:

| Collision | Parties | Suggested owner |
|---|---|---|
| `rules/exclude.json` vs matrix class table | rules author vs matrix author | Matrix is the source of truth for class; `exclude.json` is generated from it or checked against it by a test (`tests/matrix-vs-rules`). |
| `adapter/runtime.md` content vs ADR-0009 vs matrix section 5 | adapter author, runtime author | One file: ADR-0009 states policy, `runtime.md` states text; the matrix section 5 should link, not restate. |
| Name map (`names.json`) vs substitution rules referencing names | adapter vs rules | Rules derive from `names.json` only (ADR-0007 says so); forbid hand-written name rules in a test. |
| `validate.mjs` denylist vs `rules/denylist.json` vs matrix 2.3 | three lists | One list: `rules/denylist.json`. Matrix 2.3 should reference it. |
| Installer manifest vs `release.json` hashes | installer vs generator | `release.json` is the generator's output (ADR-0008); the installer only reads it. Define its schema first (see order below). |
| Behavior evals (ADR-0010 layer 3) vs P1-P7 `V-run` rows | eval author vs matrix | `evals/` implements the matrix `V-run` rows; keep a table row id -> eval file. |

## 7. Gaps against the requested scope

| Requested | Where covered | Gap |
|---|---|---|
| Reflect | P6, 4.3.7 | Destination undefined (M3). Crew `auto_refine_on_deviation` overlap noted but no test. |
| PR monitoring | P7 | Depends on scripts excluded by ADR-0003 (B1). Also `cron_add`/`monitor_*` behavior is [?]; no spike listed. |
| Parallel execution | P2, section 5 | No numeric cap or free-tier guard (M8). |
| Independent review | P3, P4 | Authorship check "session id must differ" is prose only; acceptable, but the check cannot be verified until `spawn_run` return fields are known. Add to spike. |
| Poteto Mode vs Conductor | ADR-0009, section 5 | Good. Two small inconsistencies: matrix section 5 says `kirocrew-worker` wins over pstack contract, ADR-0009 says "Crew approvals and sandbox always win"; unify wording. Also say what happens in a plain chat when the Conductor is off (matrix has it; ADR-0009 does not). |
| Free tier / no LLM in sync | ADR-0002/0005/0013 | Good. Add: evals (ADR-0010 layer 3) "may use a model" must state a per-release credit cap, otherwise it can breach the free-tier rule. |
| `pin` command | none | M6. |
| Unsupported capabilities fail closed | ADR-0005/0007 | Good. Define the exit code and message format once. |
| Docs in English plus Japanese | not addressed in ADRs | Mention in layout (`docs/ja/`) or defer explicitly. |

## 8. Proposed implementation order (Round 2 onward)

0. **Doc fixes**: B1-B3 (matrix + ADR-0006/0007/0009 amendments), M6 `pin` semantics, m1/m2/m4. Small; one author; reviewer re-reads.
1. **Crew spike on a scratch `KIROCREW_HOME`** (manual or one worker): agent JSON discovery, skill index/budget, `disable-model-invocation` equivalent, whether Crew edits/archives foreign skills, `spawn_run` return fields, `cron_add`/`monitor_*` semantics. Output: a verified-facts note that updates K and the capability table. Everything below that depends on these facts is blocked until then; items that do not depend can run in parallel.
2. **Schemas first**: `upstream/lock.json`, `release.json`, manifest, `rules/*.json`, `adapter/capabilities.json`, with validators and tests (Node `node:test`). No behavior yet.
3. **Sync engine** against fixture trees (`tests/fixtures/`, include hostile fixtures: symlink, `..`, case collision, oversize, hash mismatch, reworded anchor). Dry-run at the pin must produce zero diff.
4. **Rules + adapter for the C1 set** (24 principles + prose-only skills): lowest risk, proves the pipeline end to end and gives the installer something real.
5. **Installer** (install/status/doctor/uninstall/rollback/pin) tested in a temp `HOME` with a pre-existing foreign file; independent of step 4 once the manifest schema exists, so it can run in parallel with 3-4.
6. **Poteto Mode core**: `poteto-mode` + worker contract + 22 playbooks + `poteto-agent` (needs spike results, B3 primitives).
7. **P2/P3/P4** (swarm, verifier, arena/interrogate, comment-sicko), then **P6 reflect**, then **P7 monitoring (prose version)**, then **P5**.
8. **CI workflows** (ci, extended watch, sync, release) can start after step 3 and run in parallel with 4-7; keep write permissions to the `open-pr` job only.
9. **Evals and release checklist**, then the first `v0.1.0` after an owner-run install on a clean machine.

Parallelizable pairs: (2 after 1) then {3, 5, 8}; {4, 6} after 3. Independent review items: each of steps 3, 5 and 8 should get a reviewer who did not write it (security-sensitive: path handling, workflow permissions).

## 9. Not checked

- No Kiro Crew feature was run; all Crew statements rest on K and the matrix [V]/[D]/[?] tags.
- I did not read all 22 playbooks, `automations/benny`, or `docs/guide`; class checks on the 60 skills are by grep for Cursor tokens (`cursor`, `subagent_type`, `AskQuestion`, `/loop`, `run_in_background`, `pstack-models`, `Task(`, `readonly`, `agent-transcripts`, `.mdc`), not by full reading.
- I did not review `SECURITY.md`, `README.md`, `LICENSE` of this repo, or the research documents line by line.
- GitHub rule behavior (self-approval, `GITHUB_TOKEN` workflow triggering) is from general knowledge, not from this repo's settings.
