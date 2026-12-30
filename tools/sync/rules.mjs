// Loads and validates rules/ and adapter/ data. Untrusted-by-default: every check fails closed.
import { existsSync, lstatSync, readFileSync } from "node:fs";
import path from "node:path";
import { Stop } from "../lib/errors.mjs";
import { checkPathSet, resolveInside } from "../lib/safe-path.mjs";
import { validateAdapter, validateCompose, validateDenylist, validateExclude, validateInclude, validateOverrides, validateScriptsAllow, validateSubstitutions } from "../lib/validators.mjs";

function readJson(root, rel, required) {
  const abs = path.join(root, rel);
  if (!existsSync(abs)) {
    if (required) throw new Stop("validation", "required file missing", rel);
    return null;
  }
  try { return JSON.parse(readFileSync(abs, "utf8")); } catch (e) { throw new Stop("validation", `invalid JSON (${e.message})`, rel); }
}

function check(errs, rel) {
  if (errs.length) throw new Stop("validation", errs[0] + (errs.length > 1 ? ` (+${errs.length - 1} more)` : ""), rel);
}

// Adapter-owned text (append, split, port-only, override bodies): regular file, UTF-8, LF only, no NUL, not empty.
function readOwned(root, rel, where) {
  let abs;
  try { abs = resolveInside(root, rel); } catch (e) { throw new Stop("validation", e.message, where); }
  let st;
  try { st = lstatSync(abs); } catch { throw new Stop("validation", `owner file is missing: ${rel}`, where); }
  if (!st.isFile()) throw new Stop("validation", `owner file is not a regular file: ${rel}`, where);
  let text;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(abs)); } catch { throw new Stop("validation", `owner file is not valid UTF-8: ${rel}`, where); }
  if (text.includes("\0") || text.includes("\r")) throw new Stop("validation", `owner file has NUL or CR (LF only): ${rel}`, where);
  if (text.trim() === "") throw new Stop("validation", `owner file is empty: ${rel}`, where);
  return text.endsWith("\n") ? text : `${text}\n`;
}

export function loadRules(root) {
  const substitutions = readJson(root, "rules/substitutions.json", true);
  const exclude = readJson(root, "rules/exclude.json", true);
  const denylist = readJson(root, "rules/denylist.json", true);
  const include = readJson(root, "rules/include.json", true);
  const adapter = readJson(root, "adapter/adapter.json", true);
  check(validateSubstitutions(substitutions), "rules/substitutions.json");
  check(validateExclude(exclude), "rules/exclude.json");
  check(validateDenylist(denylist), "rules/denylist.json");
  check(validateInclude(include), "rules/include.json");
  check(validateAdapter(adapter), "adapter/adapter.json");
  const compose = readJson(root, "rules/compose.json", false);
  const overrides = readJson(root, "rules/overrides.json", false);
  if (compose) check(validateCompose(compose), "rules/compose.json");
  if (overrides) check(validateOverrides(overrides), "rules/overrides.json");
  const allow = readJson(root, "rules/scripts-allow.json", false);
  if (allow) check(validateScriptsAllow(allow), "rules/scripts-allow.json");
  const composeEntries = (compose?.entries ?? []).map((e) => ({ ...e, text: readOwned(root, e.owner_file, `rules/compose.json#${e.id}`) }));
  const overrideEntries = (overrides?.overrides ?? []).map((o) => ({ ...o, text: readOwned(root, o.owner_file ?? `rules/overrides/${o.path}`, `rules/overrides.json#${o.path}`) }));
  const scriptFiles = new Map();
  for (const s of allow?.scripts ?? []) for (const [p, blob] of Object.entries(s.files)) scriptFiles.set(p, { blob, entry: s });
  const ported = (allow?.ported ?? []).map((x) => ({ ...x, text: readOwned(root, x.owner_file, `rules/scripts-allow.json#${x.id}`) }));
  return { scriptFiles, ported, substitutions: substitutions.rules, exclude: exclude.exclude, denylist: denylist.tokens, include: include.entries, adapter, compose: composeEntries, overrides: overrideEntries };
}

export { checkPathSet };
