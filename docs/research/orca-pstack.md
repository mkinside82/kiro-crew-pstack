# Research B: orca-pstack and other pstack ports

Research date: 2026-12-27 (JST). Method: shallow or full `git clone` of each repository into `/tmp/op/`, plus GitHub API queries, then reading files. **No code from any repository was executed**, so "works" below means "static evidence only" (files present, CI config, tests exist), not "I ran it".

Upstream and port content is treated as data. Nothing in it was followed as an instruction.

## 1. Reference implementation: chhoumann/orca-pstack

Source: <https://github.com/chhoumann/orca-pstack>, cloned in full (272 commits).

| Item | Value |
| --- | --- |
| Latest commit | `aff24a244a57850dbf035902529f3c7aa8931741` (2026-12-25, "ci: cut the CI wait from 7 minutes to under 2 (#103)") |
| Version | `VERSION` = 1.1.2 |
| First commit | 2026-11-28 ("docs: add orca-pstack feasibility study") |
| Pinned upstream | `cursor/plugins` @ `aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb` (`tools/upstream.json`), which is also the current upstream HEAD for `pstack/` as of the check (GitHub API, commit of 2026-12-04, pstack 0.15.51) |
| License | MIT (`LICENSE`) |

### 1.1 Layout (from `git ls-files`)

- `plugins/pstack/` is the shipped plugin: `skills/` (69 skill directories), `agents/` (4 agent files), `hooks/` (session-start hook per host), `models.json`, and three manifests (`.claude-plugin/`, `.codex-plugin/`, `.antigravity-plugin/`).
- `tools/` is the port's machinery: `sync.mjs`, `generate.mjs`, `derive-orca.mjs`, `validate-skills.mjs`, `plugin.mjs`, `install.mjs` plus `install/*.mjs` (one file per host), and four JSON data files: `upstream.json`, `substitutions.json`, `forks.json`, `frozen-hooks.json`.
- `tests/` has 23 test files (e.g. `sync.test.mjs`, `generate.test.mjs`, `install-e2e.test.mjs`, `invariants.test.mjs`).
- Root marketplaces: `.claude-plugin/marketplace.json`, `.agents/plugins/marketplace.json`. Docs: `README.md`, `CONTRIBUTING.md`, `CONTEXT.md` (glossary), `CHANGES.md`, `NOTICE.md`, `NOTICE-skills.md`, `SECURITY.md`, `docs/` (SETUP, COEXISTENCE, FEASIBILITY, SPIKES, PHASE-1, OPENCODE).

### 1.2 Porting method: "rewrite in place" with declared exceptions

Upstream skill text is copied, then transformed mechanically. Three data files control the transform (`CONTRIBUTING.md`, "The sync boundary"):

1. **`tools/substitutions.json`**: ordered rewrite rules. Each rule has `files` (regex on upstream-relative path), a literal `pattern` or a `regex`, a `replacement`, and a mandatory `rationale`. They convert Cursor mechanics (the `Task` tool, `subagent_type`, model slugs, `pstack-models.mdc`, cloud agents, `/loop`) into Orca forms (workers started via `scripts/fanout`, model sheet entries, Orca CLI). Added Orca behaviour is preferably an "anchored insert": the pattern is an upstream sentence and the replacement keeps it and appends port text. This lets later upstream edits elsewhere in the file merge mechanically.
2. **`tools/forks.json`**: each file the port keeps in its own form, with `kind` (e.g. `port-feature`, `policy`), a one-sentence `why`, `since` release, and `upstream` status (e.g. `not-proposed`). "A fork is the last resort" because every upstream change to a forked file needs a human merge. Declared forks include `setup-pstack/SKILL.md`, the watch-pr settle hook points, `poteto-mode/scripts/bootstrap.ts`, `worktree-audit.sh`.
3. **`tools/upstream.json`**: pins one SHA per component and lists `exclude` paths. Three components: `pstack`, `cursor-team-kit` (7 skills carried), `thermos`.

A denylist of Cursor terms in `substitutions.json` makes the run fail if any Cursor-specific token survives into a derived file. `tools/derive-orca.mjs` also normalizes frontmatter (sets `name` to the directory name, drops Cursor-only keys, drops `disable-model-invocation` from `poteto-mode` only) and stamps generated regions (the `## Models` sections) from `models.json`.

Port-authored files (not in upstream) are enumerated in `NOTICE.md` ("Port-authored files"): manifests, hooks, `models.json`, `orca-sheet.mjs`, `detect-models.mjs`, `fanout`, installer.

