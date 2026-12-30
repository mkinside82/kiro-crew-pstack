import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../generated/skills/${p}`, import.meta.url), "utf8");

test("playbooks carry no Cursor Origin forge commands", () => {
  for (const p of ["poteto-mode/playbooks/shipping.md", "poteto-mode/playbooks/babysit.md", "poteto-mode/playbooks/autopilot-full.md", "poteto-mode/playbooks/opening-a-pr.md"]) {
    assert.doesNotMatch(read(p), /origin pr|command -v origin/);
  }
});

test("transcript steps use Crew chat history tools", () => {
  assert.match(read("poteto-mode/playbooks/session-pickup.md"), /list_sessions/);
  assert.match(read("recall/SKILL.md"), /list_sessions/);
});

test("UI proof names Crew drivers and skill authoring names crystallize", () => {
  assert.match(read("poteto-mode/playbooks/shipping.md"), /computer_\*/);
  assert.match(read("poteto-mode/playbooks/authoring-a-skill.md"), /crystallize/);
});
