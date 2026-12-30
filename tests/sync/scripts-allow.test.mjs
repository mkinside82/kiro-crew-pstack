// ADR-0015: scripts ship only through rules/scripts-allow.json, pinned by git blob hash.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { runSync } from "../../tools/sync/index.mjs";
import { checkRuntimes } from "../../tools/runtime-check.mjs";
import { BASE_FILES, BASE_RULES, makeUpstream, stops, world } from "./helpers.mjs";

const SCRIPT = "skills/later/scripts/run.sh";
const entry = (blob, extra = {}) => ({ id: "run", files: { [SCRIPT]: blob }, runtime: "sh", reviewed_by: "t", reviewed: "2026-12-30", executes: "x", effects: "none", ...extra });
const blobOf = (w, p) => w.up.entries.find((e) => e.path === p).blob;
const run = (w, mode) => runSync({ root: w.root, source: w.source, mode });
const gen = (w, p) => w.read(`generated/${p}`).toString();
const put = (root, rel, text) => { mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); writeFileSync(path.join(root, rel), text); };

function aworld({ allow, files = BASE_FILES(), owned = {} } = {}) {
  const w = world({ files, rules: BASE_RULES() });
  if (allow) w.rewrite(w.root, "rules/scripts-allow.json", (typeof allow === "function" ? allow(w) : allow));
  for (const [p, t] of Object.entries(owned)) put(w.root, p, t);
  return w;
}

test("a script that is not on the allowlist is not shipped", () => {
  const w = aworld();
  run(w);
  assert.ok(!Object.keys(w.read("generated/release.json") && JSON.parse(w.read("generated/release.json")).files).some((f) => f.includes("scripts/")));
});

test("an allowlisted script ships byte for byte, owned by rules, with its upstream source", () => {
  const w = aworld({ allow: (w) => ({ schema: 1, scripts: [entry(blobOf(w, SCRIPT))] }) });
  run(w);
  assert.equal(gen(w, SCRIPT), "#!/bin/sh\n");
  const f = JSON.parse(w.read("generated/release.json")).files[SCRIPT];
  assert.deepEqual([f.owner, f.source], ["rules", SCRIPT]);
  run(w, "check");
});

test("a changed upstream blob stops the sync", () => {
  const w = aworld({ allow: { schema: 1, scripts: [entry("1".repeat(40))] } });
  stops(() => run(w), "unsupported", /changed upstream .*re-review/);
});

test("an allowlisted path that upstream no longer has stops the sync", () => {
  const w = aworld({ allow: { schema: 1, scripts: [entry("1".repeat(40), { files: { "skills/later/scripts/gone.sh": "1".repeat(40) } })] } });
  stops(() => run(w), "unsupported", /missing upstream/);
});

test("a script on the allowlist and marked generate stops the sync", () => {
  const w = aworld({ allow: (w) => ({ schema: 1, scripts: [entry(blobOf(w, SCRIPT), { files: { "skills/alpha/SKILL.md": blobOf(w, "skills/alpha/SKILL.md") } })] }) });
  stops(() => run(w), "unsupported", /also marked generate/);
});

test("a ported script ships as an override of its pinned base and stops when the base changes", () => {
  const ported = (blob) => ({ id: "p", out: "skills/later/scripts/own.sh", owner_file: "adapter/overrides/later/own.sh", base_path: SCRIPT, base_blob: blob, runtime: "sh", reviewed_by: "t", reviewed: "2026-12-30", executes: "x", effects: "none" });
  const owned = { "adapter/overrides/later/own.sh": "#!/bin/sh\necho port\n" };
  const ok = aworld({ allow: (w) => ({ schema: 1, scripts: [], ported: [ported(blobOf(w, SCRIPT))] }), owned });
  run(ok);
  assert.equal(gen(ok, "skills/later/scripts/own.sh"), "#!/bin/sh\necho port\n");
  assert.equal(JSON.parse(ok.read("generated/release.json")).files["skills/later/scripts/own.sh"].owner, "override");
  const stale = aworld({ allow: { schema: 1, scripts: [], ported: [ported("2".repeat(40))] }, owned });
  stops(() => run(stale), "unsupported", /base of ported script p changed upstream/);
});

test("a script with a carriage return is refused even when allowlisted", () => {
  const files = { ...BASE_FILES(), [SCRIPT]: "#!/bin/sh\r\n" };
  const w = aworld({ files, allow: (w) => ({ schema: 1, scripts: [entry(blobOf(w, SCRIPT))] }) });
  stops(() => run(w), "unsupported", /CR in script/);
});

test("checkRuntimes reports a missing tool and an old version without installing anything", () => {
  const fake = (name) => ({ error: name === "gone" ? new Error("ENOENT") : undefined, status: name === "gone" ? null : 0, stdout: name === "old" ? "1.0.0\n" : "9.9.9\n", stderr: "" });
  const rows = checkRuntimes([{ name: "gone", args: [], needed_for: "a" }, { name: "old", args: [], needed_for: "b", min: [1, 1, 5] }, { name: "fine", args: [], needed_for: "c", min: [1, 1, 5] }], (n) => fake(n));
  assert.deepEqual(rows.map((r) => [r.name, r.ok]), [["gone", false], ["old", false], ["fine", true]]);
});
