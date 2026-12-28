# Handoff: upstream names, no `pstack-` prefix

Owner instruction (2026-12-28): the port must feel the same to people who already use pstack, so skills and agents keep the upstream names (`poteto-mode`, `poteto-agent`, `comment-sicko`, `why`, `principle-...`). The prefix decision in ADR-0007 is superseded (a note was added to ADR-0007; ADR-0011 and others have the name lines revised). No new ADR.

## What changed

- Rules: removed the prefix rules (`c1-link-prefix`, `c1-principle-bold-ref`, `c1-skill-bold-ref`, `c1-skill-code-ref`, `c1-why-desc-how`, `g-skill-link`, `g-bold-skill`, `g-principle`, `g-principle-tpl`). Cross references in skill text are now the upstream text as is. `/<skill>` becomes `$<skill>` (Crew's explicit load notation, `g-slash-skill`, `c1-slash-use-for`). Port text in rules/adapter uses `poteto-agent`, `comment-sicko`, `worker-contract`, `user-rules`.
- Generator (`tools/sync/generate.mjs`): `name:` equals the directory, agent `name` equals the file name. The reference check now covers `](../<name>/SKILL.md)` links and `$<name>` tokens that name an upstream skill (it used to scan `pstack-<name>` tokens).
- Regenerated `generated/` (92 files, `sync:check` shows no drift). Port-only skills are `worker-contract` and `user-rules`.
- Installer: see below. README.md, README.ja.md, docs/installation.md (+ja), architecture, upstream-sync, ADR name lines updated. Historical files (`docs/reviews`, `docs/research`, `docs/handoff/r*`) were left as written.

## Layout and why (checked, not guessed)

Skills install to `<crew-home>/skills/pstack/<name>/SKILL.md`; agents to `~/.kiro/agents/<name>.json`.

- Source: `kiro_crew/skills.py` `SkillsLoader` docstring: "Supports nested directories. Each skill is identified by its relative path from the skills root (e.g. `utils/tiny-url`)".
- Source: `kiro_crew/skill_runtime/search.py::resolve_dollar_skills`: a qualified token matches the full key; an unqualified token matches the leaf (last path segment, case-insensitive) when exactly one skill has that leaf; an ambiguous leaf stays unresolved (this is the live-verification-3 finding).
- Run (bundled Crew 0.17.0, scratch HOME): `kirocrew skills list --live --json` listed keys `pstack/how` and `pstack/why`. After a real migration (below), `$poteto-mode`, `$why`, `$principle-prove-it-works` and `$pstack/how` each resolved to exactly one `pstack/<name>` skill.
- So the nested layout is used: the files are grouped in one folder, `$<name>` works, and on a clash `$pstack/<name>` still works.
- Licenses install to `skills/pstack/licenses/` (no `SKILL.md`, so Crew does not list it).

## Ownership: manifest, not names

The installer no longer relies on the `pstack-` prefix to recognise its files.

- `rootRelProblem` (`tools/installer/context.mjs`): a release may write only `pstack/<name>/...` for skills and `<name>.json` for agents (names `[a-z0-9-]`). The old `pstack-*` layout is accepted only when reading an existing manifest or backup (`legacy`), so migration and rollback work but a release can never write it.
- `uninstall` and `update` act only on manifest entries whose hash matches. `doctor` reports "extra" files under `skills/pstack/` and leftovers (`*.pstack-new`, `*.pstack-tmp-*`) next to managed agents. Other agent files are never listed or touched.

## Collision detection

Before `install` and `update`, and also with `--dry-run`, the installer runs `kirocrew skills list --live --json` and `kirocrew agent list` (with `HOME`/`KIROCREW_HOME` set to the target and the project as cwd). For every skill key whose last segment equals a name this release installs, and every agent with an installed name, it reports a conflict unless the skill key or agent is in our manifest. It then stops with exit 2 (`foreign-file`), prints the full list, and writes nothing. Existing files at a target path are still refused (as before). If Crew cannot list (command missing or output not understood) the run stops (`crew-list-unavailable`, fail closed). `doctor` also fails with "ambiguous name" if another skill shares a leaf with one of ours.

## Migration from 0.1.x (prefixed install)

`node tools/install.mjs update` reads the old manifest (legacy paths allowed), removes every `pstack-*` file whose hash still matches, installs the new names, and rewrites the manifest, all in one backed-up run (`rollback` restores the old layout). A legacy file you edited is kept and stays in the manifest (exit 5). Files not in the manifest (for example a user skill named `pstack-notes`) are not touched.

## Tests

- `npm test`: 214 pass, 0 fail. New `tests/installer/names.test.mjs` (9 tests): migration with unrelated files left, edited legacy file kept, collisions (top level, other folder, built-in key, agent file, agent name, several at once, on `update`), fail closed when listing fails, `doctor` ambiguity. The fake `kirocrew` gained `skills list --live --json` and `agent list`.
- `node tools/sync/index.mjs --check --source git:<cursor/plugins clone>`: no drift. `node tools/generate.mjs --check` ok. `node tools/validate.mjs` ok. `kirocrew agent validate` on both agents: 0 problems.
- Real-data migration, temp HOME only: installed the previous commit (`git archive HEAD`, old installer, 92 prefixed files) with a user skill `mine`, then ran the new `update` with the real `kirocrew`. Result: all `pstack-*` gone, `pstack/` has the new skills, `comment-sicko.json` and `poteto-agent.json` present, `mine` untouched, `doctor` healthy.
- Real `~/.kiro` was not touched.

## Not verified

- Behaviour of `kirocrew skills list --live` for project-scope installs (`--project`), `skills.extra_paths` and every location Crew may enumerate. The check trusts that command's list; a stale Crew index could in principle show a removed skill (Crew printed "could not stat" warnings for deleted files after the migration, but did not list them).
- Not checked: whether `$poteto-mode` loads inside `spawn_run` children (see live-verification-3); text in skills still says `~/.kiro/crew/skills/pstack/` even for a `--project` install.
- Generic names (`how`, `why`, `recall`, `reflect`, `worker-contract`, `user-rules`) can clash with other catalogues; the installer stops instead of guessing.

## Commands for the owner (terminal)

```sh
cd /Users/mk/dev/personal/kiro-crew-pstack
git pull
node tools/install.mjs update --dry-run   # shows removals of pstack-*, new names, and any name collision
node tools/install.mjs update
node tools/install.mjs doctor
```

If `update` lists conflicts, rename or remove the named existing skill or agent (it is yours; nothing was written), then run it again. `node tools/install.mjs rollback` restores the previous layout.
