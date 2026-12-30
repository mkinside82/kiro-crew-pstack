import {
  chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, unlinkSync, writeFileSync,
} from "node:fs";
import path from "node:path";
import { resolveInside } from "../lib/safe-path.mjs";
import { rootRelProblem } from "./context.mjs";
import { newRunId, pruneEmptyParents, readDisk, sha256, stableJson, stop } from "./util.mjs";

/**
 * An op is {root:'skills'|'agents'|'state', rel, action:'write'|'delete', data?:Buffer, mode?:number}.
 * Every path is derived from (root, rel) and re-resolved with resolveInside immediately before use;
 * absolute paths are never read back from disk.
 */
const absOf = (ctx, root, rel) => {
  try { return resolveInside(ctx.roots[root], rel); } catch (e) { stop(2, "unsafe-path", e.message, `${root}/${rel}`); }
};

function atomicWrite(abs, data, mode, tag) {
  mkdirSync(path.dirname(abs), { recursive: true });
  const tmp = path.join(path.dirname(abs), `.${path.basename(abs)}.pstack-tmp-${tag}`);
  try {
    writeFileSync(tmp, data, { flag: "wx", mode });
    chmodSync(tmp, mode);
    renameSync(tmp, abs);
  } catch (e) { try { unlinkSync(tmp); } catch {} throw e; }
}

function acquireLock(ctx) {
  mkdirSync(ctx.stateDir, { recursive: true });
  for (let attempt = 0; attempt < 2; attempt++) {
    try { writeFileSync(ctx.lockPath, String(process.pid), { flag: "wx" }); return; }
    catch (e) {
      if (e.code !== "EEXIST") throw e;
      const pid = Number(readFileSync(ctx.lockPath, "utf8"));
      let alive = false;
      try { process.kill(pid, 0); alive = true; } catch (err) { alive = err.code === "EPERM"; }
      if (alive && pid !== process.pid) stop(2, "locked", `another run holds the lock (pid ${pid})`, ctx.lockPath);
      unlinkSync(ctx.lockPath);
    }
  }
  stop(2, "locked", "cannot take the lock", ctx.lockPath);
}
const releaseLock = (ctx) => { try { unlinkSync(ctx.lockPath); } catch {} };

/** Run `fn` holding the state lock. */
export function withLock(ctx, fn) {
  acquireLock(ctx);
  try { return fn(); } finally { releaseLock(ctx); }
}

export const pendingRun = (ctx) => (existsSync(ctx.pendingPath) ? JSON.parse(readFileSync(ctx.pendingPath, "utf8")) : null);

/**
 * Backup -> stage+verify -> apply (given order; manifest last) -> clear pending. Must be called
 * inside withLock. On error the run's backup is restored, then the error is rethrown.
 * Test hooks: PSTACK_TEST_FAIL_AFTER=n throws after n applied ops (auto-restore path);
 * PSTACK_TEST_CRASH_AFTER=n exits the process after n applied ops with no restore (partial state).
 */
export function execute(ctx, command, ops, env = process.env) {
  const pend = pendingRun(ctx);
  if (pend) stop(2, "partial-install", `run ${pend.run_id} (${pend.command}) did not finish; run 'rollback' first`, ctx.pendingPath);
  const runId = newRunId();
  const runDir = path.join(ctx.backupsDir, runId);
  mkdirSync(runDir, { recursive: true });
  atomicWrite(ctx.pendingPath, stableJson({ run_id: runId, command, started: new Date().toISOString() }), 0o644, runId);

  const entries = [];
  for (const op of ops) {
    const abs = absOf(ctx, op.root, op.rel);
    const d = readDisk(abs);
    if (d.kind === "symlink" || d.kind === "other") stop(2, "unsafe-path", `existing target is a ${d.kind}`, `${op.root}/${op.rel}`);
    if (d.kind === "file") {
      const b = path.join(runDir, "files", op.root, op.rel);
      mkdirSync(path.dirname(b), { recursive: true });
      copyFileSync(abs, b);
      if (op.root === "state" && op.rel === "manifest.json") copyFileSync(abs, path.join(runDir, "manifest.before.json"));
    }
    entries.push({ root: op.root, rel: op.rel, before: d.sha ?? null, after: op.action === "write" ? sha256(op.data) : null });
  }
  const stage = path.join(ctx.stagingDir, runId);
  mkdirSync(stage, { recursive: true });
  ops.forEach((op, i) => {
    if (op.action !== "write") return;
    writeFileSync(path.join(stage, String(i)), op.data);
    if (sha256(readFileSync(path.join(stage, String(i)))) !== entries[i].after) stop(1, "internal", "staged file does not verify", op.rel);
  });
  atomicWrite(path.join(runDir, "run.json"), stableJson({ run_id: runId, command, started: new Date().toISOString(), rolled_back: false, entries }), 0o644, runId);

  try {
    let n = 0;
    for (const op of ops) {
      const abs = absOf(ctx, op.root, op.rel);
      if (op.action === "write") atomicWrite(abs, readFileSync(path.join(stage, String(ops.indexOf(op)))), op.mode ?? 0o444, runId);
      else { try { unlinkSync(abs); } catch (e) { if (e.code !== "ENOENT") throw e; } pruneEmptyParents(abs, ctx.roots[op.root]); }
      n++;
      if (Number(env.PSTACK_TEST_CRASH_AFTER) === n) process.exit(99);
      if (Number(env.PSTACK_TEST_FAIL_AFTER) === n) throw new Error("injected failure");
    }
  } catch (e) {
    try {
      undoRun(ctx, runId);
    } catch (e2) {
      e.message += `; automatic restore failed (${e2.message}); backup kept at ${runDir}`;
      throw e;
    }
    e.message += `; restored from backup ${runId}`;
    throw e;
  }
  rmSync(stage, { recursive: true, force: true });
  unlinkSync(ctx.pendingPath);
  return runId;
}

