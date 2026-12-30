import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { gitBlobSha, sha256 } from "../../tools/lib/hash.mjs";
import { validateRelease } from "../../tools/lib/validators.mjs";
import { runSync } from "../../tools/sync/index.mjs";
import { BASE_FILES, COMMIT_A, COMMIT_B, SKILL, fakeSource, makeUpstream, stops, tree, world } from "./helpers.mjs";

const repo = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
const cli = path.join(repo, "tools/sync/index.mjs");

function updateWorld(newFiles, opts) {
  const w = world();
  const up2 = makeUpstream(newFiles, opts);
  const source = fakeSource({ [COMMIT_A]: w.up.entries, [COMMIT_B]: up2.entries }, new Map([...w.up.blobs, ...up2.blobs]), { last: "e".repeat(40) });
  return { w, source, up2 };
}

test("--update advances the lock, regenerates, and reports added/modified/removed/renamed", () => {
  const files = BASE_FILES();
  const notes = files["skills/beta/references/notes.md"];
  delete files["skills/beta/references/notes.md"];
  files["skills/beta/references/moved.md"] = notes;
  files["skills/alpha/SKILL.md"] = SKILL("alpha", "Do the new thing.");
  files["skills/later/extra.md"] = "new deferred file\n";
  files["plugin.json"] = JSON.stringify({ version: "9.9.10" });
  const { w, source } = updateWorld(files);
  const r = runSync({ root: w.root, source, update: COMMIT_B });
  assert.deepEqual(r.upstreamDiff.renamed, [{ from: "skills/beta/references/notes.md", to: "skills/beta/references/moved.md" }]);
  assert.deepEqual(r.upstreamDiff.added, ["skills/later/extra.md"]);
  assert.deepEqual(r.upstreamDiff.modified, ["plugin.json", "skills/alpha/SKILL.md"]);
  const lock = JSON.parse(w.read("upstream/lock.json"));
  assert.equal(lock.commit, COMMIT_B);
  assert.equal(lock.last_pstack_commit, "e".repeat(40));
  assert.equal(lock.version, "9.9.10");
  assert.match(w.read("generated/skills/alpha/SKILL.md").toString(), /Do the new thing/);
  assert.equal(existsSync(path.join(w.root, "generated/skills/beta/references/notes.md")), false);
  assert.ok(existsSync(path.join(w.root, "generated/skills/beta/references/moved.md")));
  assert.equal(JSON.parse(w.read("generated/release.json")).lock_sha256, sha256(w.read("upstream/lock.json")));
  assert.match(w.read("SYNC_REPORT.md").toString(), /### Renamed \(1\)/);
  // the new lock is a fixed point: regenerating at it is a no-op
  runSync({ root: w.root, source: fakeSource({ [COMMIT_B]: source.tree(COMMIT_B).entries }, new Map([...w.up.blobs, ...makeUpstream(files).blobs])), mode: "check" });
});

for (const [name, mutate, opts, re] of [
  ["a new unclassified file", (f) => { f["skills/new/SKILL.md"] = SKILL("new"); }, undefined, /unclassified/],
  ["a license change", (f) => { f.LICENSE = "Different license\n"; }, undefined, /license file changed/],
  ["a reworded anchor", (f) => { f["skills/beta/SKILL.md"] = SKILL("beta", "reworded"); }, undefined, /matched 0 times/],
  ["a new symlink", (f) => { f["skills/alpha/SKILL.md"] = "target"; }, { modes: { "skills/alpha/SKILL.md": "120000" } }, /symlink/],
]) {
  test(`--update stops and writes nothing on ${name}`, () => {
    const files = BASE_FILES();
    mutate(files);
    const { w, source } = updateWorld(files, opts);
    const before = w.read("upstream/lock.json");
    stops(() => runSync({ root: w.root, source, update: COMMIT_B }), "unsupported", re);
    assert.equal(existsSync(path.join(w.root, "generated")), false);
    assert.deepEqual(w.read("upstream/lock.json"), before);
  });
}

test("CLI: --update with a non-SHA exits 3 with one STOP line", () => {
  const r = spawnSync(process.execPath, [cli, "--update", "main"], { encoding: "utf8" });
  assert.equal(r.status, 3);
  assert.equal(r.stderr.trim(), "STOP validation-failure: --update needs a full 40-hex commit SHA [main]");
});

test("CLI: unknown argument exits 3", () => {
  const r = spawnSync(process.execPath, [cli, "--nope"], { encoding: "utf8" });
  assert.equal(r.status, 3);
  assert.equal(r.stderr.trim().split("\n").length, 1);
});

// ---- committed repo state, offline ----

test("committed generated/ agrees with release.json, the lock, the license and the denylist", () => {
  const rel = JSON.parse(readFileSync(path.join(repo, "generated/release.json"), "utf8"));
  assert.deepEqual(validateRelease(rel), []);
  const lockBytes = readFileSync(path.join(repo, "upstream/lock.json"));
  const lock = JSON.parse(lockBytes);
  assert.equal(rel.lock_sha256, sha256(lockBytes));
  assert.equal(rel.upstream.commit, lock.commit);
  const onDisk = Object.keys(tree(path.join(repo, "generated"))).filter((p) => p !== "release.json").sort();
  assert.deepEqual(onDisk, Object.keys(rel.files).sort());
  const deny = JSON.parse(readFileSync(path.join(repo, "rules/denylist.json"), "utf8")).tokens.map((t) => t.token);
  for (const [p, f] of Object.entries(rel.files)) {
    const bytes = readFileSync(path.join(repo, "generated", p));
    assert.equal(sha256(bytes), f.sha256, p);
    if (p.startsWith("licenses/LICENSE") || !p.endsWith(".md")) continue; // blob-pinned scripts are exempt (ADR-0015)
    for (const t of deny) assert.ok(!bytes.toString().includes(t), `${p} contains ${t}`);
  }
  assert.equal(gitBlobSha(readFileSync(path.join(repo, "generated/licenses/LICENSE-upstream-pstack"))), lock.license.blob);
});

test("committed skills have flat name/description frontmatter, prefixed name and marker", () => {
  for (const d of readdirSync(path.join(repo, "generated/skills"))) {
    const t = readFileSync(path.join(repo, "generated/skills", d, "SKILL.md"), "utf8");
    const m = /^---\n([\s\S]*?)\n---\n<!-- generated-by: kiro-crew-pstack \S+ from (?:cursor\/plugins@[0-9a-f]{12}|port-only), do not edit -->\n/.exec(t);
    assert.ok(m, `${d}: header`);
    const lines = m[1].split("\n");
    assert.deepEqual(lines.map((l) => l.split(":")[0]), ["name", "description"], d);
    assert.equal(lines[0], `name: ${d}`);
  }
});
