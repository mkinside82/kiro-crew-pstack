<!-- generated-by: kiro-crew-pstack 0.1.0-dev from cursor/plugins@3f7f415a493a, do not edit -->

### Authoring or modifying a skill

**You own the skill's voice.**

1. Write the skill as `<name>/SKILL.md` with flat frontmatter `name` and `description` (optional `triggers`), in `~/.kiro/crew/skills/<name>/` for a user skill. The **crystallize** skill or Create Skill in the dashboard can do the first draft. Never write under `~/.kiro/crew/skills/pstack/`.
2. Validate the skill: frontmatter has `name` and `description`, referenced files exist, cross-skill links resolve.
3. Test cases if structural. Skip if subjective.
4. Run **Opening a PR**.

When in doubt, delete. Keep only prose that changes a decision. Tell it to do the thing and skip the reason. Explain only when the rule is confusing without one. Match tone to scope. Point at structural sources (types, READMEs, config) per the **encode-lessons-in-structure** principle skill. Delegate to other skills by path. Don't restate. A workflow you keep hitting but isn't captured → propose a new skill.

**Reply:** summary of the skill, key design decisions, validation notes.