### 1.3 Upstream sync mechanism

- **Command**: `bun tools/sync.mjs <component> <new-sha> [--dry-run] [--bootstrap] [--clone <dir>]` (header comment of `tools/sync.mjs`).
- **Three-way comparison** per file: old upstream (derived), new upstream (derived), and the port's copy. Outcomes: new file written; unchanged; clean update; forked (left alone, counted); merged via `git merge-file`; conflicted (git markers written, hunk count reported); upstream-deleted (removed if the port never edited it).
- **Fail-closed rules**: the run fails and writes nothing on a denylist hit, an undeclared fork/merge/conflict, a substitution rule matching nothing (upstream reworded its anchor, so the Orca text would silently vanish), a binary three-way difference, a symlink, or a case/Unicode path collision. The pin in `upstream.json` advances only on success. File modes (executable bit) are compared as git records them.
- **`--dry-run` at the pinned SHA** prints an "ownership map" (forks with changed lines, port-only files). **`--bootstrap`** regenerates a component from upstream while keeping declared forks.
- **Upstream lock**: `tools/upstream.json` (pin per component). There is no separate lock file; the pin is the lock.
- **GitHub Actions** (`.github/workflows/ci.yml`, `security.yml`): CI does **not** auto-open sync PRs. A job "Check every fork from upstream is declared" clones `cursor/plugins` and runs `sync.mjs <component> <pinned-sha> --dry-run` for each component, so a hand edit to a derived file or an undeclared fork fails the PR. Another step annotates PRs that touch upstream skill files and are not declared forks. Other CI jobs: generated files current (`bun tools/generate.mjs --check`, then `bun test tests/`), Windows session hooks, installer on Node 18.11, installer end-to-end with the real Codex CLI (release pinned by SHA-256). `security.yml` runs OSV scanner (image pinned by digest) on PR, push and weekly cron. Dependabot updates action SHAs weekly with a 7-day cooldown. All actions are pinned by commit SHA and checkouts use `persist-credentials: false`. Moving the pin is a human-run command, followed by writing a `CHANGES.md` entry.

### 1.4 Installer

- `npx -y github:chhoumann/orca-pstack install` (also `status`, `doctor`, `disable`, `enable`), from the home directory. `package.json` `bin` -> `tools/install.mjs`; `files` limits what is published to the plugin, installer and frozen-hooks pin; Node >= 18.11.
- One module per host in `tools/install/` (`claude.mjs`, `codex.mjs`, `antigravity.mjs`, `opencode.mjs`, `orca.mjs`, `copy.mjs`, `sheet.mjs`, `control.mjs`, `common.mjs`). It installs for each agent CLI found on `PATH` and skips missing ones with a warning.
- The installer cannot edit the host app's settings, so it prints the exact lines (env var / args) to paste (README, "Set up Orca"). It loads only inside Orca-started agents; plain terminal sessions stay untouched (host gate via env vars in `hooks/session-start.sh`: `ORCA_AGENT_SESSION_ID` or `ORCA_PANE_KEY`; a T3 Code marker silences it to avoid double-loading).
- Model choice is a user-editable sheet at `~/.config/orca-pstack/models.md`, validated by `orca-sheet.mjs`; defaults live in `plugins/pstack/models.json` (never in skill bodies).
- A session-start hook (`hooks/session-start.sh`, `.ps1`, `opencode.mjs`) injects routing text (`session-start-context.md`) so poteto-mode is invoked. Hook files are pinned by hash in `tools/frozen-hooks.json` because Codex trusts a plugin hook by a hash of every file in the installed plugin.

### 1.5 Verification and tests

- `bun tools/generate.mjs --check` (CI contract): VERSION stamped into all manifests and `package.json`; `CHANGES.md` must have a heading for the current VERSION; models sections regenerated from `models.json`; agent list in the manifest matches `agents/*.md`; license files copied into the installed plugin; frontmatter, relative Markdown links, plugin layout and hooks-vs-pin checks; any conflict-marker line under `plugins/pstack` fails.
- 23 test files under `tests/`, run with `bun test`. They include property tests (`fast-check`), schema validation (`typebox`), fake-host fixtures (`tests/fixtures/fake-orca.mjs`), invariants, README-fact checks (`readme-facts.test.mjs`), image metadata, and real-CLI end-to-end tests gated by `ORCA_PSTACK_E2E=1`.
- `.pre-commit-config.yaml` runs the same generator check on commit. `CONTEXT.md` defines terms so docs and code use one vocabulary.

