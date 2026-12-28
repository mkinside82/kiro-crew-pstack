#!/usr/bin/env node
// Offline generated-artifact check (ADR-0008 item 4, ADR-0014 item 8). `node tools/generate.mjs --check`.
// No network: it proves generated/ is what release.json says, release.json is tied to the lock, and the
// attribution files carry the locked upstream license. Re-deriving from upstream bytes is `npm run sync:check`.
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gitBlobSha, sha256 } from "./lib/hash.mjs";
import { validateLock, validateRelease } from "./lib/validators.mjs";

export function checkGenerated(root) {
  const errs = [];
  const rd = (rel) => { try { return readFileSync(path.join(root, rel)); } catch { errs.push(`missing file ${rel}`); return null; } };
  const json = (rel) => { const b = rd(rel); try { return b && JSON.parse(b.toString("utf8")); } catch { errs.push(`invalid JSON ${rel}`); return null; } };
  const lockBytes = rd("upstream/lock.json");
  const lock = json("upstream/lock.json"), rel = json("generated/release.json");
  if (!lock || !rel) return errs;
  errs.push(...validateLock(lock).map((e) => `lock: ${e}`), ...validateRelease(rel).map((e) => `release.json: ${e}`));
  if (errs.length) return errs;
  if (rel.lock_sha256 !== sha256(lockBytes)) errs.push("release.json lock_sha256 differs from upstream/lock.json");
  if (rel.upstream.commit !== lock.commit) errs.push("release.json upstream.commit differs from the lock");
  const onDisk = [];
  const walk = (dir) => {
    for (const n of readdirSync(path.join(root, "generated", dir)).sort()) {
      const r = dir ? `${dir}/${n}` : n;
      const st = lstatSync(path.join(root, "generated", r));
      if (st.isSymbolicLink()) errs.push(`symlink in generated/: ${r}`);
      else if (st.isDirectory()) walk(r);
      else if (st.isFile()) { if (r !== "release.json") onDisk.push(r); } else errs.push(`special file in generated/: ${r}`);
    }
  };
  walk("");
  for (const p of onDisk) if (!rel.files[p]) errs.push(`generated/${p} is not listed in release.json`);
  for (const [p, f] of Object.entries(rel.files)) {
    const b = existsSync(path.join(root, "generated", p)) ? readFileSync(path.join(root, "generated", p)) : null;
    if (!b) errs.push(`generated/${p} is listed in release.json but missing`);
    else if (b.length !== f.size || sha256(b) !== f.sha256) errs.push(`generated/${p} differs from release.json`);
  }
  const lic = rd("LICENSE-upstream-pstack"), inst = rd("generated/licenses/LICENSE-upstream-pstack"), notice = rd("NOTICE.md");
  if (lic && gitBlobSha(lic) !== lock.license.blob) errs.push("LICENSE-upstream-pstack does not match the locked upstream license blob");
  if (lic && inst && !lic.equals(inst)) errs.push("generated/licenses/LICENSE-upstream-pstack differs from LICENSE-upstream-pstack");
  if (notice && !notice.toString("utf8").includes(lock.commit)) errs.push("NOTICE.md does not name the locked commit");
  return errs;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.slice(2).join(" ") !== "--check") { console.error("STOP validation-failure: usage: node tools/generate.mjs --check"); process.exit(3); }
  const errs = checkGenerated(path.resolve(fileURLToPath(new URL("..", import.meta.url))));
  for (const e of errs) console.error(`STOP generated-drift: ${e}`);
  if (errs.length) process.exit(3);
  console.log("generate --check ok");
}
