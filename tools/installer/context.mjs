import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkPathSet, resolveInside, unsafePathReason } from "../lib/safe-path.mjs";
import { validateManifest, validateRelease } from "../lib/validators.mjs";
import { parseVersion, sha256, stop, versionLt } from "./util.mjs";

export const INSTALLER_VERSION = "0.1.0";
const repoRoot = fileURLToPath(new URL("../../", import.meta.url));

/**
 * Resolve every location the installer may touch. `--prefix` replaces HOME, the Crew home and the
 * state home as a unit and ignores HOME/KIROCREW_HOME/XDG_DATA_HOME, so a test can never reach
 * the real ~/.kiro by accident.
 */
export function makeContext(opts, env = process.env) {
  const home = path.resolve(opts.prefix ?? env.HOME ?? os.homedir());
  const crewHome = path.resolve(opts.crewHome ?? (opts.prefix ? path.join(home, ".kiro/crew") : env.KIROCREW_HOME ?? path.join(home, ".kiro/crew")));
  const dataHome = opts.prefix ? path.join(home, ".local/share") : env.XDG_DATA_HOME || path.join(home, ".local/share");
  let stateDir = path.resolve(opts.stateDir ?? path.join(dataHome, "kiro-crew-pstack"));
  let scope = "user";
  let roots = { skills: path.join(crewHome, "skills"), agents: path.join(home, ".kiro/agents") };
  if (opts.project) {
    scope = "project";
    const proj = path.resolve(opts.project);
    roots = { skills: path.join(proj, ".kiro/skills"), agents: path.join(proj, ".kiro/agents") };
    if (!opts.stateDir) stateDir = path.join(stateDir, "projects", createHash("sha256").update(proj).digest("hex").slice(0, 12));
  } else if (!existsSync(crewHome)) {
    stop(2, "crew-not-found", `Kiro Crew data home not found (set KIROCREW_HOME or use --crew-home)`, crewHome);
  }
  return {
    scope, home, crewHome, stateDir, roots: { ...roots, state: stateDir },
    manifestPath: path.join(stateDir, "manifest.json"),
    releaseCopyPath: path.join(stateDir, "release.json"),
    pendingPath: path.join(stateDir, "pending.json"),
    lockPath: path.join(stateDir, "lock"),
    backupsDir: path.join(stateDir, "backups"),
    stagingDir: path.join(stateDir, "staging"),
    overridesDir: path.join(stateDir, "user-overrides"),
    source: path.resolve(opts.source ?? path.join(repoRoot, "generated")),
    crewBin: opts.crewBin ?? env.KIROCREW_BIN ?? "kirocrew",
  };
}

export function checkNode() {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 20) stop(2, "node-version", `Node >= 20 required, found ${process.versions.node}`);
}

/** @returns {number[]|null} Crew version or null when it cannot be read. */
export function crewVersion(ctx) {
  try {
    const out = execFileSync(ctx.crewBin, ["--version"], { encoding: "utf8", timeout: 15000, stdio: ["ignore", "pipe", "pipe"] });
    return parseVersion(out);
  } catch { return null; }
}

export function requireCrewVersion(ctx, minText) {
  const min = parseVersion(minText);
  if (!min) stop(3, "validation-failure", `min_crew_version is not a version: ${minText}`, "release.json");
  const have = crewVersion(ctx);
  if (!have) stop(2, "crew-version-unreadable", `cannot read '${ctx.crewBin} --version' (fail closed)`);
  if (versionLt(have, min)) stop(2, "crew-too-old", `Kiro Crew ${have.join(".")} is below required ${minText}`);
}

/** Top-level directory of a release path -> root name; anything else is refused. */
const RELEASE_ROOTS = ["skills", "agents"];

/**
 * Where a name may live. Skills: `pstack-<x>/...`. Agents: `pstack-<x>.json`, one segment.
 * Applies to both release and manifest read-back.
 */
export function rootRelProblem(root, rel) {
  const why = unsafePathReason(rel);
  if (why) return `unsafe path: ${why}`;
  const segs = rel.split("/");
  if (!segs[0].startsWith("pstack-")) return "name must start with 'pstack-'";
  if (root === "skills" && segs.length < 2) return "skill file must be inside a pstack-* directory";
  if (root === "agents" && (segs.length !== 1 || !rel.endsWith(".json"))) return "agent must be pstack-<name>.json";
  if (root !== "skills" && root !== "agents") return `unknown root ${root}`;
  return null;
}

