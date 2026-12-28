# ADR-0007: Kiro Crew adapter

- Status: Accepted (R2, 2026-12-28; revised per review B2, B3, M1, m1, m5, m6). **Naming item superseded 2026-12-28 by the owner: skills and agents keep the upstream names, with no `pstack-` prefix.** Installed skills sit under `skills/pstack/<name>/` so Crew lists them as `pstack/<name>`; a name collision stops the installer. See `docs/handoff/unprefixed-names.md`.
- Date: 2026-12-28

## Context

Facts (Kiro Crew research, labels from that note):
- Verified locally: skills are `<dir>/SKILL.md` with frontmatter keys `name`, `description`, `triggers`, `always`, `inject_on_trigger`; agent JSON files use `name, description, model, tools, allowedTools, resources, includeMcpJson, hooks, prompt, mcpServers, permissions`; shipped agents use `"model": "auto"`.
- Docs only: skills index budget 24,750 chars; always-on body up to 24,750 bytes; `kirocrew agent validate`; name collisions between agent files prompt the user; Agent Plugins are not loaded by 0.17.0.
- Unknown: precedence between `~/.kiro/skills` and `~/.kiro/crew/skills`; semantics of `skills.extra_paths`; whether `<workspace>/.kiro/agents` is auto-discovered; meaning of `inject_on_trigger`.
- Upstream frontmatter uses Cursor keys: `disable-model-invocation`, `icon`, `color`, `model`, `is_background`.

## Decision

The adapter is the only place that knows Kiro Crew formats. It is data plus small pure functions, with no upstream prose:

- `adapter/names.json`: naming map. ~~Every skill directory becomes `pstack-<upstream-name>`; agents become `pstack-<name>`.~~ (Superseded: names are the upstream names.) Cross-references inside text are rewritten by generated rules derived from this map, so references and names cannot diverge. The prefix avoids Crew-owned `kirocrew-*` names and the `imported/` tree.
- Frontmatter normalization: keep `name` and `description`; `disable-model-invocation: true` (upstream sets it on `poteto-mode` and `statechart`) is mapped to a Kiro Crew key only when one is verified. None is known, so the key is dropped and the control is instead: (a) the generated `description` of every skill that had the key starts with a neutral opt-in phrase ("Use only when the user names poteto-mode") by an adapter rule, so the index does not invite auto-selection; (b) ADR-0010 has a behavior eval that an unrelated prompt does not trigger it. Whether Crew indexes by description alone is [?] and is on the spike list. Drop `icon`, `color`. The `generated-by` marker is an HTML comment only, never a frontmatter key (0008), so the allowed-keys check stays `name`, `description`. Never emit `always: true` for any pstack skill (budget and context cost). `triggers` are not added by default.
- Agent template (`adapter/agent.template.json`): produces Kiro agent JSON for `poteto-agent` and `comment-sicko` with `model` omitted or `auto` (no model slugs), tool lists and `permissions` scoped to least privilege (read-only for `comment-sicko`), no `hooks`, no `mcpServers`, no `includeMcpJson`.
- Model mapping (`adapter/models.json`): upstream role names map to Kiro roles (`agent.role_models` keys such as `subagent_coding`, `subagent_review`; evidence [D], docs only) or "inherit". The capability table labels this row [D]. Cursor slugs are never emitted. Models live only in this file, not in skill bodies.
- Size guard and overlap: the generator fails if a skill description would exceed a documented budget or the combined index of pstack skills would crowd out others (limit set after measurement; unverified). Length is not overlap: pstack names such as `how`, `why`, `teach`, `recall`, `ketchup` also exist as skills in other catalogues, and descriptions compete in the index. `doctor` (0011) warns when two installed skill descriptions are near-duplicates (normalized token overlap above a threshold set after measurement).
- Evidence rule for mappings (applies to the capability table, to substitution rules and to ADR-0009): a Cursor mechanism may be encoded as a native mapping when **the tool and the parameter are verified by schema text in a Crew session**, tagged [V-schema]. Claims about what the tool does at run time (async behavior, worktree contents, return fields, cron/monitor semantics) stay [?] or [D] and are written as prose caveats, never as guarantees. For `spawn_run` the parameters verified by schema text are exactly: `agent`, `tasks`, `cwd`, `isolate` (value `"worktree"`), `silent`, `max_turns`, `model`, `reasoning_effort`, `backend`, `keep` (plus the sibling tools `spawn_continue`, `spawn_status`, `spawn_steer`, `spawn_stop`). There is no `readonly` parameter. Any other parameter is unverified and stops the sync if a rule needs it.
- Port-authored text: the adapter owns `adapter/append/*`, `adapter/port-only/*` and the `split` definitions (0006 primitives 5 to 7). It still holds no copied upstream prose; `split` and `append` reference upstream by anchor only.
- Capability table: `adapter/capabilities.json` lists each Cursor mechanism (for example `Task`, `AskQuestion`, `/loop`, cloud agents) with one of `native`, `mapped`, `dropped`, `unsupported`, each with evidence status ([V-schema], [D], [?]). `unsupported` use stops the sync (0005). Exit codes and stop-message format are those of 0005.
- Adapter version: `adapter/VERSION` is bumped when output format changes; it is stamped in `generated/release.json`.

The adapter does not mutate Kiro Crew config (`config.json`, `hooks.json`) and does not rely on `skills.extra_paths` until its semantics are tested.

## Consequences

- Positive: a Kiro Crew format change is a one-directory change plus a regenerate.
- Positive: nothing in generated agents pins a model that may not exist on another install.
- Negative: `disable-model-invocation` semantics may be lost; pstack skills could become auto-loadable by Crew's index. Risk to measure during validation (0010).
- Negative: several mappings are unverified until a sandboxed Crew test exists; they are labeled so in the capability table.

## Alternatives

- Ship upstream frontmatter unchanged: leaves unknown keys that Crew may ignore or reject (unverified).
- Emit Kiro Agent Plugins / Powers: not loaded by Crew 0.17.0 per docs.
- Emit `.kirobot` bot files: export format internals unknown, import is dashboard-only; deferred.

## Open items

Unverified premises that remain open after acceptance. Each needs a Kiro Crew test or an owner action; none is assumed true.

- Agent JSON discovery: whether Crew loads non-`kirocrew*` files from `~/.kiro/agents/` (first spike item). If not, `poteto-agent` and `comment-sicko` fall back to `spawn_run` with an inline prompt from a skill.
- Whether any Crew mechanism equals `disable-model-invocation`; whether Crew selects skills by description.
- Semantics of `permissions.rules` as read-only enforcement for `comment-sicko`.
- `spawn_run` return fields (needed to check that a verifier's session id differs from the author's).
- `role_models` keys are docs-only [D].
