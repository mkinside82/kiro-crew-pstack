# R1 review resolution

Resolves `docs/reviews/r1-design-review.md` (reviewed repo state `1448df9`). Round R2, 2026-12-28. Editor of the matrix and ADRs: one worker; no other file was touched except this document.

"Matrix" is `docs/compatibility-matrix.md`. ADR numbers are files under `docs/adr/`. Evidence labels [V], [V-schema], [D], [?] are unchanged in meaning; nothing marked [?] was promoted, and no feature was added without a verified tool or parameter.

Disposition: **Fixed** = changed as the reviewer proposed or as the Conductor ruled. **Adapted** = fixed differently, reason given. **Rejected** = not adopted, reason given. **Deferred** = recorded as an open item or a later ADR.

## Blockers

| ID | Disposition | How it was resolved | Where |
|---|---|---|---|
| B1 | Fixed (Conductor ruling) | v1 ships no upstream executable. `watch-pr/*`, `bootstrap.ts`, `package.json`, `bun.lock`, `worktree-audit.sh`, `show-me-your-work/scripts/log.sh`, `statechart` (497 files) are C5-deferred. PR monitoring is port-authored prose calling `gh pr view/checks --json` with `cron_add`/`monitor_*` (C4, no code). `log.sh` is not ported: the skill says to append a TSV row by hand. A new Deferred ADR covers shipping reviewed scripts by blob-hash allowlist. D5 rewritten. | Matrix P7, 4.1 (`worktree-cleanup`, `autonomous-run`), 4.3.6 (`statechart`, formal skills), 4.3.7 (`show-me-your-work`), 4.4, 6 (D5), 8; ADR-0003 (decision 4, consequences), ADR-0006 (`exclude.json`), new ADR-0015 |
| B2 | Fixed (Conductor ruling) | Autopilot, `autonomous-run`, `babysit` drive mode are prose only: a procedure asking the Conductor for work items, with an acceptance template as a documentation snippet. A mapping is encoded only when tool and parameter are verified by schema text ([V-schema], new tag); behavior stays [?]. The `spawn_run` verified parameter list is stated exactly. ADR-0009 and the matrix now use the same evidence rule. | Matrix 1.2, P2, P5 (rewritten), 4.1, 5; ADR-0007 (evidence rule), ADR-0009 (rules 1 and 6) |
| B3 | Fixed | Three primitives added: `append`/`prepend` (no `base_blob` stop), `split`/`derive`, `port-only` (rules `compose.json`; adapter dirs `adapter/append/`, `adapter/port-only/`). The `base_blob` stop is limited to full-replacement overrides. The runtime text is injected by `append` (ADR-0001 no longer says it "appears" without a mechanism). Each component's owner kind is in the Class column as `[rules]`, `[append]`, `[split]`, `[port-only]`, `[override]` (new matrix 1.1a); `release.json` records the owner per file; a file with two owner kinds fails validation. | ADR-0006 (rules 5 to 7, ownership), ADR-0007, ADR-0005 (three-way step), ADR-0001 (layout, ownership), ADR-0008, ADR-0014; matrix 1.1a, P1, P5, P6, P7, 4.3.2, 4.3.6, 4.4, 8 |

## Majors

| ID | Disposition | How it was resolved | Where |
|---|---|---|---|
| M1 | Adapted | Reviewer's fix adopted: neutral opt-in description phrase by an adapter rule, and an eval that an unrelated prompt does not trigger `pstack-poteto-mode`; both are on the spike or eval list. Whether Crew selects by description stays [?]. | ADR-0007, ADR-0010 (spike, evals); matrix P1, 4.3 header |
| M2 | Fixed | Spike item added (does Crew rewrite or archive non-built-in skills). Installer has a distinct "archived/moved" state. Docs tell the user, as a manual step, about `skills.auto_refine_on_deviation=false`; the installer never edits `config.json`. | ADR-0011, ADR-0010 |
| M3 | Fixed | The `pstack-<name>.user/` idea is rejected with reasons. New single directory `<state>/user-overrides/` plus a manifest-owned `pstack-user-rules` skill (`port-only`) that reads it. `reflect` writes only there or uses `learn_add`. | ADR-0011 (user overrides); matrix P6, 4.4 |
| M4 | Fixed | `open-pr` validates the artifact against a path allowlist (regular files, no `.github/**`, no `tools/**`), re-runs `generate --check` and `validate` offline, and uses `gh pr create --body-file`. | ADR-0013 |
| M5 | Adapted | Protection is a ruleset on `sync/*` branches only, with a maintainer bypass for direct commits to `main`. Nothing is required on `main` as a whole. GitHub self-approval behavior is general knowledge, listed as an owner-verified open item. | ADR-0013 |
| M6 | Fixed | `pin` defined as user-side release pinning (`pin <version>`, `--unpin`, `install --release`). The upstream lock has no command by design (sync PR only, ADR-0004). Name clash with Crew's `kirocrew agent pin` documented. `status` fields listed. `disable`/`enable` (mentioned in the finding title only) are **Rejected**: not in the requested command list, and `uninstall` covers the need. | ADR-0011, ADR-0012, ADR-0004 |
| M7 | Fixed | With B1 resolved the C1 classification of `worktree-audit.sh` is gone; it is C5-deferred and the note says it would be C3 if shipped. `show-me-your-work` is now C3, grep count corrected to 1. `typescript-best-practices` is C1 provisional pending a read of its 3 hits. | Matrix 4.3.5, 4.3.7, 4.4 |
| M8 | Fixed | Worker contract states: at most 3 concurrent helpers (default; 0 if the brief says so), depth 1, `max_turns` on every `arena`/`interrogate`/`swarm` spawn, stop on any user-named free-tier limit. Eval added. Eval runs carry a credit cap (also section 7 gap). | ADR-0009 (rule 8), ADR-0010; matrix P2, 5 |

