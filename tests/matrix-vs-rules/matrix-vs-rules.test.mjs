import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { checkMatrixAgainstRules } from "../../tools/lib/matrix.mjs";

const repo = new URL("../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, repo), "utf8");
const json = (p) => JSON.parse(read(p));
const real = () => ({
  md: read("docs/compatibility-matrix.md"),
  lockFiles: Object.keys(json("upstream/lock.json").files),
  include: json("rules/include.json").entries,
  exclude: json("rules/exclude.json").exclude,
  compose: (() => { try { return json("rules/compose.json").entries; } catch { return []; } })(),
});

test("the committed matrix and rules agree", () => {
  assert.deepEqual(checkMatrixAgainstRules(real()), []);
});

test("every one of the 60 upstream skills has a matrix row", () => {
  const r = real();
  const n = new Set(r.lockFiles.map((p) => /^skills\/([^/]+)\/SKILL\.md$/.exec(p)?.[1]).filter(Boolean)).size;
  assert.equal(n, 60);
  assert.ok(!checkMatrixAgainstRules(r).some((e) => e.includes("no row")));
});

const mutate = (fn) => { const r = structuredClone(real()); fn(r); return checkMatrixAgainstRules(r); };
const has = (errs, re) => assert.ok(errs.some((e) => re.test(e)), JSON.stringify(errs));

test("detects a C5 skill that is no longer excluded", () => {
  has(mutate((r) => { r.exclude = r.exclude.filter((e) => e.path !== "skills/make-bot-ui/**"); }), /make-bot-ui: matrix class is C5 but no exclude/);
});
test("detects a C1 skill that is excluded", () => {
  has(mutate((r) => { r.exclude.push({ path: "skills/bro/**", reason: "x" }); }), /bro: .*exclude entry/);
});
test("detects a C1 skill that is only deferred", () => {
  has(mutate((r) => { r.include.find((e) => e.path === "skills/bro/**").action = "defer"; }), /bro: C1 must be generated/);
});
test("detects a class mismatch between matrix and include.json", () => {
  has(mutate((r) => { r.include.find((e) => e.path === "skills/bro/**").class = "C3"; }), /bro: matrix class C1 differs/);
});
test("detects a skill with no include entry", () => {
  has(mutate((r) => { r.include = r.include.filter((e) => e.path !== "skills/swarm/**"); }), /swarm: expected exactly one include entry, found 0/);
});
test("detects an upstream skill that the matrix does not mention", () => {
  has(mutate((r) => { r.lockFiles.push("skills/brand-new/SKILL.md"); }), /brand-new has no row/);
});
test("detects a skill generated and excluded at once", () => {
  has(mutate((r) => { r.exclude.push({ path: "skills/bro/**", reason: "x" }); }), /generated but also excluded/);
});
test("compose entries need the owner tag in the matrix row", () => {
  assert.deepEqual(mutate((r) => { r.compose = [{ id: "x", op: "append", target: "skills/poteto-mode/SKILL.md" }]; }), []);
  has(mutate((r) => { r.compose = [{ id: "y", op: "append", target: "skills/bro/SKILL.md" }]; }), /compose y: matrix row for bro lacks the \[append\]/);
});

test("a multi-skill row with mixed classes is resolved per skill", () => {
  has(mutate((r) => { r.include.find((e) => e.path === "skills/how/**").class = "C1"; }), /how: matrix class C3 differs/);
  has(mutate((r) => { r.include.find((e) => e.path === "skills/why/**").class = "C3"; }), /why: matrix class C1 differs/);
});
