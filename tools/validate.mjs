#!/usr/bin/env node
// Validates repo data files against their schemas. Exit codes follow ADR-0005: 0 ok, 3 validation failure.
// Missing optional files are skipped; later work items add structural, reference and drift checks here.
import { readFileSync, lstatSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REGISTRY } from "./lib/validators.mjs";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
let failed = 0;
for (const { file, validate, required } of REGISTRY) {
  const abs = path.join(root, file);
  let st;
  try { st = lstatSync(abs); } catch { if (required) { console.error(`STOP validation-failure: required file missing [${file}]`); failed++; } continue; }
  if (!st.isFile()) { console.error(`STOP validation-failure: not a regular file [${file}]`); failed++; continue; }
  let data;
  try { data = JSON.parse(readFileSync(abs, "utf8")); } catch (e) { console.error(`STOP validation-failure: invalid JSON (${e.message}) [${file}]`); failed++; continue; }
  const errs = validate(data);
  for (const e of errs) console.error(`STOP validation-failure: ${e} [${file}]`);
  if (errs.length) failed++; else console.log(`ok ${file}`);
}
process.exit(failed ? 3 : 0);
