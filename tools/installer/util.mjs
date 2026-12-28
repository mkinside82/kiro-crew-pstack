import { createHash, randomBytes } from "node:crypto";
import { lstatSync, readFileSync, readdirSync, rmdirSync } from "node:fs";
import path from "node:path";

/** Fail-closed stop. Printed as `STOP <name>: <reason> [<where>]` (ADR-0005 format). */
export class Stop extends Error {
  constructor(code, name, reason, where) {
    super(reason);
    this.code = code; this.stopName = name; this.where = where;
  }
}
export const stop = (code, name, reason, where) => { throw new Stop(code, name, reason, where); };

export const EXIT = { ok: 0, internal: 1, unsafe: 2, validation: 3, unresolved: 5 };

export const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
export const newRunId = () => `${new Date().toISOString().replace(/[-:.]/g, "")}-${randomBytes(3).toString("hex")}`;

/** @returns {{kind:'none'|'file'|'symlink'|'other', sha?:string}} */
export function readDisk(abs) {
  let st;
  try { st = lstatSync(abs); } catch (e) { if (e.code === "ENOENT") return { kind: "none" }; throw e; }
  if (st.isSymbolicLink()) return { kind: "symlink" };
  if (!st.isFile()) return { kind: "other" };
  return { kind: "file", sha: sha256(readFileSync(abs)) };
}

/** Dotted numeric version -> [major, minor, patch] or null. */
export function parseVersion(text) {
  const m = /(\d+)\.(\d+)(?:\.(\d+))?/.exec(String(text));
  return m ? [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)] : null;
}
export function versionLt(a, b) {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] < b[i];
  return false;
}

/** Remove empty directories from `abs`'s parent up to (not including) `rootAbs`. */
export function pruneEmptyParents(abs, rootAbs) {
  let dir = path.dirname(abs);
  const root = path.resolve(rootAbs);
  while (path.resolve(dir) !== root && path.resolve(dir).startsWith(root + path.sep)) {
    try { if (readdirSync(dir).length) return; rmdirSync(dir); } catch { return; }
    dir = path.dirname(dir);
  }
}

export const stableJson = (o) => JSON.stringify(sortKeys(o), null, 2) + "\n";
function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object") return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])]));
  return v;
}
