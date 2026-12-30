import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const STEER = "~/.kiro/steering/pstack/models.md";

test("setup-pstack is generated for Crew and names no Cursor model mechanism", () => {
  assert.ok(existsSync(new URL("../generated/skills/setup-pstack/SKILL.md", import.meta.url)));
  const t = read("generated/skills/setup-pstack/SKILL.md");
  assert.ok(t.includes(STEER) && t.includes("kirocrew models --json") && t.includes("ask_question"));
  assert.doesNotMatch(t, /\.cursor|\.mdc|AskQuestion|-fast\b|claude-opus-5-5/);
});

test("role-model skills read the steering file", () => {
  for (const s of ["poteto-mode", "arena", "swarm", "interrogate"]) {
    assert.ok(read(`generated/skills/${s}/SKILL.md`).includes(STEER), s);
  }
});

test("setup-pstack lists every upstream role", () => {
  const t = read("adapter/port-only/setup-pstack.md");
  for (const r of ["feature, refactoring", "bug-fix", "perf-issue", "hillclimb", "judgment and prose", "arena runners", "arena cross-judge pool", "swarm workers", "interrogate reviewers"]) {
    assert.ok(t.includes(`${r}:`), r);
  }
});