### 1.6 License and attribution

- `LICENSE` (MIT, port author), plus **verbatim** upstream licenses `LICENSE-cursor-team-kit` and `LICENSE-thermos`.
- `NOTICE.md` has a per-component table (upstream URL pinned to SHA, copyright holder, license, license file) covering: pstack (Lauren Tan), cursor-team-kit and thermos (Cursor), t3-pstack and pstack-claude (their authors, for tooling and policy rules, with PR numbers cited), and jutsu (one rule). It lists port-authored files and states that all upstream notices are preserved.
- `NOTICE-skills.md` is a shorter notice that ships **inside** the installed plugin; `generate.mjs` copies `LICENSE*` and the notice into `poteto-mode/references/licenses/` so attribution travels with every install.
- Two different upstream copyright holders in one repo are handled by splitting files by origin in the table, not by one blanket line.

### 1.7 Things I did not verify

- I did not run `npx ... install`, the tests, or `sync.mjs` (read-only rule). The CI config and tests are strong evidence of intent, not proof of passing; I did not read CI run results.
- I did not diff the derived files against upstream to confirm the substitutions are exhaustive.

## 2. Other ports and related repositories

Discovered via the GitHub search API (`q=pstack`, `q=pstack kiro`) on 2026-12-27. Star/push data is from the API. "Accessible" means `git clone` succeeded (for the ones I cloned) or `git ls-remote` returned HEAD. The search results list ~25 pstack-related repos; I only inspected those most relevant to our target (Kiro) or to sync design.

| Repo | Accessible | HEAD / last push | Notes (read from files) |
| --- | --- | --- | --- |
| `cursor/plugins` (upstream) | yes | HEAD `3f7f415a`; `pstack/` last changed `aa9d1dfe` 2026-12-04 | GitHub API returns no license metadata; the port's NOTICE claims MIT (c) Lauren Tan. Verify `pstack/LICENSE` directly before we copy anything. |
| `chhoumann/t3-pstack` | yes (ls-remote) | `d7d759ed`, 2026-12-25 | Origin of orca-pstack's tooling (sync/generate). Not cloned. |
| `michael-denyer/pstack-claude` | yes (ls-remote) | `7a08148e`, 2026-12-26, ~5.9k stars | Claude-side port; source of several policy rules credited in orca-pstack NOTICE. Not cloned. |
| `sergchil/jutsu` | yes (ls-remote) | `34f477a8` | Credited for one rule. Not examined further. |
| `posaune0423/pstack-orca` | yes, cloned | `a7fb9146`, 2026-12-24 | A second, independent Orca port. TypeScript/Deno. `vendor/upstream.lock.json` records repository, commit `aa9d1dfe`, version 0.15.51, license, author, an `omitted` list with reasons, and per-file entries (blob SHAs per `scripts/package.ts` `blobSha`). `scripts/sync_upstream.ts` plus workflows `validate.yml`, `check-shares.yml`, `release.yml`. Different design from chhoumann's: vendored copy + lock, not substitution rules. |
| `jtdelia/pstack-for-kiro` | yes, cloned | `01b59465`, 2026-12-05 | Tiny: `install.sh` + one test. Clones `cursor/plugins` main into `~/.local/share/pstack-for-kiro/source` and installs skills as `/pstack-<name>` and agents as `pstack-poteto-agent` / `pstack-comment-sicko` into `~/.kiro`; adds a Kiro adapter. Supports `--workspace DIR` and `--uninstall`. Follows upstream `main` with no pin (REPO_REF="main"). |
| `vinayshah1998/pstack-agent-plugin` | yes, cloned | `2dca877e`, 2026-12-08 | "Agent Plugins 1.0" layout (`plugin.json`, `skills/`) with a Kiro runtime adapter under `dev.kiro/` (agents as JSON, `steering/pstack-runtime.md`, and `crew/pstack-upstream-sync.prompt.md`, which targets Kiro **Crew** scheduled sync). Sync is an agent-run SOP (`agent-sops/`) rather than a deterministic script; `scripts/validate-plugin.mjs` validates the manifest. One workflow: `fast-forward-main.yml`. Closest in spirit to our project, but the prompt text relies on infrastructure placeholders (`{{maintenance_repo}}`, lease/run_id) I could not confirm exist. |
| `vankhangfet/k-stack` ("pstack-kit") | yes, cloned | `e2753c5e`, 2026-12-14 | Installer (`npx pstack-kit`) for 7 harnesses incl. Kiro CLI; `lib/harnesses.mjs` maps each harness's skill/agent paths and agent file format (Kiro: Markdown + frontmatter with `tools`, `resources`); `adapters/kiro.md` is a Cursor-name -> Kiro-name mapping table (e.g. `Task` -> `subagent` tool; no `AskQuestion`, ask in plain text). `NOTICE.md` pins upstream version 0.15.51 and commit `0a7e681` (older than current `aa9d1df`) and says upstream skills are kept **unchanged**; transforms are applied only to the installed copy. Has `test/install.test.mjs`. No `.github` directory. |
| `auaii/Pstack-kiro-harness` | yes, cloned | `aa88110d`, 2026-10-06 | Full copy of skills into `.kiro/skills`, agents in `.kiro/agents` (Markdown and JSON), `install.sh`, `scripts/test-install.sh`, `docs/PORTING-SUMMARY.md`. LICENSE is MIT (c) Lauren Tan. README says license is "same as upstream", and mentions 51 skills / 23 playbooks, so it is based on an older pstack than the 69 skills in orca-pstack. No sync tooling seen. |
| `mkinside82/kiro-crew-pstack` | listed in search | 2026-12-27 | Appears to be this project's own repository (or a mirror). Not examined. |

