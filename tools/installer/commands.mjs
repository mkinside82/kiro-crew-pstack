import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { resolveInside } from "../lib/safe-path.mjs";
import {
  INSTALLER_VERSION, checkNode, crewAgentNames, crewSkillKeys, crewValidateAgent, crewVersion, loadManifest, loadRelease, requireCrewVersion,
} from "./context.mjs";
import { addGeneratedFiles, commandSkills, RESERVED_SLASH } from "./generated-files.mjs";
import { execute, listRuns, pendingRun, readRun, undoRun, withLock } from "./engine.mjs";
import { EXIT, readDisk, sha256, stableJson, stop } from "./util.mjs";

const NEW_SUFFIX = ".pstack-new";
const fileOps = (list) => list; // readability only

/* ---------- inspection (status, doctor, uninstall) ---------- */

/** Where Crew might have moved a skill/agent (shape is a guess, ADR-0011 open item). */
function archivedAt(ctx, root, rel) {
  const segs = rel.split("/");
  const top = root === "skills" && segs[0] === "pstack" ? segs[1] : segs[0]; // skill directory name (0.1.x installs used pstack-<name>)
  const base = ctx.roots[root];
  const cands = root === "skills"
    ? [`.${top}.superseded`, `.${top}.user-backup`, `auto/${top}`, `archive/${top}`, `auto/archive/${top}`, `auto/.archive/${top}`]
    : [];
  for (const c of cands) if (existsSync(path.join(base, c))) return path.join(base, c);
  if (root === "agents") {
    try { const hit = readdirSync(base).find((f) => f.startsWith(`${top}.bak`)); if (hit) return path.join(base, hit); } catch {}
  }
  return null;
}

function walk(dir, prefix = "") {
  let out = [];
  let ents;
  try { ents = readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of ents) {
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory() && !e.isSymbolicLink()) out = out.concat(walk(path.join(dir, e.name), rel));
    else out.push(rel);
  }
  return out;
}

/** State of every manifest file plus extras and `.pstack-new` leftovers. Never writes. */
export function inspect(ctx, manifest) {
  const files = manifest?.files ?? {};
  const res = { ok: [], modified: [], missing: [], archived: [], extra: [], pendingNew: [] };
  for (const [rel, meta] of Object.entries(files)) {
    let abs;
    try { abs = resolveInside(ctx.roots[meta.root], rel); } catch (e) { res.modified.push(`${meta.root}/${rel} (${e.message})`); continue; }
    const d = readDisk(abs);
    const id = `${meta.root}/${rel}`;
    if (d.kind === "none") (archivedAt(ctx, meta.root, rel) ? res.archived : res.missing).push(id);
    else if (d.kind !== "file" || d.sha !== meta.sha256) res.modified.push(id);
    else res.ok.push(id);
  }
  const listed = new Set(Object.keys(files));
  // Ours by location: everything under skills/pstack/, anything pstack-* (0.1.x layout), and our own leftovers
  // (`*.pstack-new`, `.*.pstack-tmp-*`) next to a managed agent. Other files in the agents folder are the user's.
  const mine = (root, r) => r.startsWith("pstack/") || r.startsWith("pstack-")
    || (root === "agents" && (r.endsWith(NEW_SUFFIX) || r.includes(".pstack-tmp-")) && !r.includes("/"));
  for (const root of ["skills", "agents"]) {
    for (const rel of walk(ctx.roots[root]).filter((r) => mine(root, r))) {
      if (rel.endsWith(NEW_SUFFIX)) { res.pendingNew.push(`${root}/${rel}`); continue; }
      if (rel.includes(".pstack-tmp-")) { res.extra.push(`${root}/${rel} (temporary file of an interrupted run)`); continue; }
      if (!(listed.has(rel) && files[rel].root === root)) res.extra.push(`${root}/${rel}`);
    }
  }
  return res;
}

const counts = (r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.length]));

