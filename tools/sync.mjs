#!/usr/bin/env node
// CI entry point (docs/handoff/r3-ci.md contract). Thin mapping onto tools/sync/index.mjs:
//   node tools/sync.mjs <40-hex>   -> --update <sha>   (writes generated/, lock, NOTICE.md, LICENSE-upstream-pstack, SYNC_REPORT.md)
//   node tools/sync.mjs --dry-run  -> --check          (current pin; exit 3 when lock and generated/ disagree)
import { main } from "./sync/index.mjs";

const args = process.argv.slice(2).map((a) => (/^[0-9a-f]{40}$/.test(a) ? ["--update", a] : a === "--dry-run" ? ["--check"] : [a])).flat();
main(args);
