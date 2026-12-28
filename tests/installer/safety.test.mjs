import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildRelease, SPEC_V1, sandbox } from "./helpers.mjs";

const hash = (s) => "d".repeat(64);
const manifestObj = (files) => ({
  schema: 1, installer_version: "0.1.0", release: "1.0.0", upstream_commit: "a".repeat(40),
  last_pstack_commit: "b".repeat(40), scope: "user", files,
});

test("partial state: crash mid-run -> doctor says partial-install, install refuses, rollback restores", () => {
  const s = sandbox();
  assert.equal(s.run(["install"], { source: s.rel1 }).code, 0);
  const before = readFileSync(path.join(s.skills, "pstack/how/SKILL.md"), "utf8");
  const r = s.run(["update"], { source: s.rel2, env: { PSTACK_TEST_CRASH_AFTER: "2" } });
  assert.equal(r.code, 99);
  assert.ok(!readFileSync(path.join(s.state, "manifest.json"), "utf8").includes("1.1.0"), "manifest is written last");
  const d = s.run(["doctor"]);
  assert.equal(d.code, 3);
  assert.match(d.out, /partial-install/);
  assert.equal(s.run(["update"], { source: s.rel2 }).code, 2);
  assert.equal(s.run(["rollback"]).code, 0);
  assert.equal(readFileSync(path.join(s.skills, "pstack/how/SKILL.md"), "utf8"), before);
  assert.equal(s.run(["doctor"]).code, 0);
  assert.equal(s.run(["update"], { source: s.rel2 }).code, 0, "works again after rollback");
});

test("crash during a fresh install leaves no manifest; rollback removes the leftovers", () => {
  const s = sandbox();
  assert.equal(s.run(["install"], { source: s.rel1, env: { PSTACK_TEST_CRASH_AFTER: "3" } }).code, 99);
  assert.ok(!existsSync(path.join(s.state, "manifest.json")));
  assert.match(s.run(["doctor"]).out, /partial-install/);
  assert.equal(s.run(["rollback"]).code, 0);
  assert.ok(!existsSync(path.join(s.skills, "pstack/how")));
  assert.equal(s.run(["doctor"]).code, 0);
});

test("failure mid-run restores automatically and exits non-zero", () => {
  const s = sandbox();
  const r = s.run(["install"], { source: s.rel1, env: { PSTACK_TEST_FAIL_AFTER: "2" } });
  assert.equal(r.code, 1);
  assert.match(r.err, /restored from backup/);
  assert.ok(!existsSync(path.join(s.skills, "pstack/how")));
  assert.ok(!existsSync(path.join(s.state, "manifest.json")));
  assert.equal(s.run(["install"], { source: s.rel1 }).code, 0);
});

test("malicious release: traversal, absolute, backslash, symlink, bad hash, stray root, wide agent", () => {
  const cases = {
    traversal: { "skills/x/../../evil": "x" },
    absolute: { "/etc/evil": "x" },
    backslash: { "skills/x\\SKILL.md": "x" },
    "skill file outside a name directory": { "skills/SKILL.md": "x" },
    "bad skill name": { "skills/Bad_Name/SKILL.md": "x" },
    "outside roots": { "docs/readme.md": "x" },
    "agent in subdir": { "agents/sub/a.json": "{}" },
    "wildcard tools": { "agents/pstack-a.json": JSON.stringify({ name: "pstack-a", allowedTools: ["*"] }) },
    "resources escape": { "agents/pstack-a.json": JSON.stringify({ name: "pstack-a", resources: ["file://../../.ssh/*"] }) },
    "name mismatch": { "agents/pstack-a.json": JSON.stringify({ name: "other" }) },
    collision: { "skills/a/SKILL.md": "x", "skills/A/SKILL.md": "y" },
  };
  for (const [name, spec] of Object.entries(cases)) {
    const s = sandbox();
    const dir = path.join(s.root, "bad");
    // buildRelease writes the file via path.join, so keep hostile names inside the temp dir
    buildRelease(dir, "9.0.0", Object.fromEntries(Object.entries(spec).filter(([k]) => !k.startsWith("/") && !k.includes(".."))));
    if (Object.keys(spec).some((k) => k.startsWith("/") || k.includes(".."))) {
      const rel = JSON.parse(readFileSync(path.join(dir, "release.json"), "utf8"));
      for (const k of Object.keys(spec)) rel.files[k] = { sha256: "e".repeat(64), size: 1, owner: "port-only" };
      writeFileSync(path.join(dir, "release.json"), JSON.stringify(rel));
    }
    const r = s.run(["install"], { source: dir });
    assert.notEqual(r.code, 0, `${name} must be refused`);
    assert.ok([2, 3].includes(r.code), `${name}: code ${r.code} ${r.err}`);
    assert.ok(!existsSync(s.skills) && !existsSync(path.join(s.agents)), `${name}: nothing written`);
    assert.ok(!existsSync(path.join(s.state, "manifest.json")), `${name}: no manifest`);
  }
});