/* ---------- shared plumbing ---------- */

function manifestOps(ctx, manifest, release) {
  const ops = [{ root: "state", rel: "manifest.json", action: "write", data: Buffer.from(stableJson(manifest)), mode: 0o644 }];
  if (release) ops.unshift({ root: "state", rel: "release.json", action: "write", data: Buffer.from(stableJson(release)), mode: 0o644 });
  return ops;
}

const order = (ops) => {
  const rank = { skills: 0, prompts: 1, agents: 2, state: 3 };
  // stable sort: skills set, agents set, state files; manifest.json is always the very last op
  return ops.map((o, i) => [o, i]).sort((a, b) => (rank[a[0].root] - rank[b[0].root]) || (a[0].rel === "manifest.json") - (b[0].rel === "manifest.json") || a[1] - b[1]).map((x) => x[0]);
};

function describe(ops, log) {
  for (const o of ops) log(`  ${o.action === "write" ? "write " : "delete"} ${o.root}/${o.rel}`);
}

/* ---------- install / update ---------- */

function plan(ctx, { release, files }, manifest) {
  const cur = manifest?.files ?? {};
  const ops = []; const newFiles = {}; const report = { new: [], updated: [], restored: [], unchanged: [], adopted: [], keptLocal: [], removed: [], conflicts: [], pendingNew: [], modifiedLeft: [], archived: [] };
  const desiredKeys = new Set();
  for (const f of files.values()) {
    desiredKeys.add(f.rel);
    const id = `${f.root}/${f.rel}`;
    const abs = (() => { try { return resolveInside(ctx.roots[f.root], f.rel); } catch (e) { stop(2, "unsafe-path", e.message, id); } })();
    const d = readDisk(abs);
    const rec = cur[f.rel]?.root === f.root ? cur[f.rel] : null;
    const entry = { root: f.root, sha256: f.sha256, mode: "0444" };
    const write = () => ops.push({ root: f.root, rel: f.rel, action: "write", data: f.data, mode: 0o444 });
    if (d.kind === "symlink" || d.kind === "other") { report.conflicts.push(`${id} (exists and is a ${d.kind})`); continue; }
    if (!rec) {
      if (d.kind === "file") { report.conflicts.push(`${id} (exists and is not managed by pstack)`); continue; }
      write(); report.new.push(id); newFiles[f.rel] = entry; continue;
    }
    if (d.kind === "none") {
      if (archivedAt(ctx, f.root, f.rel)) { report.archived.push(id); newFiles[f.rel] = rec; continue; }
      write(); report.restored.push(id); newFiles[f.rel] = entry; continue;
    }
    if (d.sha === rec.sha256) {
      if (rec.sha256 === f.sha256) { report.unchanged.push(id); newFiles[f.rel] = entry; }
      else { write(); report.updated.push(id); newFiles[f.rel] = entry; }
    } else if (d.sha === f.sha256) { report.adopted.push(id); newFiles[f.rel] = entry; }
    else if (rec.sha256 === f.sha256) {
      // Same content as the last install, but another tool changed the file (for example hooks added to an agent): keep it, do not stage a copy.
      report.keptLocal.push(`${id} (locally modified by another tool, kept)`); newFiles[f.rel] = { ...rec, kept_local: true };
      const stale = readDisk(resolveInside(ctx.roots[f.root], f.rel + NEW_SUFFIX));
      if (stale.kind === "file" && stale.sha === f.sha256) ops.push({ root: f.root, rel: f.rel + NEW_SUFFIX, action: "delete" });
    } else {
      ops.push({ root: f.root, rel: f.rel + NEW_SUFFIX, action: "write", data: f.data, mode: 0o444 });
      report.pendingNew.push(id); newFiles[f.rel] = rec;
    }
  }
  for (const [rel, meta] of Object.entries(cur)) {
    if (desiredKeys.has(rel)) continue;
    const id = `${meta.root}/${rel}`;
    const d = readDisk(resolveInside(ctx.roots[meta.root], rel));
    if (d.kind === "none") report.removed.push(`${id} (already gone)`);
    else if (d.kind === "file" && d.sha === meta.sha256) { ops.push({ root: meta.root, rel, action: "delete" }); report.removed.push(id); }
    else { report.modifiedLeft.push(id); newFiles[rel] = meta; }
  }
  const next = {
    schema: 1, installer_version: INSTALLER_VERSION, release: release.release,
    upstream_commit: release.upstream.commit, last_pstack_commit: release.upstream.last_pstack_commit,
    scope: ctx.scope, files: newFiles,
  };
  if (manifest?.pinned) next.pinned = manifest.pinned;
  return { ops, next, report };
}

