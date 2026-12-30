// Offline checks on the committed generated/ tree: Poteto Mode capabilities exist and every reference resolves.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const gen = path.join(import.meta.dirname, "../../generated");
const read = (p) => readFileSync(path.join(gen, p), "utf8");
const skills = readdirSync(path.join(gen, "skills"));
const agents = readdirSync(path.join(gen, "agents")).map((f) => f.replace(/\.json$/, ""));

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

test("22 playbooks, worker contract and both agents are generated", () => {
  const pbs = readdirSync(path.join(gen, "skills/poteto-mode/playbooks"));
  assert.equal(pbs.length, 22);
  assert.ok(existsSync(path.join(gen, "skills/worker-contract/SKILL.md")));
  assert.ok(existsSync(path.join(gen, "skills/user-rules/SKILL.md")));
  assert.deepEqual(agents.sort(), ["comment-sicko", "poteto-agent"]);
});

test("every playbook named in the Playbooks section has a file", () => {
  const t = read("skills/poteto-mode/SKILL.md");
  const names = /\n(Investigation, [^\n]+)\n/.exec(t)?.[1] ?? "";
  const list = names.replace(/\.$/, "").split(", ");
  assert.equal(list.length, 22);
  for (const n of list) assert.ok(existsSync(path.join(gen, "skills/poteto-mode/playbooks", `${n.toLowerCase().replace(/ /g, "-")}.md`)), n);
});

test("main capabilities exist as text", () => {
  const poteto = read("skills/poteto-mode/SKILL.md");
  assert.match(poteto, /## Playbooks/);
  assert.match(poteto, /`spawn_run`/);
  assert.match(poteto, /Conductor is the root orchestrator/);
  assert.match(poteto, /At most 3 helpers/);
  assert.match(read("skills/swarm/SKILL.md"), /`spawn_run`/);
  assert.match(read("skills/interrogate/SKILL.md"), /adversar/i);
  assert.match(read("skills/arena/SKILL.md"), /Cross-judge/);
  assert.match(read("skills/reflect/SKILL.md"), /learn_add/);
  assert.match(read("skills/worker-contract/SKILL.md"), /did not write the code/);
  assert.match(read("skills/poteto-mode/playbooks/babysit.md"), /gh pr (view|checks)/);
});

test("no pstack- prefixed names remain and every relative link resolves", () => {
  for (const f of walk(gen)) {
    if (!f.endsWith(".md") && !f.endsWith(".json")) continue;
    const rel = path.relative(gen, f);
    if (rel.startsWith("licenses/")) continue;
    const t = readFileSync(f, "utf8");
    assert.doesNotMatch(t, /(?<![\w-])pstack-[a-z]/, rel);
    if (!f.endsWith(".md")) continue;
    for (const m of t.matchAll(/\]\((?!https?:|#)([^)#\s]+)\)/g)) {
      assert.ok(existsSync(path.resolve(path.dirname(f), m[1])), `${rel}: link ${m[1]}`);
    }
  }
});

test("skill index with all skills fits the Crew budget (name + description cut at 300, 24,750 chars)", () => {
  let total = 0;
  for (const d of skills) {
    const desc = /^description: (.*)$/m.exec(read(`skills/${d}/SKILL.md`))[1].replace(/^["']|["']$/g, "");
    total += `- **${d}**: ${desc.length > 300 ? `${desc.slice(0, 297)}...` : desc} → \`/x/.kiro/crew/skills/${d}/SKILL.md\`\n`.length;
  }
  assert.ok(total < 24750, `index rows total ${total}`);
});

test("no Cursor-only model slugs or unavailable-feature instructions remain in generated text", () => {
  const re = /claude-opus-5-5|configured [a-z-]+ model|vendor other than yours|via the (matching )?control skill|run them as cloud agents/;
  for (const f of walk(path.join(gen, "skills"))) assert.doesNotMatch(readFileSync(f, "utf8"), re, f);
});

test("every skill states the load procedure and none depends on $<name> alone for delegation", () => {
  for (const d of skills.filter((s) => s !== "user-rules" && s !== "worker-contract")) { // port-only skills are read by their callers
    const t = read(`skills/${d}/SKILL.md`);
    assert.match(t, /\*\*Loading a pstack skill\.\*\*[^\n]*SKILL\.md[^\n]*`load_resource`[^\n]*`skill_search`/, d);
  }
  const rt = read("skills/poteto-mode/SKILL.md");
  assert.match(rt, /never write `\$<name>`[^\n]*absolute path[^\n]*Read this file first/);
});
