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
  let roots = { skills: path.join(crewHome, "skills"), agents: path.join(home, ".kiro/agents"), prompts: path.join(home, ".kiro/prompts") };
  if (opts.project) {
    scope = "project";
    const proj = path.resolve(opts.project);
    roots = { skills: path.join(proj, ".kiro/skills"), agents: path.join(proj, ".kiro/agents"), prompts: path.join(proj, ".kiro/prompts") };
    if (!opts.stateDir) stateDir = path.join(stateDir, "projects", createHash("sha256").update(proj).digest("hex").slice(0, 12));
    // A project is usually an untrusted clone that can ship a `.kiro` symlink.
    refuseSymlinks([proj, path.join(proj, ".kiro"), roots.skills, roots.agents]);
  } else if (!existsSync(crewHome)) {
    stop(2, "crew-not-found", `Kiro Crew data home not found (set KIROCREW_HOME or use --crew-home)`, crewHome);
  }
  refuseSymlinks([stateDir, ...["backups", "staging", "user-overrides"].map((d) => path.join(stateDir, d))]);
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
    defaultSource: !opts.source,
    allowUnverifiedSource: Boolean(opts.allowUnverifiedSource),
    crewBin: opts.crewBin ?? env.KIROCREW_BIN ?? "kirocrew",
    projectDir: opts.project ? path.resolve(opts.project) : null,
  };
}