/** List run ids with a readable run.json, oldest first. */
export function listRuns(ctx) {
  if (!existsSync(ctx.backupsDir)) return [];
  return readdirSync(ctx.backupsDir).filter((d) => existsSync(path.join(ctx.backupsDir, d, "run.json"))).sort();
}

export function readRun(ctx, runId) {
  if (!/^[0-9TZ]+-[0-9a-f]{6}$/.test(runId)) stop(2, "unsafe-path", "bad run id", runId);
  const runDir = path.join(ctx.backupsDir, runId);
  let run;
  try { run = JSON.parse(readFileSync(path.join(runDir, "run.json"), "utf8")); }
  catch (e) { stop(3, "validation-failure", `cannot read backup run.json: ${e.message}`, runDir); }
  const hashOk = (h) => h === null || (typeof h === "string" && /^[0-9a-f]{64}$/.test(h));
  if (run.run_id !== runId || !Array.isArray(run.entries)) stop(3, "validation-failure", "bad run.json", runDir);
  for (const e of run.entries) {
    if (!["skills", "agents", "prompts", "state"].includes(e.root) || !hashOk(e.before) || !hashOk(e.after)) stop(3, "validation-failure", "bad run.json entry", runDir);
    // same name rules as install; state files are fixed names
    const bad = e.root === "state" ? (["manifest.json", "release.json"].includes(e.rel) ? null : "unknown state file")
      : rootRelProblem(e.root, e.rel.replace(/\.pstack-new$/, ""), { legacy: true });
    if (bad) stop(2, "unsafe-path", bad, `${e.root}/${e.rel}`);
  }
  return { run, runDir };
}

/**
 * Undo one run, newest entry first. Per entry: already in the "before" state -> nothing; in the
 * "after" state -> restore (hash-verified) or remove; anything else was changed by someone else ->
 * left alone and reported. Returns {restored, skipped}. Caller holds the lock.
 */
export function undoRun(ctx, runId) {
  const { run, runDir } = readRun(ctx, runId);
  const restored = []; const skipped = [];
  for (const e of [...run.entries].reverse()) {
    const abs = absOf(ctx, e.root, e.rel);
    const cur = readDisk(abs);
    if (cur.kind === "symlink" || cur.kind === "other") { skipped.push(`${e.root}/${e.rel} (not a regular file)`); continue; }
    const curSha = cur.sha ?? null;
    if (curSha === e.before) continue;
    if (curSha !== e.after) { skipped.push(`${e.root}/${e.rel} (changed since the run)`); continue; }
    if (e.before === null) { unlinkSync(abs); pruneEmptyParents(abs, ctx.roots[e.root]); }
    else {
      const b = path.join(runDir, "files", e.root, e.rel);
      const data = readFileSync(b);
      if (sha256(data) !== e.before) stop(3, "validation-failure", "backup file does not verify", `${e.root}/${e.rel}`);
      atomicWrite(abs, data, e.root === "state" ? 0o644 : 0o444, run.run_id);
    }
    restored.push(`${e.root}/${e.rel}`);
  }
  run.rolled_back = true;
  atomicWrite(path.join(runDir, "run.json"), stableJson(run), 0o644, run.run_id);
  if (existsSync(ctx.pendingPath) && pendingRun(ctx)?.run_id === runId) unlinkSync(ctx.pendingPath);
  rmSync(path.join(ctx.stagingDir, runId), { recursive: true, force: true });
  return { restored, skipped };
}
