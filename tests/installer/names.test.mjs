import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { sandbox } from "./helpers.mjs";

const read = (p) => readFileSync(p, "utf8");
const sha = (s) => createHash("sha256").update(s).digest("hex");
const manifest = (s) => JSON.parse(read(path.join(s.state, "manifest.json")));
const put = (file, text) => { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, text); };
const both = (r) => `${r.out}${r.err}`;

/** An install as 0.1.x wrote it: pstack-<name> directories and pstack-<name>.json agents, listed in the manifest. */
function legacyInstall(s, { editedWhy = false } = {}) {
  const files = {
    "pstack-how/SKILL.md": ["skills", "---\nname: pstack-how\ndescription: old how\n---\n"],
    "pstack-why/SKILL.md": ["skills", "---\nname: pstack-why\ndescription: old why\n---\n"],
    "pstack-licenses/NOTICE.md": ["skills", "old notice\n"],
    "pstack-comment-sicko.json": ["agents", JSON.stringify({ name: "pstack-comment-sicko", description: "old", prompt: "x", tools: ["read"], allowedTools: ["read"] })],
  };
  const m = { schema: 1, installer_version: "0.1.0", release: "0.0.9", upstream_commit: "a".repeat(40), last_pstack_commit: "b".repeat(40), scope: "user", files: {} };
  for (const [rel, [root, text]] of Object.entries(files)) {
    put(path.join(root === "skills" ? s.skills : s.agents, rel), text);
    m.files[rel] = { root, sha256: sha(text), mode: "0444" };
  }
  if (editedWhy) writeFileSync(path.join(s.skills, "pstack-why/SKILL.md"), "my edit\n");
  put(path.join(s.state, "manifest.json"), JSON.stringify(m, null, 2));
  // not ours: must survive everything below
  put(path.join(s.skills, "mine/SKILL.md"), "---\nname: mine\ndescription: user skill\n---\n");
  put(path.join(s.agents, "mine.json"), "{}");
  put(path.join(s.skills, "pstack-notes/SKILL.md"), "a user skill that merely starts with pstack-\n");
}

test("update migrates a 0.1.x install: old pstack-* files go, upstream names arrive, unrelated files stay", () => {
  const s = sandbox();
  legacyInstall(s);
  const r = s.run(["update"], { source: s.rel2 });
  assert.equal(r.code, 0, both(r));
  for (const gone of ["pstack-how", "pstack-why", "pstack-licenses"]) assert.ok(!existsSync(path.join(s.skills, gone)), `${gone} removed`);
  assert.ok(!existsSync(path.join(s.agents, "pstack-comment-sicko.json")));
  for (const f of ["how/SKILL.md", "why/SKILL.md", "recall/SKILL.md"]) assert.ok(existsSync(path.join(s.skills, "pstack", f)), f);
  assert.ok(existsSync(path.join(s.agents, "comment-sicko.json")));
  assert.equal(read(path.join(s.skills, "mine/SKILL.md")).includes("user skill"), true);
  assert.equal(read(path.join(s.agents, "mine.json")), "{}");
  assert.ok(existsSync(path.join(s.skills, "pstack-notes/SKILL.md")), "not in the manifest, so untouched");
  assert.deepEqual(Object.keys(manifest(s)).includes("files") && Object.keys(manifest(s).files).filter((k) => k.startsWith("pstack-")), []);
  assert.equal(s.run(["doctor"]).code, 0);
  // rollback restores the old layout
  assert.equal(s.run(["rollback"]).code, 0);
  assert.ok(existsSync(path.join(s.skills, "pstack-how/SKILL.md")) && !existsSync(path.join(s.skills, "pstack")));
});

test("migration keeps a locally edited old file and still installs the new names", () => {
  const s = sandbox();
  legacyInstall(s, { editedWhy: true });
  const r = s.run(["update"], { source: s.rel2 });
  assert.equal(r.code, 5, both(r));
  assert.equal(read(path.join(s.skills, "pstack-why/SKILL.md")), "my edit\n");
  assert.ok(!existsSync(path.join(s.skills, "pstack-how")));
  assert.ok(existsSync(path.join(s.skills, "pstack/why/SKILL.md")));
});