/** M3: refuse a root that exists as a symlink. Missing paths are fine. shortcut: only the named components are checked, not their ancestors (a symlinked ~/.local/share is legitimate). */
function refuseSymlinks(paths) {
  for (const p of paths) {
    let st = null;
    try { st = lstatSync(p); } catch { /* missing */ }
    if (st?.isSymbolicLink()) stop(2, "unsafe-path", "root is a symlink", p);
  }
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

/** Run `kirocrew agent validate <file>`. @returns {{status:"ok"|"unavailable"|"fail", text:string}} */
export function crewValidateAgent(ctx, abs) {
  try {
    execFileSync(ctx.crewBin, ["agent", "validate", abs], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 30000 });
    return { status: "ok", text: "" };
  } catch (e) {
    const text = `${e.stdout ?? ""}${e.stderr ?? ""}`;
    if (e.code === "ENOENT" || /unknown command|invalid choice|no such command|No such option/i.test(text)) return { status: "unavailable", text };
    return { status: "fail", text: text.trim().split("\n")[0] };
  }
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

const NAME = /^[a-z0-9][a-z0-9-]*$/;

/**
 * Where a name may live (install paths, relative to the root). Skills: `pstack/<name>/...` (upstream names, grouped
 * in one folder so Crew lists them as `pstack/<name>`). Agents: `<name>.json`, one segment.
 * `legacy` also accepts the 0.1.x layout (`pstack-<x>/...`, `pstack-<x>.json`); only manifest and backup read-back
 * pass it, so an old install can be migrated and rolled back while a release can never write that layout again.
 */
export function rootRelProblem(root, rel, { legacy = false } = {}) {
  const why = unsafePathReason(rel);
  if (why) return `unsafe path: ${why}`;
  const segs = rel.split("/");
  if (root === "prompts") return segs.length === 1 && /^[a-z][a-z0-9-]*\.md$/.test(rel) ? null : "prompt must be <name>.md";
  if (root !== "skills" && root !== "agents") return `unknown root ${root}`;
  if (legacy && segs[0].startsWith("pstack-")) {
    if (root === "skills" && segs.length < 2) return "skill file must be inside a pstack-* directory";
    if (root === "agents" && (segs.length !== 1 || !rel.endsWith(".json"))) return "agent must be pstack-<name>.json";
    return null;
  }
  if (root === "skills") {
    if (segs[0] !== "pstack" || segs.length < 3) return "skill file must be inside pstack/<name>/";
    if (!NAME.test(segs[1])) return "skill name must be lowercase letters, digits and '-'";
  } else {
    if (segs.length !== 1 || !rel.endsWith(".json")) return "agent must be <name>.json";
    if (!NAME.test(rel.slice(0, -5))) return "agent name must be lowercase letters, digits and '-'";
  }
  return null;
}

/** Skills (leaf names of every key) and agents Crew lists in this scope. Fails closed: collision checks need the real lists. */
function crewList(ctx, args, what) {
  const env = { ...process.env, HOME: ctx.home, KIROCREW_HOME: ctx.crewHome };
  try {
    return execFileSync(ctx.crewBin, args, { encoding: "utf8", timeout: 60000, stdio: ["ignore", "pipe", "pipe"], env, cwd: ctx.projectDir ?? undefined });
  } catch (e) {
    stop(2, "crew-list-unavailable", `cannot list ${what} with '${ctx.crewBin} ${args.join(" ")}' (fail closed): ${String(e.stderr || e.message).trim().split("\n")[0]}`);
  }
}
/** @returns {string[]} every skill key Crew enumerates (e.g. `pstack/why`, `imported/foo`, `learn`). */
export function crewSkillKeys(ctx) {
  const out = crewList(ctx, ["skills", "list", "--live", "--json"], "skills");
  let j;
  try { j = JSON.parse(out); } catch { stop(2, "crew-list-unavailable", "'skills list --live --json' did not print JSON (fail closed)"); }
  if (!Array.isArray(j?.live)) stop(2, "crew-list-unavailable", "'skills list --live --json' has no 'live' list (fail closed)");
  return j.live.map((s) => String(s.key));
}
/** @returns {string[]} agent names from the NAME column of `kirocrew agent list`. */
export function crewAgentNames(ctx) {
  const lines = crewList(ctx, ["agent", "list"], "agents").split("\n").filter(Boolean);
  if (!/^NAME\s/.test(lines[0] ?? "")) stop(2, "crew-list-unavailable", "'agent list' output has no NAME column (fail closed)");
  return lines.slice(1).map((l) => l.split(/\s+/)[0]);
}

/**
 * M2 (minimal trust root, ADR-0011 item 7 / ADR-0004): release.json must agree with the upstream lock that
 * sits beside the release (`<repo>/upstream/lock.json`; for an unpacked archive the same relative place).
 * A release with no lock beside it is refused unless the user passes --allow-unverified-source.
 * shortcut: this binds release.json to the lock shipped in the same tree; it does not authenticate the tree
 * itself (no signature). Upgrade: verify SHA256SUMS or a signature from the release workflow.
 */
function verifyLockBinding(ctx, release, relPath) {
  const lockPath = ctx.defaultSource ? path.join(repoRoot, "upstream/lock.json") : path.join(ctx.source, "..", "upstream/lock.json");
  let bytes;
  try {
    if (lstatSync(lockPath).isSymbolicLink()) stop(2, "unsafe-path", "upstream lock is a symlink", lockPath);
    bytes = readFileSync(lockPath);
  } catch (e) {
    if (e.stopName) throw e;
    if (ctx.allowUnverifiedSource) return;
    stop(3, "unverified-source", `no upstream/lock.json beside the release to check release.json against (use --allow-unverified-source to skip)`, relPath);
  }
  let lock;
  try { lock = JSON.parse(bytes.toString("utf8")); } catch (e) { stop(3, "validation-failure", `upstream lock is not JSON: ${e.message}`, lockPath); }
  if (release.lock_sha256 !== sha256(bytes)) stop(3, "validation-failure", "release.json lock_sha256 does not match upstream/lock.json", relPath);
  if (release.upstream.commit !== lock.commit) stop(3, "validation-failure", "release.json upstream.commit does not match upstream/lock.json", relPath);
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

  verifyLockBinding(ctx, release, relPath);
  const files = new Map(); // "<root>/<rel>" -> {root, rel, data, sha256}
  for (const key of keys) {
    let root = key.split("/")[0];
    let rel = key.slice(root.length + 1);
    // ADR-0014: attribution files ship with the install. shortcut: mapped to a plain pstack/licenses/
    // directory (no SKILL.md, so Crew does not list it) in the skills root; move under a skill if the generator prefers.
    if (root === "licenses" && rel) { root = "skills"; rel = `pstack/licenses/${rel}`; }
    else if (!RELEASE_ROOTS.includes(root) || !rel) stop(2, "unsupported-file", `release file outside skills/, agents/ and licenses/`, key);
    else if (root === "skills") rel = `pstack/${rel}`;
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

/**
 * ADR-0011 "agent file checks at install" (M1): an agent must stay inside the template's shape.
 * Only these keys, no hooks / mcpServers / toolsSettings. `tools` and `allowedTools` are explicit names:
 * read-only tools may be auto-approved; write/exec tools may be listed in `tools` (Crew asks the user)
 * but never in `allowedTools`. Anything else, including MCP tools and wildcards, is refused.
 */
const AGENT_KEYS = new Set(["name", "description", "prompt", "tools", "allowedTools", "resources"]);
const READ_TOOLS = new Set(["read", "fs_read", "grep", "glob", "code", "web_search", "web_fetch"]);
const ASK_TOOLS = new Set(["write", "fs_write", "shell", "execute_bash", "subagent", "delegate"]);

export function checkAgent(rel, data) {
  let a;
  try { a = JSON.parse(data.toString("utf8")); } catch (e) { stop(3, "validation-failure", `agent is not JSON: ${e.message}`, rel); }
  if (!a || typeof a !== "object" || Array.isArray(a)) stop(3, "validation-failure", "agent must be a JSON object", rel);
  if (a.name !== rel.replace(/\.json$/, "")) stop(3, "validation-failure", `agent name ${JSON.stringify(a.name)} does not match file name`, rel);
  for (const k of Object.keys(a)) if (!AGENT_KEYS.has(k)) stop(2, "agent-too-broad", `agent key '${k}' is outside the template (allowed: ${[...AGENT_KEYS].join(", ")})`, rel);
  for (const k of ["description", "prompt"]) if (k in a && typeof a[k] !== "string") stop(3, "validation-failure", `agent ${k} must be a string`, rel);
  for (const k of ["tools", "allowedTools"]) {
    if (!(k in a)) continue;
    const allowed = k === "tools" ? (t) => READ_TOOLS.has(t) || ASK_TOOLS.has(t) : (t) => READ_TOOLS.has(t);
    if (!Array.isArray(a[k]) || a[k].some((t) => typeof t !== "string" || !allowed(t)))
      stop(2, "agent-too-broad", `${k} must be explicit ${k === "tools" ? "known" : "read-only"} tool names (no wildcard, no MCP tools)`, rel);
  }
  if (a.allowedTools && a.tools && a.allowedTools.some((t) => !a.tools.includes(t))) stop(2, "agent-too-broad", "allowedTools lists a tool that is not in tools", rel);
  if ("resources" in a && !Array.isArray(a.resources)) stop(3, "validation-failure", "agent resources must be a list", rel);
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
  for (const root of ["skills", "agents", "prompts"]) {
    const keys = Object.keys(m.files).filter((k) => m.files[k].root === root);
    const setErrs = checkPathSet(keys);
    if (setErrs.length) stop(2, "unsafe-path", setErrs[0], ctx.manifestPath);
    for (const k of keys) {
      const bad = rootRelProblem(root, k, { legacy: true });
      if (bad) stop(2, "unsafe-path", bad, `${root}/${k}`);
    }
  }
  if (m.scope !== ctx.scope) stop(2, "scope-mismatch", `manifest scope is '${m.scope}', this run is '${ctx.scope}'`, ctx.manifestPath);
  return m;
}

export { sha256 };
