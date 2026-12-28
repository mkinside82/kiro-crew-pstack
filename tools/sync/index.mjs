#!/usr/bin/env node
// Sync engine CLI (ADR-0005). Usage:
//   node tools/sync/index.mjs [--check | --dry-run | --update <40-hex-sha>] [--source gh|git:<dir>] [--report <file>]
// Default: regenerate generated/ from upstream/lock.json. Exit codes: 0 ok, 1 internal, 2 unsupported, 3 validation/drift, 4 network.
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Stop } from "../lib/errors.mjs";
import { checkPathSet, resolveInside } from "../lib/safe-path.mjs";
import { validateLock } from "../lib/validators.mjs";
import { ghSource, gitSource } from "./fetch.mjs";
import { buildGenerated } from "./generate.mjs";
import { renderReport } from "./report.mjs";
import { loadRules } from "./rules.mjs";
import { checkTree, compareWithLock, diffTrees } from "./tree.mjs";

const SHA = /^[0-9a-f]{40}$/;

function readTree(dir) {
  const out = new Map();
  if (!existsSync(dir)) return out;
  const walk = (rel) => {
    const abs = rel ? path.join(dir, rel) : dir;
    for (const name of readdirSync(abs).sort()) {
      const r = rel ? `${rel}/${name}` : name;
      const st = lstatSync(path.join(dir, r));
      if (st.isSymbolicLink()) throw new Stop("drift", "symlink in generated/", r);
      if (st.isDirectory()) walk(r);
      else if (st.isFile()) out.set(r, readFileSync(path.join(dir, r)));
      else throw new Stop("drift", "special file in generated/", r);
    }
  };
  walk("");
  return out;
}

function diffGenerated(next, disk) {
  const added = [], changed = [], removed = [];
  for (const [p, f] of next) {
    if (!disk.has(p)) added.push(p);
    else if (!disk.get(p).equals(f.bytes)) changed.push(p);
  }
  for (const p of disk.keys()) if (!next.has(p)) removed.push(p);
  return { added: added.sort(), changed: changed.sort(), removed: removed.sort() };
}
const dirty = (d) => d.added.length + d.changed.length + d.removed.length > 0;

// Repo-root attribution files (ADR-0014). Regular files only; a symlink or directory in their place is drift.
function diffRoot(root, next) {
  const changed = [];
  for (const [rel, f] of [...next].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const abs = path.join(root, rel);
    let st = null;
    try { st = lstatSync(abs); } catch { /* missing */ }
    if (!st || !st.isFile() || !readFileSync(abs).equals(f.bytes)) changed.push(rel);
  }
  return changed;
}
function writeRoot(root, next, only) {
  for (const rel of only) {
    const abs = path.join(root, rel);
    rmSync(abs, { recursive: true, force: true });
    writeFileSync(abs, next.get(rel).bytes, { flag: "wx", mode: 0o644 });
  }
}

