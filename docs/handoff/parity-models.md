# Parity: per-role models (W2)

Rows 1, 2, 3, 4, 35 of `docs/reviews/parity-gaps.md`.

## Changes
- New port-only skill `setup-pstack` (`adapter/port-only/setup-pstack.md`, entry `setup-pstack` in `rules/compose.json`, output `generated/skills/setup-pstack/SKILL.md`). It lists models with `kirocrew models --json`, asks the budget with `ask_question`, and writes `~/.kiro/steering/pstack/models.md` (steering files load into every session).
- `rules/substitutions.json`: `poteto-mode` spawn defaults, `arena` runners and judge, `swarm` workers, `interrogate` reviewers, `eval` playbook vendor and candidate lines, and `poteto-help` setup text now read the role line from that file. Without the file every role uses the default model, as before.
- `tests/parity-models.test.mjs`.

## Reproduced
- Model per role (all 9 upstream roles): steering file plus `model` on each `spawn_run`.
- Reasoning budget large/medium/small: `reasoning_effort` xhigh/high/medium on each `spawn_run`.
- `inherit-parent`: `inherit` (omit `model`). `auto` is a real Crew model id.
- Different-vendor panel and judge: panel lists mix Claude, GPT 5.6 and Grok slugs from `kirocrew models`; the judge is the first pool entry whose family differs from the parent's.

## Not reproduced (one-line reasons for the README)
- Gemini in the reviewer panel: Kiro Crew's model list has no Gemini, so panels mix Claude, GPT, Grok and DeepSeek families.
- Cursor slugs such as the `-fast` variants and the effort-in-slug names: they do not exist in Kiro Crew, where effort is the separate `reasoning_effort` parameter.
- A model pin works only on the default backend; on another backend only effort applies.

## Open for the owner of `adapter/append/runtime.md` (not edited here)
- Its line "Not available in Kiro Crew ... per-role model files" and the sentence "the agent definitions pin no model" are now partly stale: per-role models exist through `setup-pstack`. README and `docs/known-limitations.md` still say `setup-pstack` is not ported.

## Not verified
- No live run: whether sessions load `~/.kiro/steering/pstack/models.md` (documented in `steering-and-hooks.md`, not run) and whether helpers follow the file.
- Default slugs in the example file are illustrative; the skill requires each slug to appear in `kirocrew models --json` at write time.
