import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildRelease, SPEC_V1, sandbox } from "./helpers.mjs";

const read = (p) => readFileSync(p, "utf8");
const manifest = (s) => JSON.parse(read(path.join(s.state, "manifest.json")));
const status = (s) => JSON.parse(s.run(["status", "--json"]).out);

test("install -> status -> update -> pin -> rollback -> uninstall on a temp HOME", () => {
  const s = sandbox();
  let r = s.run(["install", "--dry-run"], { source: s.rel1 });
  assert.equal(r.code, 0);
  assert.ok(!existsSync(s.state) && !existsSync(s.skills), "dry-run must write nothing");

  r = s.run(["install"], { source: s.rel1 });
  assert.equal(r.code, 0, r.err);
  assert.equal(read(path.join(s.skills, "pstack-why/SKILL.md")).includes("pstack-why"), true);
  assert.equal(statSync(path.join(s.skills, "pstack-how/SKILL.md")).mode & 0o777, 0o444);
  assert.equal(statSync(path.join(s.state, "manifest.json")).isFile(), true);
  assert.ok(existsSync(path.join(s.state, "user-overrides/README.md")));
  assert.equal(r.err, "");

  let st = status(s);
  assert.equal(st.release, "1.0.0");
  assert.equal(st.adapter_version, "1");
  assert.equal(st.counts.ok, 4);
  assert.equal(st.pinned, null);
  assert.equal(s.run(["doctor"]).code, 0);
  assert.equal(s.run(["install"], { source: s.rel1 }).code, 2, "second install must refuse");

  r = s.run(["update"], { source: s.rel2 });
  assert.equal(r.code, 0, r.err);
  assert.ok(!existsSync(path.join(s.skills, "pstack-how/ref/notes.md")), "removed upstream file deleted");
  assert.ok(existsSync(path.join(s.skills, "pstack-recall/SKILL.md")));
  assert.equal(status(s).release, "1.1.0");

  // pin to 1.1.0, then the 1.0.0 source is refused; unpin allows it
  assert.equal(s.run(["pin", "1.1.0"]).code, 0);
  assert.equal(status(s).pinned, "1.1.0");
  r = s.run(["update"], { source: s.rel1 });
  assert.equal(r.code, 2);
  assert.match(r.err, /STOP pinned/);
  assert.equal(s.run(["pin", "--unpin"]).code, 0);
  assert.equal(status(s).pinned, null);

  // rollback undoes unpin, then pin, then the update (default = latest run each time)
  assert.equal(s.run(["rollback"]).code, 0);
  assert.equal(status(s).pinned, "1.1.0", "rollback restores the previous manifest incl. pin");
  assert.equal(s.run(["rollback"]).code, 0);
  assert.equal(status(s).pinned, null);
  r = s.run(["rollback"]);
  assert.equal(r.code, 0, r.err);
  st = status(s);
  assert.equal(st.release, "1.0.0");
  assert.ok(existsSync(path.join(s.skills, "pstack-how/ref/notes.md")));
  assert.ok(!existsSync(path.join(s.skills, "pstack-recall")), "created dir removed by rollback");
  assert.equal(s.run(["doctor"]).code, 0);

  r = s.run(["uninstall"]);
  assert.equal(r.code, 0, r.err);
  assert.ok(!existsSync(path.join(s.skills, "pstack-how")));
  assert.ok(!existsSync(path.join(s.agents, "pstack-comment-sicko.json")));
  assert.ok(!existsSync(path.join(s.state, "manifest.json")));
  assert.ok(existsSync(path.join(s.state, "user-overrides/README.md")), "user overrides stay");
  assert.equal(status(s).installed, false);

  // rollback of uninstall brings it back
  assert.equal(s.run(["rollback"]).code, 0);
  assert.equal(status(s).counts.ok, 4);
});

test("licenses/ files install under pstack-licenses/ and uninstall with the rest", () => {
  const s = sandbox();
  const dir = path.join(s.root, "lic");
  buildRelease(dir, "1.0.0", { ...SPEC_V1, "licenses/NOTICE.md": "notice\n" });
  assert.equal(s.run(["install"], { source: dir }).code, 0);
  assert.equal(read(path.join(s.skills, "pstack-licenses/NOTICE.md")), "notice\n");
  assert.equal(s.run(["uninstall"]).code, 0);
  assert.ok(!existsSync(path.join(s.skills, "pstack-licenses")));
});

test("rollback --to undoes every later run", () => {
  const s = sandbox();
  s.run(["install"], { source: s.rel1 });
  s.run(["update"], { source: s.rel2 });
  const runs = readdirSync(path.join(s.state, "backups")).sort();
  assert.equal(runs.length, 2);
  assert.equal(s.run(["rollback", "--to", runs[0]]).code, 0);
  assert.equal(status(s).installed, false);
  assert.ok(!existsSync(path.join(s.skills, "pstack-why")));
});

