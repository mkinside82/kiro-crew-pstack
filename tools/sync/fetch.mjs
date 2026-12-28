// Read-only upstream access. Upstream bytes are untrusted data: they are only read, hashed and written as text.
// A source is { tree(commit) -> {entries:[{path,mode,type,blob,size}]}, blob(sha) -> Buffer, lastPathCommit(commit) -> sha }.
// Entries are relative to pstack/. Network or tool failures throw Stop("network").
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { Stop } from "../lib/errors.mjs";
import { gitBlobSha } from "../lib/hash.mjs";

const REPO = "cursor/plugins";
const SHA = /^[0-9a-f]{40}$/;
const MAX_BYTES = 64 * 1024 * 1024;

function run(cmd, args, opts = {}) {
  try {
    return execFileSync(cmd, args, { maxBuffer: MAX_BYTES, stdio: ["ignore", "pipe", "pipe"], ...opts });
  } catch (e) {
    const msg = String(e.stderr ?? e.message).trim().split("\n")[0].slice(0, 200);
    throw new Stop("network", `${cmd} failed: ${msg}`, args.slice(0, 3).join(" "));
  }
}

function ghJson(endpoint) {
  const out = run("gh", ["api", endpoint]);
  try { return JSON.parse(out.toString("utf8")); } catch { throw new Stop("network", "unexpected non-JSON API response", endpoint); }
}

function cached(cacheDir, sha, fetchBytes) {
  const file = path.join(cacheDir, sha);
  if (existsSync(file)) {
    const b = readFileSync(file);
    if (gitBlobSha(b) === sha) return b;
  }
  const b = fetchBytes();
  if (gitBlobSha(b) !== sha) throw new Stop("validation", "blob hash mismatch on download", sha);
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(file, b);
  return b;
}

export function ghSource({ cacheDir = path.join(os.tmpdir(), "kcp-sync-blobs") } = {}) {
  return {
    tree(commit) {
      if (!SHA.test(commit)) throw new Stop("validation", "commit must be a full 40-hex SHA", commit);
      const root = ghJson(`repos/${REPO}/git/trees/${commit}`);
      const sub = (root.tree ?? []).find((e) => e.path === "pstack" && e.type === "tree");
      if (!sub) throw new Stop("network", "pstack/ not found at commit", commit);
      const t = ghJson(`repos/${REPO}/git/trees/${sub.sha}?recursive=1`);
      if (t.truncated !== false || !Array.isArray(t.tree)) throw new Stop("network", "tree listing truncated or malformed", commit);
      return { entries: t.tree.map((e) => ({ path: e.path, mode: e.mode, type: e.type, blob: e.sha, size: e.size })) };
    },
    blob(sha) {
      return cached(cacheDir, sha, () => run("gh", ["api", "-H", "Accept: application/vnd.github.raw+json", `repos/${REPO}/git/blobs/${sha}`]));
    },
    lastPathCommit(commit) {
      const r = ghJson(`repos/${REPO}/commits?path=pstack&sha=${commit}&per_page=1`);
      if (!Array.isArray(r) || !r[0] || !SHA.test(r[0].sha ?? "")) throw new Stop("network", "unexpected commits response", commit);
      return r[0].sha;
    },
  };
}

/** Local clone of cursor/plugins (read-only git plumbing; nothing from it is executed). */
export function gitSource(dir) {
  const git = (...a) => run("git", ["-C", dir, ...a]);
  return {
    tree(commit) {
      if (!SHA.test(commit)) throw new Stop("validation", "commit must be a full 40-hex SHA", commit);
      const out = git("ls-tree", "-r", "-l", "-z", `${commit}:pstack`).toString("utf8");
      const entries = out.split("\0").filter(Boolean).map((rec) => {
        const m = /^(\d{6}) (\w+) ([0-9a-f]{40})\s+(-|\d+)\t(.*)$/su.exec(rec);
        if (!m) throw new Stop("network", "unparseable ls-tree record", rec.slice(0, 80));
        return { path: m[5], mode: m[1], type: m[2], blob: m[3], size: m[4] === "-" ? undefined : Number(m[4]) };
      });
      return { entries };
    },
    blob: (sha) => git("cat-file", "blob", sha),
    lastPathCommit: (commit) => git("log", "-1", "--format=%H", commit, "--", "pstack").toString("utf8").trim(),
  };
}