Other pstack ports seen in search results but **not examined**: `backnotprop/pstack` (~9.5k stars), `ericlitman/open-pstack`, `Aqua-123/pstack-for-codex`, `ScriptedAlchemy/pstack-codex`, `klarkxy/gemini-pstack`, `l246804/dsh-pstack`, `iap/pstack`, `Cloeille/pstack`, `dsebban/skills`, `creedants/pstack-t3`, and others. Treat their existence as search-result-only evidence.

Caveat: search-index descriptions and star counts were not verified beyond the API response, and I did not run any installer. "Accessible" does not mean "works".

## 3. Proposals for this project (proposals, not facts)

Context assumed: we want a Kiro Crew port of pstack that can track upstream. Our repo already has a `.github/workflows/upstream-watch.yml` that records the latest upstream pstack commit on a daily cron (monitoring only, no download). I only looked at that file; I did not review our `docs/design.md`.

### Adopt

1. **Pin the upstream SHA in data (`tools/upstream.json`-style), with an exclude list.** Evidence: orca-pstack and posaune's `vendor/upstream.lock.json` both do this; k-stack's stale pin (`0a7e681`) and pstack-for-kiro's unpinned `main` show the failure modes of the alternatives. Pinning makes our daily watch job comparable against a known base.
2. **Substitution rules with mandatory `rationale`, applied to a derived copy, plus a "rule must still match" check.** This is orca-pstack's best idea: it turns "upstream reworded a sentence and our Kiro text silently vanished" into a hard failure. Fits Kiro well because the Cursor to Kiro mapping is mostly vocabulary (`Task` -> `subagent`, no `AskQuestion`, model lines, paths), which is what `adapters/kiro.md` in k-stack already tabulates.
3. **Three-way sync (old-upstream-derived, new-upstream-derived, ours) using `git merge-file`, with fail-closed behaviour and a `--dry-run` ownership map.** Gives mechanical updates for untouched files and a human only where we forked.
4. **A `forks.json`-style registry** (path, kind, why, since). Cheap, and it makes review of any hand edit explicit.
5. **CI contract `generate --check` plus dry-run sync at the pinned SHA**, so hand edits to derived files fail the PR. Pin CI actions by commit SHA, `persist-credentials: false`, Dependabot with cooldown (orca-pstack `ci.yml`, `dependabot.yml`).
6. **Ship the licenses inside the installed plugin** and keep a per-component NOTICE table with SHA-pinned URLs (orca-pstack `NOTICE.md`, `NOTICE-skills.md`). Copy upstream `LICENSE` verbatim.
7. **Install namespacing** (`pstack-<name>`, from pstack-for-kiro) so we never overwrite a user's existing Kiro skill, and an `--uninstall`/`doctor`/`status` trio (orca-pstack). A host gate so the plugin is active only in Kiro Crew sessions, if we add a session-start hook.
8. **Models in one data file, not in skill bodies** (orca-pstack `models.json`). Relevant because the session notes show model selection in Kiro Crew is a recurring question.

### Avoid or defer

