import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { unsafePathReason, checkPathSet, resolveInside } from "../tools/lib/safe-path.mjs";

test("unsafePathReason rejects traversal, absolute, backslash, NUL, empty segments, non-NFC", () => {
  for (const p of ["", "..", "a/../b", "/etc/passwd", "C:/x", "a\\b", "a\0b", "a//b", "a/", "./a", "e\u0301"]) {
    assert.ok(unsafePathReason(p), `should reject ${JSON.stringify(p)}`);
  }
  for (const p of ["a", "skills/pstack-how/SKILL.md", "a.b/c-d_e"]) assert.equal(unsafePathReason(p), null);
});

test("checkPathSet reports case collisions", () => {
  assert.equal(checkPathSet(["a/B.md", "a/b.md"]).length, 1);
  assert.deepEqual(checkPathSet(["a", "b"]), []);
});

test("resolveInside refuses symlinked components and leaves, allows missing targets", () => {
  const root = mkdtempSync(path.join(tmpdir(), "sp-"));
  const outside = mkdtempSync(path.join(tmpdir(), "out-"));
  try {
    mkdirSync(path.join(root, "real"));
    symlinkSync(outside, path.join(root, "link"));
    writeFileSync(path.join(outside, "f"), "x");
    symlinkSync(path.join(outside, "f"), path.join(root, "real", "leaf"));
    assert.throws(() => resolveInside(root, "link/f"), /symlink refused/);
    assert.throws(() => resolveInside(root, "real/leaf"), /symlink refused/);
    assert.throws(() => resolveInside(root, "../x"), /unsafe path/);
    assert.equal(resolveInside(root, "real/new.txt"), path.join(path.resolve(root), "real", "new.txt"));
  } finally { rmSync(root, { recursive: true }); rmSync(outside, { recursive: true }); }
});
