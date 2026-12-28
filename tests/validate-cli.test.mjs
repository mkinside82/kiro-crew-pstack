import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

test("npm run validate passes on the committed repo (exit 0)", () => {
  const r = spawnSync(process.execPath, ["tools/validate.mjs"], { encoding: "utf8", cwd: new URL("..", import.meta.url) });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /ok upstream\/lock\.json/);
});