function printReport(report, log) {
  for (const [k, v] of Object.entries(report)) if (v.length) { log(`${k}: ${v.length}`); for (const x of v) log(`  ${x}`); }
}

/**
 * Names must stay unique: Crew resolves `$<name>` by the last path segment of a skill key and ignores the name
 * when two skills share it. Lists every skill (any location Crew enumerates) or agent that already uses a name
 * this release would install and that this installer does not own. Reads only.
 */
function nameConflicts(ctx, { files }, manifest) {
  const own = Object.entries(manifest?.files ?? {});
  const ownSkillKeys = new Set(own.filter(([r, m]) => m.root === "skills" && r.endsWith("/SKILL.md")).map(([r]) => path.posix.dirname(r)));
  const ownAgents = new Set(own.filter(([, m]) => m.root === "agents").map(([r]) => r.replace(/\.json$/, "")));
  const skillNames = new Set(), agentNames = new Set();
  for (const f of files.values()) {
    if (f.root === "skills" && f.rel.endsWith("/SKILL.md")) skillNames.add(f.rel.split("/")[1]);
    if (f.root === "agents") agentNames.add(f.rel.replace(/\.json$/, ""));
  }
  const out = [];
  for (const key of crewSkillKeys(ctx)) {
    const leaf = key.split("/").pop();
    if (!ownSkillKeys.has(key) && skillNames.has(leaf.toLowerCase())) out.push(`skill name '${leaf.toLowerCase()}' is already used by the skill '${key}'`);
  }
  for (const a of crewAgentNames(ctx)) if (!ownAgents.has(a) && agentNames.has(a)) out.push(`agent name '${a}' is already used by an existing agent`);
  return out;
}