1. **Do not replicate orca-pstack's multi-host installer** (Claude, Codex, Antigravity, OpenCode, Windows hooks, hash-pinned hook files). Most of its size and CI cost (Windows job, Codex end-to-end, frozen hooks) exists because of host trust quirks that do not apply to a single-host Kiro Crew port. One host means one installer module.
2. **Do not rely on an LLM-run SOP as the only sync mechanism** (as in `pstack-agent-plugin`'s `crew/pstack-upstream-sync.prompt.md`). A deterministic script that fails closed is auditable and testable; an agent prompt can supplement it (summarise a sync PR) but should not be the merge engine. This is a judgment from reading the prompt, not from running it.
3. **Do not follow upstream `main` unpinned** (pstack-for-kiro). Upstream can change under users, and a prompt-injection or bad commit would flow straight into agent instructions. This matters since skills are instructions that agents follow.
4. **Do not copy blindly from the older Kiro ports** (`auaii`, `k-stack`): they are pinned to older pstack snapshots (51 skills / version 0.15.51 at `0a7e681`), so they are references for Kiro file formats and mapping tables only.
5. **Avoid making a fork the default.** orca-pstack keeps forks to a handful (setup-pstack, watch-pr hook points, bootstrap, worktree audit). We should aim for the same; each fork is permanent human merge cost.
6. **Defer** property tests, image-metadata checks, README-fact tests until the core (sync, generate --check, install) is stable. They are valuable but are a later investment.

### Suggested minimum viable shape (proposal)

`tools/upstream.json`, `tools/substitutions.json`, `tools/forks.json`, `tools/sync.mjs` (3-way + dry-run), `tools/generate.mjs --check`, one installer for Kiro (`~/.kiro/skills` and `~/.kiro/agents`, namespaced), `LICENSE` + `NOTICE.md` with a component table, and CI running `generate --check`, tests, and `sync --dry-run` at the pin. Extend the existing `upstream-watch.yml` from "report latest SHA" to "report whether the pin is behind and which upstream paths changed" (read-only, no execution of upstream code).

## 4. Open questions for the project owner

- Is the upstream `cursor/plugins/pstack/LICENSE` MIT? The GitHub API shows no license for the repository, and orca-pstack excludes upstream's `LICENSE` from the sync (`exclude` list) and ships its own. Verify before redistribution.
- Which Kiro surface is the target: Kiro CLI, Kiro IDE, Kiro Crew, or all? The existing Kiro ports differ (`~/.kiro/skills` and `.kiro/agents` Markdown vs JSON agent definitions), and I did not verify Kiro's current agent file format myself.
- What does the Discovery A/C research say about `.kiro` conventions? I did not read the other research files.

## 5. Sources

- orca-pstack @ `aff24a244a57850dbf035902529f3c7aa8931741`: `README.md`, `NOTICE.md`, `NOTICE-skills.md`, `CONTRIBUTING.md`, `package.json`, `VERSION`, `tools/sync.mjs`, `tools/generate.mjs`, `tools/upstream.json`, `tools/substitutions.json`, `tools/forks.json`, `.github/workflows/ci.yml`, `.github/workflows/security.yml`, `.github/dependabot.yml`, `plugins/pstack/hooks/session-start.sh`, `plugins/pstack/.claude-plugin/plugin.json`, `docs/COEXISTENCE.md`.
- `posaune0423/pstack-orca` @ `a7fb914643703b50f5ef1aff68b7a24e23f3bdbe`: `vendor/upstream.lock.json`, `scripts/sync_upstream.ts`.
- `jtdelia/pstack-for-kiro` @ `01b59465dd7ef9c895ec69c92f52166e3408eaee`: `README.md`, `install.sh`.
- `vinayshah1998/pstack-agent-plugin` @ `2dca877e98938b77cb310086572878318f5e44b8`: `README.md`, `dev.kiro/crew/pstack-upstream-sync.prompt.md`, `scripts/validate-plugin.mjs`.
- `vankhangfet/k-stack` @ `e2753c5ebdbe55a19b560ae5a8bf24e8641c69ab`: `NOTICE.md`, `lib/harnesses.mjs`, `adapters/kiro.md`.
- `auaii/Pstack-kiro-harness` @ `aa88110ded4a0a024b57f71e3eae32b2810c7242`: `README.md`, `LICENSE`.
- GitHub API: `search/repositories?q=pstack`, `commits?path=pstack` on `cursor/plugins`.
- This repo: `.github/workflows/upstream-watch.yml` @ `a97efea`.
