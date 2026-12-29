# Skill path loading

Goal: Poteto Mode must be loadable by a child or agent that has no `skill_search` and no `$` expansion.

## Changes
- `adapter/append/runtime.md`: two new items. A parent that hands Poteto Mode or a playbook to another session writes the absolute install path in the brief and has the child read it with a file read. User install: `~/.kiro/crew/skills/pstack/poteto-mode/SKILL.md` (plus `worker.md` and the needed playbook). `--project <dir>` install: `<dir>/.kiro/skills/pstack/poteto-mode/SKILL.md` (read from `tools/installer/context.mjs` and the `pstack/<name>/` layout rule). `skill_search` is optional. If the file is missing, the child stops and tells its parent.
- `README.md`, `README.ja.md`: the known-limits line now says the same.
- Regenerated with `node tools/sync/index.mjs` (`generated/skills/poteto-mode/SKILL.md`, `generated/release.json`, `SYNC_REPORT.md`). Nothing under `generated/` was hand-edited.

## Tests
- `npm test`: 214 pass, 0 fail.
- `node tools/generate.mjs --check`: ok. `node tools/validate.mjs`: ok. `node tools/sync/index.mjs --check`: no drift.
- Not tested: a real child reading the file by path in live Kiro Crew. The real `~/.kiro` was not touched.

## Owner commands (terminal, no `git pull` needed)
```
node tools/install.mjs update
node tools/install.mjs doctor
```