function applyRelease(ctx, cmd, opts, log) {
  const rel = loadRelease(ctx);
  requireCrewVersion(ctx, rel.release.min_crew_version);
  const notes = addGeneratedFiles(ctx, rel);
  for (const f of rel.files.values()) {
    if (f.root !== "agents") continue;
    const tmp = mkdtempSync(path.join(os.tmpdir(), "pstack-agent-"));
    writeFileSync(path.join(tmp, f.rel), f.data);
    let v;
    try { v = crewValidateAgent(ctx, path.join(tmp, f.rel)); } finally { rmSync(tmp, { recursive: true, force: true }); }
    if (v.status === "fail") stop(3, "agent-invalid", `kirocrew agent validate: ${v.text}`, `agents/${f.rel}`);
  }
  const manifest = loadManifest(ctx);
  if (cmd === "install" && manifest) stop(2, "already-installed", `release ${manifest.release} is installed; use 'update'`, ctx.manifestPath);
  if (cmd === "update" && !manifest) stop(2, "not-installed", "nothing installed; use 'install'", ctx.manifestPath);
  if (opts.release && opts.release !== rel.release.release)
    stop(2, "release-mismatch", `--release ${opts.release} requested but ${ctx.source} holds ${rel.release.release}`, ctx.source);
  if (cmd === "update" && manifest.pinned && manifest.pinned !== rel.release.release)
    stop(2, "pinned", `pinned to ${manifest.pinned}; source is ${rel.release.release} (use 'pin --unpin' to move)`, ctx.manifestPath);
  const { ops, next, report } = plan(ctx, rel, manifest);
  report.conflicts.push(...nameConflicts(ctx, rel, manifest));
  for (const n of ctx.scope === "user" ? commandSkills(rel.release, rel.files).map((s) => s.name) : []) {
    if (RESERVED_SLASH.has(n)) report.conflicts.push(`slash command '/${n}' is a built-in Crew command, so the skill '${n}' cannot get it`);
  }
  for (const n of notes) log(`note: ${n}`);
  if (report.conflicts.length) {
    printReport({ conflicts: report.conflicts }, log);
    stop(2, "foreign-file", `${report.conflicts.length} conflict(s) with files or names that are not managed by pstack; nothing was written`, report.conflicts[0]);
  }
  const all = order([...ops, ...manifestOps(ctx, next, rel.release)]);
  log(`${opts.dryRun ? "[dry-run] " : ""}${cmd}: ${manifest?.release ?? "(none)"} -> ${rel.release.release} (${ctx.scope} scope)`);
  printReport(report, log);
  if (opts.dryRun) { describe(all, log); return EXIT.ok; }
  const runId = withLock(ctx, () => execute(ctx, cmd, all));
  if (cmd === "install" && !existsSync(ctx.overridesDir)) {
    mkdirSync(ctx.overridesDir, { recursive: true });
    writeFileSync(path.join(ctx.overridesDir, "README.md"), "User overrides for pstack. The installer never edits or deletes files here.\n");
  }
  log(`done (backup ${runId})`);
  const unresolved = report.pendingNew.length + report.modifiedLeft.length;
  if (unresolved) { log(`${unresolved} locally modified file(s) kept; new versions are beside them as *${NEW_SUFFIX}`); return EXIT.unresolved; }
  return EXIT.ok;
}

/* ---------- uninstall / pin / rollback / prune ---------- */

function uninstall(ctx, opts, log) {
  const manifest = loadManifest(ctx);
  if (!manifest) stop(2, "not-installed", "nothing installed", ctx.manifestPath);
  const ins = inspect(ctx, manifest);
  const gone = new Set(ins.ok); const keep = {};
  const ops = [];
  for (const [rel, meta] of Object.entries(manifest.files)) {
    const id = `${meta.root}/${rel}`;
    if (gone.has(id)) ops.push({ root: meta.root, rel, action: "delete" });
    else if (!ins.missing.includes(id)) keep[rel] = meta; // modified or archived: leave alone
  }
  const all = [...ops];
  if (Object.keys(keep).length) all.push(...manifestOps(ctx, { ...manifest, files: keep }, null));
  else all.push({ root: "state", rel: "manifest.json", action: "delete" }, { root: "state", rel: "release.json", action: "delete" });
  log(`${opts.dryRun ? "[dry-run] " : ""}uninstall ${manifest.release}`);
  printReport({ removed: ins.ok, "kept (modified)": ins.modified, "kept (archived)": ins.archived, "already missing": ins.missing }, log);
  if (existsSync(ctx.overridesDir)) log(`user overrides left in place: ${ctx.overridesDir}`);
  if (opts.dryRun) { describe(order(all), log); return EXIT.ok; }
  const runId = withLock(ctx, () => execute(ctx, "uninstall", order(all)));
  log(`done (backup ${runId}; 'rollback' restores it)`);
  return ins.modified.length || ins.archived.length ? EXIT.unresolved : EXIT.ok;
}

