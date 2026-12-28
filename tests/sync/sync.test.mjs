import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { Stop } from "../../tools/lib/errors.mjs";
import { sha256 } from "../../tools/lib/hash.mjs";
import { validateRelease } from "../../tools/lib/validators.mjs";
import { runSync } from "../../tools/sync/index.mjs";
import { BASE_FILES, BASE_RULES, LICENSE, SKILL, stops, tree, world } from "./helpers.mjs";

test("generates prefixed skills, marker, opt-in description, licenses and a valid release.json", () => {
  const w = world();
  runSync({ root: w.root, source: w.source });
  const alpha = w.read("generated/skills/pstack-alpha/SKILL.md").toString();
  assert.match(alpha, /^---\nname: pstack-alpha\ndescription: "Use only when the user names pstack-alpha\. Do the thing\."\n---\n<!-- generated-by: kiro-crew-pstack 0\.0\.1 from cursor\/plugins@aaaaaaaaaaaa, do not edit -->\n/);
  assert.ok(!alpha.includes("disable-model-invocation"));
  assert.match(w.read("generated/skills/pstack-beta/SKILL.md").toString(), /Use for pstack-beta now\./);
  assert.match(w.read("generated/skills/pstack-beta/references/notes.md").toString(), /\n\nNotes\. See \[pstack-alpha\]\(\.\.\/pstack-alpha\/SKILL\.md\)\./);
  assert.equal(w.read("generated/licenses/LICENSE-upstream-pstack").toString(), LICENSE);
  const rel = JSON.parse(w.read("generated/release.json"));
  assert.deepEqual(validateRelease(rel), []);
  assert.equal(rel.lock_sha256, sha256(w.read("upstream/lock.json")));
  assert.equal(rel.files["skills/pstack-alpha/SKILL.md"].owner, "rules");
  assert.equal(rel.files["licenses/NOTICE.md"].owner, "port-only");
  assert.equal(existsSync(path.join(w.root, "generated/skills/pstack-later")), false);
  for (const [p, f] of Object.entries(rel.files)) assert.equal(sha256(w.read(`generated/${p}`)), f.sha256);
  assert.match(w.read("SYNC_REPORT.md").toString(), /skills\/later\/\*\*/);
});

test("idempotent: a second run changes nothing and --check passes", () => {
  const w = world();
  runSync({ root: w.root, source: w.source });
  const before = tree(path.join(w.root, "generated"));
  const r2 = runSync({ root: w.root, source: w.source });
  assert.deepEqual(r2.genDiff, { added: [], changed: [], removed: [] });
  assert.deepEqual(tree(path.join(w.root, "generated")), before);
  runSync({ root: w.root, source: w.source, mode: "check" });
});

test("deterministic: tree order, file order and run time do not change the output", () => {
  const a = world();
  const reversed = Object.fromEntries(Object.entries(BASE_FILES()).reverse());
  const b = world({ files: reversed });
  b.source.tree = () => ({ entries: [...b.up.entries].reverse() });
  runSync({ root: a.root, source: a.source });
  const realNow = Date.now;
  Date.now = () => 4102444800000;
  try { runSync({ root: b.root, source: b.source }); } finally { Date.now = realNow; }
  assert.deepEqual(tree(path.join(b.root, "generated")), tree(path.join(a.root, "generated")));
  assert.equal(b.read("SYNC_REPORT.md").toString(), a.read("SYNC_REPORT.md").toString());
});

test("--check reports drift after a hand edit, an extra file, a missing file and a symlink", () => {
  const w = world();
  runSync({ root: w.root, source: w.source });
  const g = (p) => path.join(w.root, "generated", p);
  const check = () => runSync({ root: w.root, source: w.source, mode: "check" });
  writeFileSync(g("skills/pstack-alpha/SKILL.md"), "edited\n");
  stops(check, "drift", /generated-drift/);
  runSync({ root: w.root, source: w.source });
  writeFileSync(g("extra.md"), "x");
  stops(check, "drift");
  rmSync(g("extra.md"));
  rmSync(g("licenses/NOTICE.md"));
  stops(check, "drift");
  symlinkSync("/etc/passwd", g("evil"));
  stops(check, "drift", /symlink/);
});

test("--dry-run writes nothing", () => {
  const w = world();
  const r = runSync({ root: w.root, source: w.source, mode: "dry-run" });
  assert.ok(r.report.includes("Unsupported"));
  assert.equal(existsSync(path.join(w.root, "generated")), false);
  assert.equal(existsSync(path.join(w.root, "SYNC_REPORT.md")), false);
});

test("stops when compose or override rules exist but are not implemented", () => {
  const w = world();
  w.rewrite(w.root, "rules/overrides.json", { schema: 1, overrides: [{ path: "x" }] });
  stops(() => runSync({ root: w.root, source: w.source }), "unsupported", /not implemented/);
});

