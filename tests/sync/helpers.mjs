// Builds a throwaway repo root plus an in-memory fake upstream for sync tests. Nothing touches the network.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { existsSync, lstatSync, readdirSync } from "node:fs";
import { Stop } from "../../tools/lib/errors.mjs";
import { gitBlobSha } from "../../tools/lib/hash.mjs";

export const COMMIT_A = "a".repeat(40);
export const COMMIT_B = "b".repeat(40);

export const LICENSE = "MIT License\n\nCopyright (c) 2026 Test Author\n";
export const SKILL = (name, desc = "Do the thing.", extra = "") =>
  `---\nname: ${name}\ndescription: "${desc}"\ndisable-model-invocation: true\n${extra}---\n\n# ${name}\n\nBody text. See **other** skill.\n`;

export const BASE_FILES = () => ({
  LICENSE,
  "plugin.json": JSON.stringify({ version: "9.9.9" }),
  "README.md": "readme\n",
  "skills/alpha/SKILL.md": SKILL("alpha"),
  "skills/beta/SKILL.md": SKILL("beta", "Use for /beta now."),
  "skills/beta/references/notes.md": "Notes. See [alpha](../alpha/SKILL.md).\n",
  "skills/later/SKILL.md": SKILL("later"),
  "skills/later/scripts/run.sh": "#!/bin/sh\n",
});

export const BASE_RULES = () => ({
  substitutions: [
    { id: "slash", files: "^skills/[^/]+/SKILL\\.md$", pattern: "Use for /([a-z]+)", regex: true, replacement: "Use for $$$1", rationale: "slash command to skill name", status: "active" },
    { id: "link", files: "^skills/.*\\.md$", pattern: "\\[([a-z]+)\\]\\(\\.\\./\\1/SKILL\\.md\\)", regex: true, replacement: "[$1](../$1/SKILL.md)", rationale: "identity rewrite that keeps the rule live", status: "active" },
  ],
  exclude: [{ path: "README.md", reason: "docs" }, { path: "plugin.json", reason: "manifest" }, { path: "**/scripts/**", reason: "scripts are not shipped" }],
  denylist: [{ token: ".cursor", reason: "cursor dir" }],
  include: [
    { path: "skills/alpha/**", class: "C1", action: "generate", reason: "prose" },
    { path: "skills/beta/**", class: "C1", action: "generate", reason: "prose" },
    { path: "skills/later/**", class: "C3", action: "defer", reason: "needs rules" },
  ],
  adapter: { schema: 1, release: "0.0.1", adapter_version: "1", min_crew_version: "0.17.0", max_file_bytes: 1048576, frontmatter: { keep: ["name", "description"], drop: ["disable-model-invocation"], opt_in_marker_key: "disable-model-invocation", opt_in_prefix: "Use only when the user names {name}. " } },
});

export function makeUpstream(files, { modes = {}, types = {} } = {}) {
  const blobs = new Map();
  const entries = Object.entries(files).map(([p, c]) => {
    const buf = Buffer.isBuffer(c) ? c : Buffer.from(c, "utf8");
    const sha = gitBlobSha(buf);
    blobs.set(sha, buf);
    return { path: p, mode: modes[p] ?? "100644", type: types[p] ?? "blob", blob: sha, size: buf.length };
  });
  return { entries, blobs };
}

export function makeLock(entries, commit = COMMIT_A) {
  const sorted = [...entries].filter((e) => e.type === "blob").sort((a, b) => (a.path < b.path ? -1 : 1));
  const lic = entries.find((e) => e.path === "LICENSE");
  return {
    schema: 1, repository: "cursor/plugins", path: "pstack", commit, last_pstack_commit: "c".repeat(40), version: "1.0.0",
    license: { spdx: "MIT", file: "pstack/LICENSE", blob: lic.blob },
    files: Object.fromEntries(sorted.map((e) => [e.path, { blob: e.blob, size: e.size }])),
  };
}

export function fakeSource(trees, blobs, { last = COMMIT_B } = {}) {
  return {
    tree: (c) => { if (!trees[c]) throw new Error(`no tree ${c}`); return { entries: trees[c] }; },
    blob: (sha) => { if (!blobs.has(sha)) throw new Error(`no blob ${sha}`); return blobs.get(sha); },
    lastPathCommit: () => last,
  };
}

const wj = (root, rel, data) => { mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); writeFileSync(path.join(root, rel), `${JSON.stringify(data, null, 2)}\n`); };

/** A repo root in a temp dir wired to an in-memory upstream. The lock is built from the unmutated entries. */
export function world({ files = BASE_FILES(), rules = BASE_RULES(), upstreamOpts, mutateEntries } = {}) {
  const up = makeUpstream(files, upstreamOpts);
  const entries = mutateEntries ? mutateEntries(up.entries) : up.entries;
  const lock = makeLock(up.entries.filter((e) => e.type === "blob" || e.type === "commit"));
  const root = mkdtempSync(path.join(os.tmpdir(), "kcp-sync-test-"));
  wj(root, "upstream/lock.json", lock);
  wj(root, "rules/substitutions.json", { schema: 1, rules: rules.substitutions });
  wj(root, "rules/exclude.json", { schema: 1, exclude: rules.exclude });
  wj(root, "rules/denylist.json", { schema: 1, tokens: rules.denylist });
  wj(root, "rules/include.json", { schema: 1, entries: rules.include });
  wj(root, "adapter/adapter.json", rules.adapter);
  return { root, lock, up, source: fakeSource({ [COMMIT_A]: entries }, up.blobs), rewrite: wj, read: (rel) => readFileSync(path.join(root, rel)) };
}

export function tree(dir) {
  const out = {};
  const walk = (rel) => {
    for (const n of readdirSync(path.join(dir, rel)).sort()) {
      const r = rel ? `${rel}/${n}` : n;
      if (lstatSync(path.join(dir, r)).isDirectory()) walk(r); else out[r] = readFileSync(path.join(dir, r)).toString("base64");
    }
  };
  if (existsSync(dir)) walk("");
  return out;
}

export function stops(fn, kind, re) {
  try { fn(); } catch (e) {
    assert.ok(e instanceof Stop, `expected Stop, got ${e && e.stack}`);
    assert.equal(e.kind, kind, e.line());
    if (re) assert.match(e.line(), re);
    return e;
  }
  assert.fail("expected the run to stop");
}