test("install stops before writing when a skill name is already taken, in any place Crew lists", () => {
  const cases = {
    "user skill at the top level": (s) => put(path.join(s.skills, "why/SKILL.md"), "mine"),
    "skill in another folder": (s) => put(path.join(s.skills, "imported/team/how/SKILL.md"), "mine"),
    "built-in or extra-path skill": () => null,
  };
  for (const [name, setup] of Object.entries(cases)) {
    const s = sandbox();
    setup(s);
    const env = name.startsWith("built-in") ? { FAKE_CREW_SKILLS: JSON.stringify(["why"]) } : {};
    const r = s.run(["install"], { source: s.rel1, env });
    assert.equal(r.code, 2, `${name}: ${both(r)}`);
    assert.match(both(r), /skill name '(why|how)' is already used by the skill/, name);
    assert.ok(!existsSync(path.join(s.skills, "pstack")) && !existsSync(path.join(s.state, "manifest.json")), `${name}: nothing written`);
  }
});

test("install lists every colliding name and an agent name that exists", () => {
  const s = sandbox();
  put(path.join(s.skills, "why/SKILL.md"), "mine");
  put(path.join(s.skills, "other/how/SKILL.md"), "mine");
  const r = s.run(["install"], { source: s.rel1, env: { FAKE_CREW_AGENTS: "comment-sicko" } });
  assert.equal(r.code, 2);
  const t = both(r);
  assert.match(t, /skill name 'why' is already used by the skill 'why'/);
  assert.match(t, /skill name 'how' is already used by the skill 'other\/how'/);
  assert.match(t, /agent name 'comment-sicko' is already used/);
  assert.ok(!existsSync(path.join(s.skills, "pstack")));
});

test("a user's agent file with the same name is never overwritten", () => {
  const s = sandbox();
  put(path.join(s.agents, "comment-sicko.json"), "user agent\n");
  const r = s.run(["install"], { source: s.rel1 });
  assert.equal(r.code, 2, both(r));
  assert.equal(read(path.join(s.agents, "comment-sicko.json")), "user agent\n");
  assert.ok(!existsSync(path.join(s.skills, "pstack")));
});

test("update stops when a new release adds a name the user already has; installed files stay as they were", () => {
  const s = sandbox();
  assert.equal(s.run(["install"], { source: s.rel1 }).code, 0);
  const before = read(path.join(s.skills, "pstack/how/SKILL.md"));
  put(path.join(s.skills, "mine/recall/SKILL.md"), "mine"); // rel2 adds a skill named recall
  const r = s.run(["update"], { source: s.rel2 });
  assert.equal(r.code, 2, both(r));
  assert.match(both(r), /skill name 'recall' is already used by the skill 'mine\/recall'/);
  assert.equal(read(path.join(s.skills, "pstack/how/SKILL.md")), before);
  assert.equal(manifest(s).release, "1.0.0");
});

test("our own skills are not a collision on reinstall paths (update with no foreign names succeeds)", () => {
  const s = sandbox();
  assert.equal(s.run(["install"], { source: s.rel1 }).code, 0);
  assert.equal(s.run(["update"], { source: s.rel2 }).code, 0);
});

test("fail closed when Crew cannot list skills", () => {
  const s = sandbox();
  const r = s.run(["install"], { source: s.rel1, env: { FAKE_CREW_NO_LIST: "1" } });
  assert.equal(r.code, 2);
  assert.match(both(r), /crew-list-unavailable/);
  assert.ok(!existsSync(path.join(s.skills, "pstack")));
});

test("doctor flags a name Crew would leave unresolved", () => {
  const s = sandbox();
  assert.equal(s.run(["install"], { source: s.rel1 }).code, 0);
  assert.equal(s.run(["doctor"]).code, 0);
  put(path.join(s.skills, "other/how/SKILL.md"), "mine");
  const d = s.run(["doctor"]);
  assert.equal(d.code, 3);
  assert.match(d.out, /ambiguous name: '\$how' matches pstack\/how, other\/how/);
});