function writeGenerated(root, next) {
  const bad = checkPathSet([...next.keys()]);
  if (bad.length) throw new Stop("unsupported", bad[0], "generated paths");
  const stage = path.join(root, `.generated-staging-${process.pid}`);
  const old = path.join(root, `.generated-old-${process.pid}`);
  const target = path.join(root, "generated");
  rmSync(stage, { recursive: true, force: true });
  mkdirSync(stage);
  try {
    for (const [rel, f] of [...next].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const abs = resolveInside(stage, rel);
      mkdirSync(path.dirname(abs), { recursive: true });
      writeFileSync(abs, f.bytes, { flag: "wx", mode: 0o644 });
    }
    if (existsSync(target)) renameSync(target, old);
    try { renameSync(stage, target); } catch (e) { if (existsSync(old)) renameSync(old, target); throw e; }
    rmSync(old, { recursive: true, force: true });
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

/**
 * @param {{root:string, source:object, mode?:"write"|"check"|"dry-run", update?:string, reportPath?:string}} o
 * @returns result object; throws Stop on any stop condition (nothing is written before all checks pass).
 */
export function runSync({ root, source, mode = "write", update, reportPath }) {
  const lockPath = path.join(root, "upstream/lock.json");
  const lockBytes = readFileSync(lockPath);
  let oldLock;
  try { oldLock = JSON.parse(lockBytes.toString("utf8")); } catch (e) { throw new Stop("validation", `invalid JSON (${e.message})`, "upstream/lock.json"); }
  const errs = validateLock(oldLock);
  if (errs.length) throw new Stop("validation", errs[0], "upstream/lock.json");
  const rules = loadRules(root);

  let lock = oldLock, newLockBytes = lockBytes, upstreamDiff = null;
  const target = update && update !== oldLock.commit ? update : oldLock.commit;
  if (!SHA.test(target)) throw new Stop("validation", "target must be a full 40-hex commit SHA", String(target));
  const files = checkTree(source.tree(target).entries);

  if (target === oldLock.commit) {
    compareWithLock(files, oldLock);
  } else {
    const licRel = oldLock.license.file.replace(/^pstack\//, "");
    const lic = files.get(licRel);
    if (!lic) throw new Stop("unsupported", "license file missing in new tree", oldLock.license.file);
    if (lic.blob !== oldLock.license.blob) throw new Stop("unsupported", "license file changed upstream: human review required (ADR-0014)", oldLock.license.file);
    const plugin = files.get("plugin.json");
    if (!plugin) throw new Stop("unsupported", "plugin.json missing in new tree", "plugin.json");
    let version;
    try { version = JSON.parse(source.blob(plugin.blob).toString("utf8")).version; } catch { /* handled below */ }
    if (typeof version !== "string" || !version) throw new Stop("unsupported", "plugin.json has no version string", "plugin.json");
    const sorted = [...files.keys()].sort();
    lock = {
      ...oldLock,
      commit: target,
      last_pstack_commit: source.lastPathCommit(target),
      version,
      license: { ...oldLock.license, blob: lic.blob },
      files: Object.fromEntries(sorted.map((p) => [p, { blob: files.get(p).blob, size: files.get(p).size }])),
    };
    newLockBytes = Buffer.from(`${JSON.stringify(lock, null, 2)}\n`, "utf8");
    upstreamDiff = diffTrees(oldLock.files, lock.files);
  }

  const build = buildGenerated({ lock, lockBytes: newLockBytes, rules, getBlob: (sha) => source.blob(sha) });
  const disk = readTree(path.join(root, "generated"));
  const genDiff = diffGenerated(build.files, disk);
  const rootDiff = diffRoot(root, build.rootFiles);
  const report = renderReport({ oldLock, lock, upstreamDiff, genDiff, build, rules });
  const lockChanged = !newLockBytes.equals(lockBytes);

  if (mode === "check") {
    if (lockChanged) throw new Stop("unsupported", "--check does not take --update", "");
    if (dirty(genDiff)) {
      const first = [...genDiff.added, ...genDiff.changed, ...genDiff.removed][0];
      throw new Stop("drift", `generated/ differs from regenerated output (+${genDiff.added.length} ~${genDiff.changed.length} -${genDiff.removed.length})`, first);
    }
    if (rootDiff.length) throw new Stop("drift", "repo-root attribution file differs from regenerated output (ADR-0014)", rootDiff[0]);
  } else if (mode === "write") {
    if (dirty(genDiff) || lockChanged) {
      writeGenerated(root, build.files);
      if (lockChanged) writeFileSync(lockPath, newLockBytes);
      writeFileSync(path.join(root, reportPath ?? "SYNC_REPORT.md"), report);
    }
    writeRoot(root, build.rootFiles, rootDiff);
  }
  return { build, genDiff, rootDiff, upstreamDiff, report, lockChanged, lock };
}

function parseArgs(argv) {
  const o = { mode: "write", source: "gh" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--check") o.mode = "check";
    else if (a === "--dry-run") o.mode = "dry-run";
    else if (a === "--update") o.update = argv[++i];
    else if (a === "--source") o.source = argv[++i];
    else if (a === "--report") o.reportPath = argv[++i];
    else throw new Stop("validation", `unknown argument ${JSON.stringify(a)}`, "");
  }
  if (o.update !== undefined && !SHA.test(o.update)) throw new Stop("validation", "--update needs a full 40-hex commit SHA", String(o.update));
  if (o.mode === "check" && o.update) throw new Stop("validation", "--check and --update are exclusive", "");
  return o;
}

export function main(argv = process.argv.slice(2)) {
  const root = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
  try {
    const o = parseArgs(argv);
    const source = o.source === "gh" ? ghSource() : o.source.startsWith("git:") ? gitSource(path.resolve(o.source.slice(4))) : (() => { throw new Stop("validation", "--source must be gh or git:<dir>", o.source); })();
    const r = runSync({ root, source, mode: o.mode, update: o.update, reportPath: o.reportPath });
    const n = r.genDiff.added.length + r.genDiff.changed.length + r.genDiff.removed.length + r.rootDiff.length;
    if (o.mode === "dry-run") process.stdout.write(r.report);
    console.log(`${o.mode === "check" ? "check ok" : o.mode === "dry-run" ? "dry-run" : "sync ok"}: ${r.build.files.size} generated files, diff vs disk +${r.genDiff.added.length} ~${r.genDiff.changed.length} -${r.genDiff.removed.length}${n === 0 && !r.lockChanged ? " (no changes)" : ""}`);
  } catch (e) {
    if (e instanceof Stop) { console.error(e.line()); process.exit(e.exit); }
    console.error(`STOP internal-error: ${e && e.stack ? e.stack.split("\n")[0] : e}`);
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