/** Accept the file's current content as the installed version (another tool changed it). Never overwrites or deletes the file. */
function adopt(ctx, opts, log) {
  const target = opts.args[0];
  if (!target) stop(2, "usage", "adopt <path of a managed file>");
  const manifest = loadManifest(ctx);
  if (!manifest) stop(2, "not-installed", "nothing installed", ctx.manifestPath);
  const abs = path.resolve(target);
  const hit = Object.entries(manifest.files).find(([rel, m]) => resolveInside(ctx.roots[m.root], rel) === abs);
  if (!hit) stop(2, "not-managed", "that path is not a file recorded in the manifest", abs);
  const [rel, meta] = hit;
  const d = readDisk(abs);
  if (d.kind !== "file") stop(2, "unsafe-path", `the file is ${d.kind === "none" ? "missing" : `a ${d.kind}`}`, abs);
  const { kept_local, ...rest } = meta;
  const next = { ...manifest, files: { ...manifest.files, [rel]: { ...rest, sha256: d.sha } } };
  const ops = [];
  const pn = readDisk(`${abs}${NEW_SUFFIX}`);
  if (pn.kind === "file") ops.push({ root: meta.root, rel: rel + NEW_SUFFIX, action: "delete" });
  log(`${opts.dryRun ? "[dry-run] " : ""}adopt ${meta.root}/${rel}: manifest now records the current content${ops.length ? `; removing ${rel}${NEW_SUFFIX}` : ""}`);
  const all = order([...ops, ...manifestOps(ctx, next, null)]);
  if (opts.dryRun) { describe(all, log); return EXIT.ok; }
  withLock(ctx, () => execute(ctx, "adopt", all));
  return EXIT.ok;
}

function pin(ctx, opts, log) {
  const manifest = loadManifest(ctx);
  if (!manifest) stop(2, "not-installed", "nothing installed; pin applies to an installed manifest", ctx.manifestPath);
  const next = { ...manifest };
  if (opts.unpin) delete next.pinned;
  else {
    const v = opts.args[0];
    if (!v || /\s/.test(v)) stop(2, "usage", "pin <version> | pin --unpin");
    next.pinned = v;
  }
  log(`${opts.dryRun ? "[dry-run] " : ""}pin: ${manifest.pinned ?? "(none)"} -> ${next.pinned ?? "(none)"}`);
  if (opts.dryRun) return EXIT.ok;
  withLock(ctx, () => execute(ctx, "pin", manifestOps(ctx, next, null)));
  return EXIT.ok;
}

function rollback(ctx, opts, log) {
  return withLock(ctx, () => {
    const pend = pendingRun(ctx);
    let runs = listRuns(ctx).filter((id) => !readRun(ctx, id).run.rolled_back);
    if (pend && !runs.includes(pend.run_id)) {
      log(`run ${pend.run_id} stopped before changing anything; clearing the pending marker`);
      if (!opts.dryRun) { rmSync(ctx.pendingPath); rmSync(path.join(ctx.stagingDir, pend.run_id), { recursive: true, force: true }); }
      return EXIT.ok;
    }
    if (!runs.length) stop(2, "no-backup", "no backup run to roll back to", ctx.backupsDir);
    let targets;
    if (opts.to) {
      if (!runs.includes(opts.to)) stop(2, "no-backup", `run ${opts.to} not found (or already rolled back)`, ctx.backupsDir);
      targets = runs.filter((id) => id >= opts.to).reverse();
    } else targets = [runs[runs.length - 1]];
    let skippedAny = false;
    for (const id of targets) {
      const { run } = readRun(ctx, id);
      log(`${opts.dryRun ? "[dry-run] " : ""}rollback ${id} (${run.command})`);
      if (opts.dryRun) { for (const e of run.entries) log(`  restore ${e.root}/${e.rel}`); continue; }
      const { restored, skipped } = undoRun(ctx, id);
      for (const r of restored) log(`  restored ${r}`);
      for (const s of skipped) { log(`  skipped ${s}`); skippedAny = true; }
    }
    return skippedAny ? EXIT.unresolved : EXIT.ok;
  });
}