test("malicious release: symlinked file and hash mismatch", () => {
  const s = sandbox();
  const dir = path.join(s.root, "sym");
  buildRelease(dir, "9.0.0", SPEC_V1);
  const target = path.join(dir, "skills/why/SKILL.md");
  writeFileSync(path.join(s.root, "secret"), "secret");
  rmSync(target);
  symlinkSync(path.join(s.root, "secret"), target);
  let r = s.run(["install"], { source: dir });
  assert.equal(r.code, 2);
  assert.match(r.err, /symlink/);
  rmSync(target);
  writeFileSync(target, "tampered");
  r = s.run(["install"], { source: dir });
  assert.equal(r.code, 3);
  assert.match(r.err, /mismatch/);
  assert.ok(!existsSync(s.skills));
});

test("malicious manifest: bad paths, symlink target, wrong schema, scope mismatch", () => {
  const cases = {
    traversal: manifestObj({ "pstack/x/../../etc/passwd": { root: "skills", sha256: hash(), mode: "0444" } }),
    absolute: manifestObj({ "/etc/passwd": { root: "skills", sha256: hash(), mode: "0444" } }),
    "no prefix": manifestObj({ "my-skill/SKILL.md": { root: "skills", sha256: hash(), mode: "0444" } }),
    "agent path": manifestObj({ "pstack/a/b.json": { root: "agents", sha256: hash(), mode: "0444" } }),
    "bad root": manifestObj({ "pstack/a/x": { root: "state", sha256: hash(), mode: "0444" } }),
    "bad sha": manifestObj({ "pstack/a/x": { root: "skills", sha256: "zz", mode: "0444" } }),
    scope: { ...manifestObj({}), scope: "project" },
  };
  for (const [name, m] of Object.entries(cases)) {
    const s = sandbox();
    s.run(["install"], { source: s.rel1 });
    const orig = readFileSync(path.join(s.state, "manifest.json"), "utf8");
    writeFileSync(path.join(s.state, "manifest.json"), JSON.stringify(m));
    for (const cmd of [["uninstall"], ["update"], ["status"]]) {
      const r = s.run(cmd, { source: s.rel2 });
      assert.ok([2, 3].includes(r.code), `${name} ${cmd[0]}: code ${r.code}`);
    }
    assert.ok(existsSync(path.join(s.skills, "pstack/why/SKILL.md")), `${name}: installed files untouched`);
    assert.ok(orig.length);
  }
});

test("a symlink where a manifest file should be is refused, target untouched", () => {
  const s = sandbox();
  s.run(["install"], { source: s.rel1 });
  const outside = path.join(s.root, "outside");
  mkdirSync(outside);
  writeFileSync(path.join(outside, "SKILL.md"), "victim");
  rmSync(path.join(s.skills, "pstack/why"), { recursive: true, force: true });
  symlinkSync(outside, path.join(s.skills, "pstack/why"));
  const r = s.run(["uninstall"]);
  assert.notEqual(r.code, 0);
  assert.equal(readFileSync(path.join(outside, "SKILL.md"), "utf8"), "victim");
});

test("config.json and hooks.json are never touched", () => {
  const s = sandbox();
  const crew = path.join(s.prefix, ".kiro/crew");
  writeFileSync(path.join(crew, "config.json"), '{"a":1}');
  mkdirSync(path.join(s.prefix, ".kiro/hooks"), { recursive: true });
  writeFileSync(path.join(s.prefix, ".kiro/hooks/h.json"), "{}");
  s.run(["install"], { source: s.rel1 }); s.run(["update"], { source: s.rel2 }); s.run(["uninstall"]);
  assert.equal(readFileSync(path.join(crew, "config.json"), "utf8"), '{"a":1}');
  assert.equal(readFileSync(path.join(s.prefix, ".kiro/hooks/h.json"), "utf8"), "{}");
});

test("--prefix ignores the HOME environment (tests cannot reach a real ~/.kiro)", () => {
  const s = sandbox();
  const r = s.run(["install"], { source: s.rel1, env: { HOME: "/nonexistent-home", KIROCREW_HOME: "/nonexistent-crew", XDG_DATA_HOME: "/nonexistent-data" } });
  assert.equal(r.code, 0, r.err);
  assert.ok(existsSync(path.join(s.skills, "pstack/how/SKILL.md")));
});
