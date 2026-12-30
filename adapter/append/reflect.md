
## Where each kind of finding goes in Kiro Crew

Show one of these as the destination, then write only after approval:

- A rule for every session of this user: `learn_add`. It is refused when memory writes are off or the chat is incognito; say so and offer the next option.
- A rule loaded into every chat as plain instructions: a steering file, `~/.kiro/steering/<name>.md`, or `<project>/.kiro/steering/<name>.md` for one project.
- A repeatable workflow, or a tuned skill description: a user skill, `~/.kiro/crew/skills/<skill>/SKILL.md`. A project skill goes in `<project>/.kiro/skills/<skill>/` and loads only after the user trusts that project.
- Not a destination: `pinned_memory` lasts for one chat only.