function prune(ctx, opts, log) {
  const keep = opts.keep ?? 3;
  const runs = listRuns(ctx);
  const drop = runs.slice(0, Math.max(0, runs.length - keep));
  for (const id of drop) { log(`${opts.dryRun ? "[dry-run] " : ""}prune ${id}`); if (!opts.dryRun) rmSync(path.join(ctx.backupsDir, id), { recursive: true, force: true }); }
  log(`kept ${runs.length - drop.length} backup(s)`);
  return EXIT.ok;
}

/* ---------- status / doctor ---------- */

function frontmatterDescription(text) {
  const m = /^---\n([\s\S]*?)\n---/.exec(text);
  const line = m && /^description:\s*(.*)$/m.exec(m[1]);
  return line ? line[1].replace(/^["']|["']$/g, "") : "";
}

function status(ctx, opts, log) {
  const manifest = loadManifest(ctx);
  const pend = pendingRun(ctx);
  const ins = inspect(ctx, manifest);
  let adapter = null;
  try { adapter = JSON.parse(readFileSync(ctx.releaseCopyPath, "utf8")).adapter_version; } catch {}
  const v = crewVersion(ctx);
  const out = {
    installed: !!manifest, release: manifest?.release ?? null, pinned: manifest?.pinned ?? null,
    upstream_commit: manifest?.upstream_commit ?? null, last_pstack_commit: manifest?.last_pstack_commit ?? null,
    adapter_version: adapter, crew_version: v ? v.join(".") : null, scope: ctx.scope,
    counts: counts(ins), partial_install: pend ? pend.run_id : null, manifest_path: ctx.manifestPath,
  };
  if (opts.json) log(JSON.stringify(out, null, 2));
  else for (const [k, val] of Object.entries(out)) log(`${k}: ${typeof val === "object" && val ? JSON.stringify(val) : val ?? "-"}`);
  return EXIT.ok;
}

function doctor(ctx, opts, log) {
  const problems = []; const warnings = []; const notes = [];
  notes.push(`node ${process.versions.node}`);
  let manifest = null;
  try { manifest = loadManifest(ctx); } catch (e) { problems.push(`manifest: ${e.message}`); }
  const pend = pendingRun(ctx);
  if (pend) problems.push(`partial-install: run ${pend.run_id} (${pend.command}) did not finish; run 'rollback'`);
  if (existsSync(ctx.lockPath)) warnings.push(`lock file present: ${ctx.lockPath}`);
  const ins = inspect(ctx, manifest);
  if (!manifest && !pend && ins.extra.length) warnings.push(`pstack files exist but no manifest: ${ins.extra.join(", ")}`);
  if (manifest) {
    for (const x of ins.modified) {
      const rel = x.slice(x.indexOf("/") + 1).replace(/ \(.*\)$/, "");
      if (manifest.files[rel]?.kept_local) warnings.push(`modified by another tool (kept; 'adopt' accepts it): ${x}`);
      else problems.push(`modified: ${x}`);
    }
    for (const x of ins.missing) problems.push(`missing: ${x}`);
    for (const x of ins.extra) warnings.push(`extra: ${x}`);
    for (const x of ins.archived) warnings.push(`archived/moved by Crew: ${x}`);
    for (const x of ins.pendingNew) warnings.push(`unmerged update beside file: ${x}`);
    if (!ins.modified.length && !ins.missing.length) notes.push(`${ins.ok.length} file(s) ok`);
  }
  const v = crewVersion(ctx);
  if (!v) warnings.push(`cannot read '${ctx.crewBin} --version'; install/update would stop`);
  else {
    notes.push(`kirocrew ${v.join(".")}`);
    try {
      const rel = JSON.parse(readFileSync(ctx.releaseCopyPath, "utf8"));
      requireCrewVersion(ctx, rel.min_crew_version);
    } catch (e) { if (e.stopName) problems.push(`${e.stopName}: ${e.message}`); }
    if (manifest) {
      for (const [rel, meta] of Object.entries(manifest.files)) {
        if (meta.root !== "agents" || !ins.ok.includes(`agents/${rel}`)) continue;
        const abs = path.join(ctx.roots.agents, rel);
        const v = crewValidateAgent(ctx, abs);
        if (v.status === "unavailable") { notes.push("'kirocrew agent validate' not available; skipped"); break; }
        if (v.status === "fail") problems.push(`agent validate failed for ${rel}: ${v.text}`);
      }
    }
  }
  // near-duplicate descriptions (ADR-0007). shortcut: threshold 0.8 is a guess; measure on a real index.
  const descs = [];
  for (const [rel, meta] of Object.entries(manifest?.files ?? {})) {
    if (meta.root !== "skills" || !rel.endsWith("/SKILL.md") || rel.split("/").length > 3) continue;
    try { { const t = frontmatterDescription(readFileSync(path.join(ctx.roots.skills, rel), "utf8")); descs.push([rel.split("/").at(-2), new Set(t.toLowerCase().split(/\W+/).filter(Boolean)), t.replace(/\s+/g, " ").length]); } } catch {}
  }
  for (let i = 0; i < descs.length; i++) for (let j = i + 1; j < descs.length; j++) {
    const [a, b] = [descs[i][1], descs[j][1]];
    if (!a.size || !b.size) continue;
    const inter = [...a].filter((t) => b.has(t)).length;
    if (inter / (a.size + b.size - inter) > 0.8) warnings.push(`near-duplicate descriptions: ${descs[i][0]} and ${descs[j][0]}`);
  }
  // The startup skill index is capped (default 24,750 chars, `_SKILLS_CAP`); each row is `- <key>: <description cut at 300 chars>`.
  // shortcut: counts only the pstack rows, not Crew's own or other skills, and ignores a raised skills.index_budget_chars.
  const INDEX_CAP = 24750;
  let rows = 0;
  for (const d of descs) rows += `- pstack/${d[0]}: `.length + Math.min(300, d[2]) + 1;
  if (descs.length) {
    notes.push(`pstack skill index rows: about ${rows} of ${INDEX_CAP} chars (${descs.length} skills)`);
    if (rows > INDEX_CAP * 0.6) warnings.push(`pstack skills use ${Math.round((rows / INDEX_CAP) * 100)}% of the ${INDEX_CAP}-char skill index; Crew's own skills may be pushed out (raise skills.index_budget_chars)`);
  }
  // `$<name>` loads nothing when two skills end in the same name (Crew leaves an ambiguous leaf unresolved).
  if (manifest) {
    let keys = null;
    try { keys = crewSkillKeys(ctx); } catch (e) { if (!e.stopName) throw e; notes.push(`skill list unavailable; name check skipped (${e.message})`); }
    if (keys) {
      const ours = Object.entries(manifest.files).filter(([r, m]) => m.root === "skills" && r.endsWith("/SKILL.md")).map(([r]) => path.posix.dirname(r));
      for (const k of ours) {
        const leaf = k.split("/").pop();
        const others = keys.filter((x) => x !== k && x.split("/").pop().toLowerCase() === leaf.toLowerCase());
        if (others.length) problems.push(`ambiguous name: '$${leaf}' matches ${[k, ...others].join(", ")}, so Crew loads none of them`);
      }
    }
  }
  if (opts.json) log(JSON.stringify({ ok: !problems.length, problems, warnings, notes }, null, 2));
  else {
    for (const n of notes) log(`ok    ${n}`);
    for (const w of warnings) log(`warn  ${w}`);
    for (const p of problems) log(`FAIL  ${p}`);
    log(problems.length ? `${problems.length} problem(s)` : "healthy");
  }
  return problems.length ? EXIT.validation : EXIT.ok;
}

export const COMMANDS = {
  install: (c, o, l) => applyRelease(c, "install", o, l),
  update: (c, o, l) => applyRelease(c, "update", o, l),
  status, doctor, uninstall, adopt, pin, rollback, prune,
};
export { checkNode };