test("a network Stop from the source writes nothing", () => {
  const w = world();
  const source = { ...w.source, tree: () => { throw new Stop("network", "rate limited", "gh api"); } };
  stops(() => runSync({ root: w.root, source }), "network");
  assert.equal(existsSync(path.join(w.root, "generated")), false);
});

// ---- adversarial inputs: each must stop and leave generated/ and the lock untouched ----
function adversarial(name, { kind, re, files, opts, mutateEntries, rules, tamper }) {
  test(`stops on ${name}`, () => {
    const w = world({ files: files ?? BASE_FILES(), upstreamOpts: opts, mutateEntries, rules });
    const lockBefore = w.read("upstream/lock.json");
    stops(() => runSync({ root: w.root, source: tamper ? tamper(w) : w.source }), kind, re);
    assert.equal(existsSync(path.join(w.root, "generated")), false);
    assert.deepEqual(w.read("upstream/lock.json"), lockBefore);
  });
}
const withFile = (p, c) => ({ ...BASE_FILES(), [p]: c });
const alphaWith = (c) => withFile("skills/alpha/SKILL.md", c);
const dup = (e, from, to) => [...e, { ...e.find((x) => x.path === from), path: to }];
const smallCap = () => { const r = BASE_RULES(); r.adapter.max_file_bytes = 20; return r; };

adversarial("a symlink in the upstream tree", { kind: "unsupported", re: /symlink/, opts: { modes: { "skills/alpha/SKILL.md": "120000" } } });
adversarial("a submodule entry", { kind: "unsupported", re: /submodule/, opts: { types: { "skills/later/scripts/run.sh": "commit" } } });
adversarial("an unexpected file mode", { kind: "unsupported", re: /file mode/, opts: { modes: { "README.md": "100664" } } });
adversarial("a '..' path", { kind: "unsupported", re: /\.\./, mutateEntries: (e) => dup(e, "README.md", "skills/../../evil.md") });
adversarial("an absolute path", { kind: "unsupported", mutateEntries: (e) => dup(e, "README.md", "/etc/evil") });
adversarial("a case collision", { kind: "unsupported", re: /collision/, mutateEntries: (e) => dup(e, "skills/alpha/SKILL.md", "skills/Alpha/SKILL.md") });
adversarial("a Unicode normalization collision", { kind: "unsupported", re: /collision|NFC/, mutateEntries: (e) => dup(dup(e, "README.md", "caf\u00e9.md"), "README.md", "cafe\u0301.md") });
adversarial("a file over the size cap", { kind: "unsupported", re: /larger than/, rules: smallCap() });
adversarial("a blob whose bytes do not match the tree hash", {
  kind: "validation", re: /hash mismatch/,
  tamper: (w) => ({ ...w.source, blob: (sha) => (sha === w.lock.files["skills/alpha/SKILL.md"].blob ? Buffer.from("tampered") : w.source.blob(sha)) }),
});
adversarial("a truncated blob", { kind: "validation", tamper: (w) => ({ ...w.source, blob: (sha) => w.source.blob(sha).subarray(0, 5) }) });
adversarial("invalid UTF-8", { kind: "unsupported", re: /UTF-8/, files: alphaWith(Buffer.concat([Buffer.from(SKILL("alpha")), Buffer.from([0xff, 0xfe])])) });
adversarial("CRLF text", { kind: "unsupported", re: /CR/, files: alphaWith(SKILL("alpha").replaceAll("\n", "\r\n")) });
adversarial("a paraphrased anchor (rule matches zero times)", { kind: "unsupported", re: /matched 0 times/, files: withFile("skills/beta/SKILL.md", SKILL("beta", "Invoke via the slash command.")) });
adversarial("an unknown frontmatter key", { kind: "unsupported", re: /unknown frontmatter key 'tools'/, files: alphaWith(SKILL("alpha", "d", "tools: [x]\n")) });
adversarial("nested frontmatter", { kind: "unsupported", re: /flat/, files: alphaWith(SKILL("alpha", "d", "metadata:\n  a: 1\n")) });
adversarial("a name that differs from its directory", { kind: "unsupported", re: /differs from directory/, files: alphaWith(SKILL("gamma")) });
adversarial("a denylisted token in a derived file", { kind: "validation", re: /denylisted token "\.cursor"/, files: alphaWith(SKILL("alpha", "see .cursor/rules")) });
adversarial("an unclassified upstream file", { kind: "unsupported", re: /unclassified/, files: withFile("skills/gamma/SKILL.md", SKILL("gamma")) });
adversarial("a reference to an unknown skill", { kind: "unsupported", re: /unknown skill 'pstack-ghost'/, files: alphaWith(SKILL("alpha", "call pstack-ghost")) });
adversarial("an unmapped slash command naming an upstream skill", { kind: "unsupported", re: /slash command '\/later'/, files: alphaWith(`${SKILL("alpha")}\nRun /later first.\n`) });
adversarial("a live tree that differs from the lock", { kind: "validation", re: /not in lock|differs from lock/, mutateEntries: (e) => dup(e, "README.md", "extra.md") });
