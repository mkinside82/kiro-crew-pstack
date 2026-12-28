// Verifies an upstream tree listing and (for --update) derives a new lock. Anything unexpected stops the run.
import { Stop } from "../lib/errors.mjs";
import { checkPathSet } from "../lib/safe-path.mjs";

const SHA = /^[0-9a-f]{40}$/;

/** Validates raw tree entries; returns {path: {blob,size,mode}}. Rejects symlinks, submodules, unsafe paths, collisions. */
export function checkTree(entries) {
  const files = new Map();
  for (const e of entries) {
    if (e.type === "tree") continue;
    if (e.type !== "blob") throw new Stop("unsupported", `tree entry of type ${e.type} (submodule?)`, e.path);
    if (e.mode === "120000") throw new Stop("unsupported", "symlink in upstream tree", e.path);
    if (e.mode !== "100644" && e.mode !== "100755") throw new Stop("unsupported", `unexpected file mode ${e.mode}`, e.path);
    if (!SHA.test(e.blob ?? "") || !Number.isInteger(e.size) || e.size < 0) throw new Stop("network", "malformed tree entry", e.path);
    files.set(e.path, { blob: e.blob, size: e.size, mode: e.mode });
  }
  const bad = checkPathSet([...files.keys()]);
  if (bad.length) throw new Stop("unsupported", bad[0], "upstream tree");
  return files;
}

/** Regenerate mode: the live tree at lock.commit must equal lock.files exactly. */
export function compareWithLock(files, lock) {
  const lockPaths = Object.keys(lock.files);
  for (const p of lockPaths) {
    const t = files.get(p);
    if (!t) throw new Stop("validation", "file in lock is missing upstream", p);
    if (t.blob !== lock.files[p].blob || t.size !== lock.files[p].size) throw new Stop("validation", "upstream blob differs from lock", p);
  }
  for (const p of files.keys()) if (!(p in lock.files)) throw new Stop("validation", "upstream file is not in lock", p);
}

/** Classifies old lock vs new tree: added, removed, modified, renamed (same blob under a new path). */
export function diffTrees(oldFiles, newFiles) {
  const added = [], removed = [], modified = [], renamed = [];
  for (const [p, f] of Object.entries(newFiles)) {
    if (!(p in oldFiles)) added.push(p);
    else if (oldFiles[p].blob !== f.blob) modified.push(p);
  }
  for (const p of Object.keys(oldFiles)) if (!(p in newFiles)) removed.push(p);
  for (const a of [...added]) {
    const r = removed.find((p) => oldFiles[p].blob === newFiles[a].blob);
    if (r) { renamed.push({ from: r, to: a }); added.splice(added.indexOf(a), 1); removed.splice(removed.indexOf(r), 1); }
  }
  return { added: added.sort(), removed: removed.sort(), modified: modified.sort(), renamed: renamed.sort((x, y) => (x.from < y.from ? -1 : 1)) };
}