/** Read and fully verify a release directory. Returns files with bytes. Throws Stop before any write elsewhere. */
export function loadRelease(ctx) {
  const relPath = path.join(ctx.source, "release.json");
  let release;
  try { release = JSON.parse(readFileSync(relPath, "utf8")); }
  catch (e) { stop(3, "validation-failure", `cannot read release.json: ${e.message}`, relPath); }
  const errs = validateRelease(release);
  if (errs.length) stop(3, "validation-failure", errs[0], relPath);
  const keys = Object.keys(release.files);
  const setErrs = checkPathSet(keys);
  if (setErrs.length) stop(2, "unsafe-path", setErrs[0], relPath);

  const files = new Map(); // "<root>/<rel>" -> {root, rel, data, sha256}
  for (const key of keys) {
    let root = key.split("/")[0];
    let rel = key.slice(root.length + 1);
    // ADR-0014: attribution files ship with the install. shortcut: mapped to a plain pstack-licenses/
    // directory (no SKILL.md) in the skills root; move under a skill if the generator prefers.
    if (root === "licenses" && rel) { root = "skills"; rel = `pstack-licenses/${rel}`; }
    else if (!RELEASE_ROOTS.includes(root) || !rel) stop(2, "unsupported-file", `release file outside skills/, agents/ and licenses/`, key);
    const bad = rootRelProblem(root, rel);
    if (bad) stop(2, "unsafe-path", bad, key);
    let abs;
    try { abs = resolveInside(ctx.source, key); } catch (e) { stop(2, "unsafe-path", e.message, key); }
    let st;
    try { st = lstatSync(abs); } catch { stop(3, "validation-failure", "listed in release.json but missing", key); }
    if (!st.isFile()) stop(2, "unsafe-path", "not a regular file", key);
    const data = readFileSync(abs);
    const meta = release.files[key];
    if (data.length !== meta.size) stop(3, "validation-failure", `size mismatch (${data.length} != ${meta.size})`, key);
    if (sha256(data) !== meta.sha256) stop(3, "validation-failure", "sha256 mismatch", key);
    if (root === "agents") checkAgent(rel, data);
    if (files.has(`${root}/${rel}`)) stop(2, "unsafe-path", "two release files map to the same install path", key);
    files.set(`${root}/${rel}`, { root, rel, data, sha256: meta.sha256 });
  }
  return { release, files };
}

/** ADR-0011 "agent file checks at install": reject broad allowedTools and resources leaving the project. */
function checkAgent(rel, data) {
  let a;
  try { a = JSON.parse(data.toString("utf8")); } catch (e) { stop(3, "validation-failure", `agent is not JSON: ${e.message}`, rel); }
  if (!a || typeof a !== "object" || Array.isArray(a)) stop(3, "validation-failure", "agent must be a JSON object", rel);
  if (a.name !== rel.replace(/\.json$/, "")) stop(3, "validation-failure", `agent name ${JSON.stringify(a.name)} does not match file name`, rel);
  if ("allowedTools" in a) {
    if (!Array.isArray(a.allowedTools) || a.allowedTools.some((t) => typeof t !== "string" || t.includes("*")))
      stop(2, "agent-too-broad", "allowedTools must be a list of explicit tool names (no wildcard)", rel);
  }
  for (const r of a.resources ?? []) {
    const p = typeof r === "string" ? r.replace(/^file:\/\//, "") : "";
    if (!p || p.startsWith("/") || p.startsWith("~") || /^[A-Za-z]:/.test(p) || p.split(/[\\/]/).includes(".."))
      stop(2, "agent-too-broad", `resources entry leaves the project: ${JSON.stringify(r)}`, rel);
  }
}

/** Read manifest.json (or null). Verifies schema and every path before anyone uses it. */
export function loadManifest(ctx) {
  let text;
  try { text = readFileSync(ctx.manifestPath, "utf8"); } catch (e) { if (e.code === "ENOENT") return null; throw e; }
  let m;
  try { m = JSON.parse(text); } catch (e) { stop(3, "validation-failure", `manifest is not JSON: ${e.message}`, ctx.manifestPath); }
  const errs = validateManifest(m);
  if (errs.length) stop(3, "validation-failure", errs[0], ctx.manifestPath);
  for (const root of ["skills", "agents"]) {
    const keys = Object.keys(m.files).filter((k) => m.files[k].root === root);
    const setErrs = checkPathSet(keys);
    if (setErrs.length) stop(2, "unsafe-path", setErrs[0], ctx.manifestPath);
    for (const k of keys) {
      const bad = rootRelProblem(root, k);
      if (bad) stop(2, "unsafe-path", bad, `${root}/${k}`);
    }
  }
  if (m.scope !== ctx.scope) stop(2, "scope-mismatch", `manifest scope is '${m.scope}', this run is '${ctx.scope}'`, ctx.manifestPath);
  return m;
}

export { sha256 };
