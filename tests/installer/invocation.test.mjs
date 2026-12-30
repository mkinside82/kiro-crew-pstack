import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { buildRelease, sandbox } from "./helpers.mjs";

const read = (p) => readFileSync(p, "utf8");
const sk = (n, d) => `---\nname: ${n}\ndescription: "Use only when the user or a pstack skill names ${n}. ${d}"\n---\nbody\n`;
const SPEC = {
  "skills/poteto-mode/SKILL.md": sk("poteto-mode", "Agent style."),
  "skills/why/SKILL.md": sk("why", "Explain why."),
  "skills/worker-contract/SKILL.md": sk("worker-contract", "Helper rules."),
};
/** Release whose skills are upstream-derived (owner "rules"), except worker-contract (port-only). */
function release(dir, version, spec = SPEC) {
  const r = buildRelease(dir, version, spec);
  for (const k of Object.keys(r.files)) if (!k.includes("worker-contract")) Object.assign(r.files[k], { owner: "rules", source: "x" });
  writeFileSync(path.join(dir, "release.json"), JSON.stringify(r));
}
function box(spec) {
  const s = sandbox();
  release(s.rel1, "1.0.0", spec);
  return Object.assign(s, { prompts: path.join(s.prefix, ".kiro/prompts") });
}

test("install writes one slash prompt per upstream skill and the poteto agent; uninstall removes them", () => {
  const s = box();
  const r = s.run(["install"], { source: s.rel1 });
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(readdirSync(s.prompts).sort(), ["poteto-mode.md", "why.md"]); // worker-contract is port-only
  const p = read(path.join(s.prompts, "why.md"));
  assert.match(p, /^---\ndescription: "Explain why\."\nslash_command: true\n---\n/);
  assert.ok(p.includes(`${path.join(s.skills, "pstack/why/SKILL.md")}`) && p.includes("{arg}"));
  const a = JSON.parse(read(path.join(s.agents, "poteto.json")));
  assert.equal(a.name, "poteto");
  assert.ok(a.prompt.includes(path.join(s.skills, "pstack/poteto-mode/SKILL.md")));
  assert.equal(s.run(["doctor"]).code, 0);
  assert.equal(s.run(["uninstall"]).code, 0);
  assert.ok(!existsSync(path.join(s.prompts, "why.md")) && !existsSync(path.join(s.agents, "poteto.json")));
});

test("a skill named like a built-in Crew command stops the install with nothing written", () => {
  const s = box({ ...SPEC, "skills/review/SKILL.md": sk("review", "x") });
  const r = s.run(["install"], { source: s.rel1 });
  assert.equal(r.code, 2);
  assert.match(r.out + r.err, /slash command '\/review' is a built-in/);
  assert.ok(!existsSync(s.prompts) && !existsSync(s.skills));
});

test("an existing prompt or agent with our name stops the install", () => {
  const s = box();
  mkdirSync(s.prompts, { recursive: true });
  writeFileSync(path.join(s.prompts, "why.md"), "mine\n");
  assert.equal(s.run(["install"], { source: s.rel1 }).code, 2);
  assert.equal(read(path.join(s.prompts, "why.md")), "mine\n");
  const t = box();
  mkdirSync(t.agents, { recursive: true });
  writeFileSync(path.join(t.agents, "poteto.json"), "{}");
  assert.equal(t.run(["install"], { source: t.rel1 }).code, 2);
});

test("rollback of an install removes the generated prompts", () => {
  const s = box();
  assert.equal(s.run(["install"], { source: s.rel1 }).code, 0);
  assert.equal(s.run(["rollback"]).code, 0);
  assert.ok(!existsSync(path.join(s.prompts, "why.md")));
});

test("update keeps an agent another tool changed, stays quiet about .pstack-new, doctor warns; adopt accepts it", () => {
  const s = box();
  assert.equal(s.run(["install"], { source: s.rel1 }).code, 0);
  const f = path.join(s.agents, "poteto.json");
  const orig = read(f);
  const hooked = JSON.stringify({ ...JSON.parse(orig), hooks: { agentSpawn: [] } });
  chmodSync(f, 0o644);
  writeFileSync(f, hooked);
  writeFileSync(`${f}.pstack-new`, orig); // left by an older installer
  const r = s.run(["update"], { source: s.rel1 });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /locally modified by another tool, kept/);
  assert.equal(read(f), hooked, "local change kept");
  assert.ok(!existsSync(`${f}.pstack-new`));
  const d = s.run(["doctor"]);
  assert.equal(d.code, 0, d.out);
  assert.match(d.out, /warn .*modified by another tool/);
  assert.equal(s.run(["adopt", f]).code, 0);
  assert.ok(!/another tool/.test(s.run(["doctor"]).out));
  assert.equal(read(f), hooked);
});

test("adopt refuses a path that is not managed", () => {
  const s = box();
  assert.equal(s.run(["install"], { source: s.rel1 }).code, 0);
  assert.equal(s.run(["adopt", path.join(s.prefix, "x")]).code, 2);
});
