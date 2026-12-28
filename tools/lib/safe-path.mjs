import { lstatSync } from "node:fs";
import path from "node:path";

/**
 * Pure check for a path string read from untrusted data (lock, release.json, manifest).
 * Accepts only a relative POSIX path of normal segments.
 * @returns {string|null} reason for rejection, or null when the path is acceptable.
 */
export function unsafePathReason(p) {
  if (typeof p !== "string" || p.length === 0) return "empty or not a string";
  if (p.includes("\0")) return "NUL byte";
  if (p.includes("\\")) return "backslash";
  if (p.startsWith("/") || /^[A-Za-z]:/.test(p)) return "absolute path";
  if (p !== p.normalize("NFC")) return "not NFC-normalized";
  for (const seg of p.split("/")) {
    if (seg === "") return "empty segment";
    if (seg === "." || seg === "..") return `segment '${seg}'`;
  }
  return null;
}

/** Case/Unicode-insensitive collision key (NFC + lower case). */
export const collisionKey = (p) => p.normalize("NFC").toLowerCase();

/** @returns {string[]} problems: unsafe paths and case/Unicode collisions. */
export function checkPathSet(paths) {
  const errs = [];
  const seen = new Map();
  for (const p of paths) {
    const why = unsafePathReason(p);
    if (why) { errs.push(`unsafe path ${JSON.stringify(p)}: ${why}`); continue; }
    const k = collisionKey(p);
    if (seen.has(k) && seen.get(k) !== p) errs.push(`case/Unicode collision: ${JSON.stringify(seen.get(k))} vs ${JSON.stringify(p)}`);
    seen.set(k, p);
  }
  return errs;
}

/**
 * Resolve rel inside root and refuse symlinks in any existing component (including the leaf).
 * Throws on violation. Does not require the target to exist.
 * @returns {string} absolute path inside root.
 */
export function resolveInside(root, rel) {
  const why = unsafePathReason(rel);
  if (why) throw new Error(`unsafe path ${JSON.stringify(rel)}: ${why}`);
  const abs = path.resolve(root, rel);
  const back = path.relative(path.resolve(root), abs);
  if (back.startsWith("..") || path.isAbsolute(back)) throw new Error(`path escapes root: ${rel}`);
  let cur = path.resolve(root);
  for (const seg of rel.split("/")) {
    cur = path.join(cur, seg);
    let st;
    try { st = lstatSync(cur); } catch (e) { if (e.code === "ENOENT") break; throw e; }
    if (st.isSymbolicLink()) throw new Error(`symlink refused: ${rel}`);
  }
  return abs;
}
