---
name: pstack-user-rules
description: Use only when a pstack skill or the user names pstack-user-rules. Says where the output of the reflect skill goes in Kiro Crew.
---
<!-- generated-by: kiro-crew-pstack 0.1.0-dev from port-only, do not edit -->

# pstack user rules

Where lessons from pstack-reflect and pstack-correct are saved. Never edit a `pstack-*` skill: the installer and the sync overwrite them.

- A preference or a rule that should apply in every session: save it with `learn_add` after the user approves it.
- A repeatable workflow: write a new user skill under `~/.kiro/crew/skills/<name>/SKILL.md` with frontmatter `name` and `description`, after the user approves the path and the text.
- Nothing is written before approval. Never push or open a PR for these files.
