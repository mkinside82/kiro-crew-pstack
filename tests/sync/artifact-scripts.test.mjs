// Exercises the sync.yml artifact scripts (.github/scripts) against throwaway git repos.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scripts = path.resolve(fileURLToPath(new URL("../../.github/scripts", import.meta.url)));
const sh = (cwd, file, ...args) => spawnSync("bash", [path.join(scripts, file), ...args], { cwd, encoding: "utf8", env: { ...process.env, GITHUB_OUTPUT: path.join(cwd, "..", `gh-out-${path.basename(cwd)}`) } });
const git = (cwd, ...a) => { const r = spawnSync("git", a, { cwd, encoding: "utf8" }); assert.equal(r.status, 0, r.stderr); };
const put = (root, rel, text = "x\n") => { mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); writeFileSync(path.join(root, rel), text); };

function repo() {
  const d = mkdtempSync(path.join(os.tmpdir(), "kcp-art-"));
  for (const f of ["generated/skills/a/SKILL.md", "generated/skills/b/SKILL.md", "NOTICE.md", "upstream/lock.json", "README.md"]) put(d, f, `${f}\n`);
  git(d, "init", "-q"); git(d, "add", "-A");
  git(d, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "base");
  return d;
}
const changed = (d) => readFileSync(path.join(d, "..", `gh-out-${path.basename(d)}`), "utf8").trim();
const cleanup = (...ds) => ds.forEach((d) => rmSync(d, { recursive: true, force: true }));

for (const where of ["inside", "outside"]) {
  test(`no changes: the collector does not report its own artifact dir (${where} the repo)`, () => {
    const d = repo();
    const out = where === "inside" ? "artifact" : path.join(os.tmpdir(), `kcp-out-${process.pid}`);
    try {
      const r = sh(d, "collect-artifact.sh", out);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.equal(changed(d), "changed=false");
    } finally { cleanup(d, ...(where === "outside" ? [out] : [])); }
  });
}

test("modify + add + delete: collected, verified, and re-applied on a clean checkout", () => {
  const d = repo(); const e = repo();
  try {
    put(d, "generated/skills/a/SKILL.md", "changed\n");
    put(d, "generated/skills/c/SKILL.md", "new\n");
    rmSync(path.join(d, "generated/skills/b/SKILL.md"));
    const r = sh(d, "collect-artifact.sh", "artifact");
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(changed(d), "changed=true");
    assert.equal(readFileSync(path.join(d, "artifact/deleted.txt"), "utf8"), "generated/skills/b/SKILL.md\n");
    assert.equal(existsSync(path.join(d, "artifact/files/generated/skills/b/SKILL.md")), false);
    assert.equal(sh(e, "verify-artifact.sh", path.join(d, "artifact")).status, 0);
    const a = sh(e, "apply-artifact.sh", path.join(d, "artifact"));
    assert.equal(a.status, 0, a.stderr);
    assert.equal(readFileSync(path.join(e, "generated/skills/a/SKILL.md"), "utf8"), "changed\n");
    assert.equal(readFileSync(path.join(e, "generated/skills/c/SKILL.md"), "utf8"), "new\n");
    assert.equal(existsSync(path.join(e, "generated/skills/b/SKILL.md")), false);
  } finally { cleanup(d, e); }
});

test("deletion only: deleted.txt alone is a valid artifact", () => {
  const d = repo();
  try {
    rmSync(path.join(d, "generated/skills/b/SKILL.md"));
    assert.equal(sh(d, "collect-artifact.sh", "artifact").status, 0);
    assert.equal(changed(d), "changed=true");
  } finally { cleanup(d); }
});

test("a stray file outside the allowlist fails collection", () => {
  const d = repo();
  try {
    put(d, "stray.txt");
    const r = sh(d, "collect-artifact.sh", "artifact");
    assert.notEqual(r.status, 0);
    assert.match(r.stdout, /path not allowed: stray\.txt/);
  } finally { cleanup(d); }
});

function artifact(d, { deleted = [], files = {}, link } = {}) {
  const a = path.join(d, "art");
  mkdirSync(path.join(a, "files"), { recursive: true });
  put(a, "pr-body.md", "body\n");
  writeFileSync(path.join(a, "deleted.txt"), deleted.map((l) => `${l}\n`).join(""));
  for (const [k, v] of Object.entries(files)) put(a, `files/${k}`, v);
  if (link) symlinkSync("/etc/passwd", path.join(a, "files", link));
  return a;
}
for (const [name, opts, re] of [
  ["deleted.txt entry under .github/", { deleted: [".github/workflows/sync.yml"] }, /path not allowed/],
  ["deleted.txt entry under tools/", { deleted: ["tools/sync.mjs"] }, /path not allowed/],
  ["deleted.txt traversal", { deleted: ["generated/../README.md"] }, /unsafe path segment|path not allowed/],
  ["deleted.txt absolute path", { deleted: ["/etc/passwd"] }, /path not allowed/],
  ["deleted.txt allowed entry mixed with a bad one", { deleted: ["generated/skills/b/SKILL.md", "README.md"] }, /path not allowed: README\.md/],
  ["symlink under files/", { files: { "generated/ok.md": "x" }, link: "generated/evil" }, /non-regular entry/],
  ["file outside allowlist", { files: { "README.md": "x" } }, /path not allowed: README\.md/],
]) {
  test(`verify rejects: ${name}`, () => {
    const d = repo();
    try {
      const r = sh(d, "verify-artifact.sh", artifact(d, opts));
      assert.notEqual(r.status, 0, r.stdout);
      assert.match(r.stdout, re);
    } finally { cleanup(d); }
  });
}

test("apply refuses to delete through a symlinked directory", () => {
  const d = repo();
  try {
    rmSync(path.join(d, "generated/skills/a"), { recursive: true });
    symlinkSync(os.tmpdir(), path.join(d, "generated/skills/a"));
    const a = artifact(d, { deleted: ["generated/skills/a/SKILL.md"] });
    const r = sh(d, "apply-artifact.sh", a);
    assert.notEqual(r.status, 0);
    assert.match(r.stdout + r.stderr, /symlink in target path/);
  } finally { cleanup(d); }
});
