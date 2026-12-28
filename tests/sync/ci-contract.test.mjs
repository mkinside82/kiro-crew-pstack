import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { checkGenerated } from "../../tools/generate.mjs";

const repo = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
const copy = () => {
  const d = mkdtempSync(path.join(os.tmpdir(), "kcp-gen-"));
  for (const p of ["generated", "upstream", "NOTICE.md", "LICENSE-upstream-pstack"]) cpSync(path.join(repo, p), path.join(d, p), { recursive: true });
  return d;
};

test("generate --check passes on the committed repo (offline)", () => {
  const r = spawnSync(process.execPath, ["tools/generate.mjs", "--check"], { cwd: repo, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
});

for (const [name, mutate, re] of [
  ["edited generated file", (d) => writeFileSync(path.join(d, "generated/skills/pstack-bro/SKILL.md"), "x\n"), /differs from release\.json/],
  ["extra generated file", (d) => writeFileSync(path.join(d, "generated/skills/pstack-bro/extra.md"), "x\n"), /not listed/],
  ["edited root license", (d) => writeFileSync(path.join(d, "LICENSE-upstream-pstack"), "other\n"), /locked upstream license/],
  ["edited lock", (d) => writeFileSync(path.join(d, "upstream/lock.json"), `${JSON.stringify({ ...JSON.parse(require_(d)), version: "0" }, null, 2)}\n`), /lock_sha256/],
  ["stale NOTICE", (d) => writeFileSync(path.join(d, "NOTICE.md"), "old\n"), /NOTICE\.md does not name/],
]) {
  test(`generate --check fails on: ${name}`, () => {
    const d = copy();
    try { mutate(d); assert.ok(checkGenerated(d).some((e) => re.test(e)), JSON.stringify(checkGenerated(d))); } finally { rmSync(d, { recursive: true, force: true }); }
  });
}
function require_(d) { return spawnSync("cat", [path.join(d, "upstream/lock.json")], { encoding: "utf8" }).stdout; }

test("sync.mjs maps a bad SHA-like argument to a validation stop", () => {
  const r = spawnSync(process.execPath, ["tools/sync.mjs", "--bogus"], { cwd: repo, encoding: "utf8" });
  assert.equal(r.status, 3);
  assert.match(r.stderr, /STOP validation-failure/);
});
