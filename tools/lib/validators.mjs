// Schema + semantic validators. Each validateX(data) returns string[] (empty = valid).
// Pure functions: no file or network access. Data is treated as untrusted.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { validateSchema } from "./schema.mjs";
import { checkPathSet, unsafePathReason } from "./safe-path.mjs";

const schemaDir = new URL("../../schemas/", import.meta.url);
const schemas = new Map();
function schemaOf(name) {
  if (!schemas.has(name)) schemas.set(name, JSON.parse(readFileSync(new URL(`${name}.schema.json`, schemaDir), "utf8")));
  return schemas.get(name);
}
export const schemaPath = (name) => fileURLToPath(new URL(`${name}.schema.json`, schemaDir));

function run(name, data, semantic) {
  const errs = validateSchema(schemaOf(name), data);
  return errs.length ? errs : semantic(data);
}
const dupes = (list, label) => {
  const seen = new Set(), out = [];
  for (const x of list) { if (seen.has(x)) out.push(`duplicate ${label}: ${x}`); seen.add(x); }
  return out;
};
function regexErr(src, label) {
  try { new RegExp(src, "u"); return []; } catch (e) { return [`${label}: invalid regex (${e.message})`]; }
}
const pathErrs = (paths, label) => checkPathSet(paths).map((e) => `${label}: ${e}`);
// A glob / path pattern may contain * and ** but must not be absolute or contain '..'.
const globErr = (g, label) => {
  const why = unsafePathReason(g.replaceAll("*", "x"));
  return why ? [`${label}: ${JSON.stringify(g)}: ${why}`] : [];
};