test("install --release must match the source; prune keeps N", () => {
  const s = sandbox();
  assert.equal(s.run(["install", "--release", "9.9.9"], { source: s.rel1 }).code, 2);
  assert.ok(!existsSync(s.state), "refused run leaves no state");
  s.run(["install", "--release", "1.0.0"], { source: s.rel1 });
  s.run(["update"], { source: s.rel2 });
  s.run(["pin", "1.1.0"]);
  assert.equal(s.run(["prune", "--keep", "1"]).code, 0);
  assert.equal(readdirSync(path.join(s.state, "backups")).length, 1);
});

test("foreign files: coexist untouched, conflicts abort before any write", () => {
  const s = sandbox();
  mkdirSync(path.join(s.skills, "my-skill"), { recursive: true });
  writeFileSync(path.join(s.skills, "my-skill/SKILL.md"), "mine\n");
  mkdirSync(s.agents, { recursive: true });
  writeFileSync(path.join(s.agents, "other.json"), "{}");
  assert.equal(s.run(["install"], { source: s.rel1 }).code, 0);
  assert.equal(s.run(["update"], { source: s.rel2 }).code, 0);
  assert.equal(s.run(["uninstall"]).code, 0);
  assert.equal(read(path.join(s.skills, "my-skill/SKILL.md")), "mine\n");
  assert.equal(read(path.join(s.agents, "other.json")), "{}");

  const t = sandbox();
  mkdirSync(t.agents, { recursive: true });
  writeFileSync(path.join(t.agents, "pstack-comment-sicko.json"), "user agent\n");
  const r = t.run(["install"], { source: t.rel1 });
  assert.equal(r.code, 2);
  assert.match(r.err, /STOP foreign-file/);
  assert.equal(read(path.join(t.agents, "pstack-comment-sicko.json")), "user agent\n");
  assert.ok(!existsSync(path.join(t.skills, "pstack-how")), "nothing else written");
  assert.ok(!existsSync(path.join(t.state, "manifest.json")));
});

test("locally modified file survives update and uninstall; new version lands beside it", () => {
  const s = sandbox();
  s.run(["install"], { source: s.rel1 });
  const f = path.join(s.skills, "pstack-how/SKILL.md");
  chmodSync(f, 0o644); writeFileSync(f, "my edit\n");
  assert.equal(s.run(["doctor"]).code, 3);
  const r = s.run(["update"], { source: s.rel2 });
  assert.equal(r.code, 5);
  assert.equal(read(f), "my edit\n");
  assert.match(read(f + ".pstack-new"), /v2/);
  assert.equal(status(s).release, "1.1.0");
  assert.equal(s.run(["uninstall"]).code, 5);
  assert.equal(read(f), "my edit\n");
  assert.ok(existsSync(path.join(s.state, "manifest.json")), "manifest keeps the file we left");
});

test("missing file is restored by update; archived file is left alone", () => {
  const s = sandbox();
  s.run(["install"], { source: s.rel1 });
  const why = path.join(s.skills, "pstack-why/SKILL.md");
  writeFileSync(path.join(s.skills, ".pstack-how.superseded"), "x");
  rmSync(why);
  rmSync(path.join(s.skills, "pstack-how"), { recursive: true });
  const d = s.run(["doctor"]);
  assert.equal(d.code, 3);
  assert.match(d.out, /missing: skills\/pstack-why/);
  assert.match(d.out, /archived\/moved by Crew: skills\/pstack-how/);
  assert.equal(s.run(["update"], { source: s.rel1 }).code, 0);
  assert.ok(existsSync(why));
  assert.ok(!existsSync(path.join(s.skills, "pstack-how")), "archived skill not re-created");
});

test("doctor: extra files, unmerged .pstack-new, agent validate failure, validate unavailable", () => {
  const s = sandbox();
  s.run(["install"], { source: s.rel1 });
  writeFileSync(path.join(s.skills, "pstack-how/extra.md"), "x");
  let d = s.run(["doctor"]);
  assert.equal(d.code, 0);
  assert.match(d.out, /warn\s+extra: skills\/pstack-how\/extra.md/);

  const agent = path.join(s.agents, "pstack-comment-sicko.json");
  const orig = read(agent);
  chmodSync(agent, 0o644); writeFileSync(agent, orig.replace('"test"', '"INVALID"'));
  d = s.run(["doctor"]);
  assert.equal(d.code, 3);
  assert.match(d.out, /modified: agents/);
  writeFileSync(agent, orig);
  d = s.run(["doctor"], { env: { FAKE_CREW_NO_VALIDATE: "1" } });
  assert.equal(d.code, 0);
  assert.match(d.out, /agent validate' not available; skipped/);
});

test("crew version gate fails closed (too old, unreadable)", () => {
  const s = sandbox();
  let r = s.run(["install"], { source: s.rel1, env: { FAKE_CREW_VERSION: "0.16.0" } });
  assert.equal(r.code, 2);
  assert.match(r.err, /crew-too-old/);
  r = s.run(["install", "--crew-bin", "/nonexistent/kirocrew"], { source: s.rel1 });
  assert.equal(r.code, 2);
  assert.match(r.err, /crew-version-unreadable/);
  assert.ok(!existsSync(s.skills));
});

test("crew home missing -> refuse", () => {
  const s = sandbox();
  const r = s.run(["status", "--crew-home", path.join(s.root, "nope")]);
  assert.equal(r.code, 2);
  assert.match(r.err, /crew-not-found/);
});
