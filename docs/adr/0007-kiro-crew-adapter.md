# ADR-0007: Kiro Crew adapter

- Status: Proposed
- Date: 2026-12-28

## Context

Facts (Kiro Crew research, labels from that note):
- Verified locally: skills are `<dir>/SKILL.md` with frontmatter keys `name`, `description`, `triggers`, `always`, `inject_on_trigger`; agent JSON files use `name, description, model, tools, allowedTools, resources, includeMcpJson, hooks, prompt, mcpServers, permissions`; shipped agents use `"model": "auto"`.
- Docs only: skills index budget 24,750 chars; always-on body up to 24,750 bytes; `kirocrew agent validate`; name collisions between agent files prompt the user; Agent Plugins are not loaded by 0.17.0.
- Unknown: precedence between `~/.kiro/skills` and `~/.kiro/crew/skills`; semantics of `skills.extra_paths`; whether `<workspace>/.kiro/agents` is auto-discovered; meaning of `inject_on_trigger`.
- Upstream frontmatter uses Cursor keys: `disable-model-invocation`, `icon`, `color`, `model`, `is_background`.

## Decision

The adapter is the only place that knows Kiro Crew formats. It is data plus small pure functions, with no upstream prose:

- `adapter/names.json`: naming map. Every skill directory becomes `pstack-<upstream-name>` (for `principle-*` skills the result is `pstack-principle-*`); agents become `pstack-<name>`. Cross-references inside text are rewritten by generated rules derived from this map, so references and names cannot diverge. The prefix avoids Crew-owned `kirocrew-*` names and the `imported/` tree.
- Frontmatter normalization: keep `name` and `description`; map `disable-model-invocation: true` to the Kiro Crew mechanism only when one is verified (initial position: drop the key and rely on the default on-demand load mode, which indexes name/description only; recorded as an unverified equivalence). Drop `icon`, `color`. Never emit `always: true` for any pstack skill (budget and context cost). `triggers` are not added by default.
- Agent template (`adapter/agent.template.json`): produces Kiro agent JSON for `poteto-agent` and `comment-sicko` with `model` omitted or `auto` (no model slugs), tool lists and `permissions` scoped to least privilege (read-only for `comment-sicko`), no `hooks`, no `mcpServers`, no `includeMcpJson`.
- Model mapping (`adapter/models.json`): upstream role names map to Kiro roles (`agent.role_models` keys such as `subagent_coding`, `subagent_review` per docs) or "inherit". Cursor slugs are never emitted. Models live only in this file, not in skill bodies.
- Size guard: the generator fails if a skill description would exceed a documented budget or the combined index of pstack skills would crowd out others (limit set after measurement; unverified).
- Capability table: `adapter/capabilities.json` lists each Cursor mechanism (for example `Task`, `AskQuestion`, `/loop`, cloud agents) with one of `native`, `mapped`, `dropped`, `unsupported`, each with evidence status. `unsupported` use stops the sync (0005).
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