export function validateLock(d) {
  return run("lock", d, (l) => {
    const errs = [...pathErrs(Object.keys(l.files), "files")];
    errs.push(...pathErrs([l.license.file], "license.file"));
    // license.file is repo-relative ("pstack/LICENSE"); files keys are relative to pstack/.
    if (!l.license.file.startsWith("pstack/")) errs.push("license.file: must start with pstack/");
    const entry = l.files[l.license.file.replace(/^pstack\//, "")];
    if (!entry) errs.push("license.file: not listed in files");
    else if (entry.blob !== l.license.blob) errs.push("license.blob: differs from files entry");
    return errs;
  });
}

export function validateRelease(d) {
  return run("release", d, (r) => {
    const errs = pathErrs(Object.keys(r.files), "files");
    for (const [p, f] of Object.entries(r.files)) {
      if (f.owner === "port-only" && f.source !== undefined) errs.push(`files/${p}: port-only file must not have an upstream source`);
      if (f.owner !== "port-only" && f.source === undefined) errs.push(`files/${p}: owner ${f.owner} requires an upstream source`);
      if (f.source !== undefined) errs.push(...pathErrs([f.source], `files/${p}/source`));
    }
    return errs;
  });
}

export function validateManifest(d) {
  return run("manifest", d, (m) => pathErrs(Object.keys(m.files), "files"));
}

export function validateSubstitutions(d) {
  return run("substitutions", d, (s) => {
    const errs = dupes(s.rules.map((r) => r.id), "rule id");
    for (const r of s.rules) {
      errs.push(...regexErr(r.files, `rule ${r.id} files`));
      if (r.regex) errs.push(...regexErr(r.pattern, `rule ${r.id} pattern`));
      if (r.rationale.trim() === "") errs.push(`rule ${r.id}: blank rationale`);
    }
    return errs;
  });
}

export function validateExclude(d) {
  return run("exclude", d, (e) => [...dupes(e.exclude.map((x) => x.path), "exclude path"), ...e.exclude.flatMap((x) => globErr(x.path, "exclude"))]);
}

export function validateDenylist(d) {
  return run("denylist", d, (x) => dupes(x.tokens.map((t) => t.token), "token"));
}

export function validateOverrides(d) {
  return run("overrides", d, (o) => [
    ...dupes(o.overrides.map((x) => x.path), "override path"),
    ...pathErrs(o.overrides.map((x) => x.path), "overrides"),
    ...o.overrides.flatMap((x) => (x.owner_file === undefined ? [] : [...pathErrs([x.owner_file], "override owner_file"), ...(x.owner_file.startsWith("adapter/overrides/") ? [] : [`override ${x.path}: owner_file must be under adapter/overrides/`])])),
  ]);
}

// ADR-0015: scripts ship only when listed here by git blob hash. Every path must live under skills/<name>/.
export function validateScriptsAllow(d) {
  return run("scripts-allow", d, (a) => {
    const errs = dupes(a.scripts.map((x) => x.id).concat((a.ported ?? []).map((x) => x.id)), "script id");
    const all = a.scripts.flatMap((x) => Object.keys(x.files));
    errs.push(...dupes(all, "allowlisted path"), ...pathErrs(all, "scripts-allow files"));
    for (const p of all) if (!/^skills\/[^/]+\/.+/.test(p)) errs.push(`scripts-allow: ${p} must live under skills/<name>/`);
    for (const x of a.ported ?? []) {
      errs.push(...pathErrs([x.out, x.owner_file, x.base_path], `ported ${x.id}`));
      if (!/^skills\/[^/]+\/.+/.test(x.out)) errs.push(`ported ${x.id}: out must live under skills/<name>/`);
      if (!x.owner_file.startsWith("adapter/overrides/")) errs.push(`ported ${x.id}: owner_file must be under adapter/overrides/`);
      if (all.includes(x.out)) errs.push(`ported ${x.id}: out is also an allowlisted upstream path`);
    }
    return errs;
  });
}

export function validateCompose(d) {
  return run("compose", d, (c) => {
    const errs = dupes(c.entries.map((e) => e.id), "compose id");
    for (const e of c.entries) {
      const id = `compose ${e.id}`;
      errs.push(...pathErrs([e.owner_file], `${id} owner_file`));
      const need = (k) => { if (e[k] === undefined) errs.push(`${id}: ${e.op} requires '${k}'`); else errs.push(...pathErrs([e[k]], `${id} ${k}`)); };
      const forbid = (k) => { if (e[k] !== undefined) errs.push(`${id}: ${e.op} must not have '${k}'`); };
      const dir = (p) => { if (!e.owner_file.startsWith(p)) errs.push(`${id}: owner_file must be under ${p}`); };
      if (e.op === "append" || e.op === "prepend") { need("target"); forbid("source"); forbid("output"); forbid("sections"); dir("adapter/append/"); }
      else if (e.op === "split" || e.op === "derive") {
        need("source"); need("output"); forbid("target"); dir("adapter/");
        if (!e.sections) errs.push(`${id}: ${e.op} requires 'sections'`);
        for (const s of e.sections ?? []) {
          const byHeading = s.heading !== undefined, byMarkers = s.start !== undefined && s.end !== undefined;
          if (byHeading === byMarkers || (s.heading !== undefined && (s.start !== undefined || s.end !== undefined))) errs.push(`${id}: each section needs 'heading' or both 'start' and 'end'`);
        }
      } else { need("output"); forbid("target"); forbid("source"); forbid("sections"); dir("adapter/port-only/"); }
    }
    return errs;
  });
}

export function validateInclude(d) {
  return run("include", d, (inc) => {
    const errs = dupes(inc.entries.map((e) => e.path), "include path");
    for (const e of inc.entries) {
      errs.push(...globErr(e.path, "include"));
      if (e.reason.trim() === "") errs.push(`include ${e.path}: blank reason`);
      if (e.action === "generate" && e.class.startsWith("C5")) errs.push(`include ${e.path}: class ${e.class} cannot be generated`);
    }
    return errs;
  });
}

export function validateAdapter(d) {
  return run("adapter", d, (a) => {
    const errs = [];
    const f = a.frontmatter;
    if (f.keep.some((x) => f.drop.includes(x))) errs.push("frontmatter keep and drop overlap");
    if (!f.opt_in_prefix.includes("{name}") || /[:"'\\#]/.test(f.opt_in_prefix.replace("{name}", ""))) errs.push("frontmatter.opt_in_prefix must contain {name} and no : \" ' \\ #");
    return errs;
  });
}

export function validateCapabilities(d) {
  return run("capabilities", d, (c) => {
    const errs = dupes(c.capabilities.map((x) => x.mechanism), "mechanism");
    for (const x of c.capabilities) {
      const id = `capability ${x.mechanism}`;
      if ((x.status === "native" || x.status === "mapped")) {
        if (x.kiro === undefined) errs.push(`${id}: ${x.status} requires 'kiro'`);
        // ADR-0007 evidence rule: only tool+parameter verified on disk or by schema text may be encoded.
        if (x.evidence !== "V" && x.evidence !== "V-schema") errs.push(`${id}: ${x.status} requires evidence V or V-schema, got ${x.evidence}`);
      }
    }
    return errs;
  });
}

/** Registry used by tools/validate.mjs: repo file -> validator. required=false files are skipped when absent. */
export const REGISTRY = [
  { file: "upstream/lock.json", validate: validateLock, required: true },
  { file: "generated/release.json", validate: validateRelease, required: false },
  { file: "rules/substitutions.json", validate: validateSubstitutions, required: false },
  { file: "rules/exclude.json", validate: validateExclude, required: false },
  { file: "rules/denylist.json", validate: validateDenylist, required: false },
  { file: "rules/overrides.json", validate: validateOverrides, required: false },
  { file: "rules/compose.json", validate: validateCompose, required: false },
  { file: "rules/include.json", validate: validateInclude, required: false },
  { file: "rules/scripts-allow.json", validate: validateScriptsAllow, required: false },
  { file: "adapter/adapter.json", validate: validateAdapter, required: false },
  { file: "adapter/capabilities.json", validate: validateCapabilities, required: false },
];