## Minors

| ID | Disposition | How it was resolved | Where |
|---|---|---|---|
| m1 | Fixed | `generated-by` is an HTML comment only, never a frontmatter key; JSON carries it in `release.json` only. | ADR-0008, ADR-0007 |
| m2 | Fixed (Conductor ruling) | Lock `commit` = `3f7f415a493a0d5d42c8a178469f0146e8e7f6a1`; new field `last_pstack_commit` = `aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb`; watch compares to the second. Matrix D1 rewritten. | ADR-0004; matrix 6 (D1) |
| m3 | Fixed (note only) | Recorded in rule 7: cancel-in-progress stays on for the watch workflow; revisit when extended. | ADR-0013 |
| m4 | Fixed | One rule: denylist (`rules/denylist.json`) has no "unless mapped" exception; `/loop` is a hard failure unless a declared override names it. | ADR-0006; matrix 2.3 |
| m5 | Fixed | Capability table labels `role_models` [D]. | ADR-0007 |
| m6 | Fixed | `doctor` warns on near-duplicate descriptions; threshold set after measurement. | ADR-0007, ADR-0011; matrix 4.3.4 |
| m7 | Fixed | "Full read of all 22 playbooks before any is marked C1" is a named Round 2 work item. | Matrix 4.1, 9; ADR-0010 |
| m8 | Fixed | Node version check with a clear message at the start of every command; zero-dependency archive; non-Node fallback left as an owner question. | ADR-0002, ADR-0011 |
| m9 | Fixed | Manifest is written last; `doctor` detects `partial-install`; rollback restores from the run's backup. | ADR-0011, ADR-0012 |
| m10 | Fixed | Token read only from `GH_TOKEN` in the environment; rate limit is exit 4. | ADR-0002, ADR-0005 |

## Other review sections

| Review item | Disposition | Where |
|---|---|---|
| Section 3: `statechart` and the two formal-verification skills | Fixed: `statechart` C5-deferred; formal skills C3 with an appended "needs statechart" note (the reviewer's first option). `setup-pstack` stated as writing only the port's model data file. | Matrix 4.3.2, 4.3.6 |
| Section 4: first spike, `isolate: "worktree"` vs snapshot helper | Fixed: spike order fixed (agent discovery first); snapshot helper dropped, replaced by a lead-made WIP commit on a throwaway branch (prose). | ADR-0010, ADR-0009 rule 9; matrix P2, P4 |
| Section 5.1 autonomy-language scanner | Fixed | ADR-0003, ADR-0010 |
| Section 5.2 rendered-diff review | Fixed (sync PR checklist) | ADR-0003 |
| Section 5.3 `allowedTools` / `resources` bounds | Fixed | ADR-0010, ADR-0011 |
| Section 5.4 manifest path validation | Fixed | ADR-0011 |
| Section 5.5 `persist-credentials: false` on `ci.yml`; Dependabot review | Fixed | ADR-0013 (rule 7a) |
| Section 6 ownership collisions (exclude vs matrix, runtime text, name map, denylist, `release.json`, evals) | Fixed: one source of truth each, with tests `matrix-vs-rules`, no hand-written name rules, one denylist, `release.json` generator-only, `evals/README.md` maps `V-run` rows to eval files. | ADR-0001, ADR-0009, ADR-0010; matrix 2.3, 5 |
| Section 7 wording conflict (`kirocrew-worker` wins vs Crew approvals win); plain-chat behavior | Fixed: one precedence text; plain chat added to ADR-0009 (rule 10). | ADR-0009; matrix 5 |
| Section 7 exit code and message format | Fixed: one format (`STOP <code-name>: ...`, exit codes 0, 1, 2, 3, 4). | ADR-0005, ADR-0007 |
| Section 7 Japanese docs | Fixed: `docs/ja/` created in round R4; English is the source of truth. | ADR-0001 layout; matrix 2.1 |
| Section 8 implementation order | Adopted verbatim in shape, with step 0 marked done. | `docs/adr/README.md` ("Implementation order") |
| Status of all ADRs | 0001 to 0014 Accepted; 0015 Deferred. Unverified premises remain in each ADR's "Open items" section; nothing was upgraded to verified. | all ADRs, `docs/adr/README.md` |

## Not done

- No file outside `docs/` and none of the code or workflows was changed; `.github/workflows/upstream-watch.yml` is untouched (m3 is a note only).
- Nothing about Kiro Crew was exercised; every [?] stays [?]. The spike list is the path to closing them.
- Section 3's claim that `typescript-best-practices` has 3 hits was not re-verified here; it is carried as a provisional C1 with a read task.
- The `compatibility-matrix.md` section 7 completeness table was not recounted; no file was added or removed from the 643-file mapping, only classes changed.
