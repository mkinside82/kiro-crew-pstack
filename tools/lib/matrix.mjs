// Reads the Class column of docs/compatibility-matrix.md section 4.3 and checks it against rules/include.json,
// rules/exclude.json and rules/compose.json (ADR-0006, ADR-0010). Pure: text and parsed data in, error strings out.
import { globMatch } from "./glob.mjs";

const cells = (line) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
const CLASS = /C[1-5](?:\+C[1-5])*/g;

/** @returns {{skill:string, classes:string[], owners:string[], c5:boolean, line:string}[]} one row per skill named in a 4.3.x table */
export function parseMatrixSkills(md, skillNames) {
  const known = new Set(skillNames);
  const lines = md.split("\n");
  const start = lines.findIndex((l) => l.startsWith("### 4.3 "));
  const end = lines.findIndex((l, i) => i > start && l.startsWith("### 4.4 "));
  if (start < 0 || end < 0) throw new Error("matrix: section 4.3 or 4.4 not found");
  const rows = [];
  let heading = "", header = null;
  for (let i = start; i < end; i++) {
    const l = lines[i];
    if (l.startsWith("#")) { heading = l; header = null; continue; }
    if (!l.startsWith("|")) { if (header && l.trim() === "") header = null; continue; }
    const c = cells(l);
    if (c.every((x) => /^:?-+:?$/.test(x))) continue;
    if (!header) { header = c; continue; }
    const classIdx = header.findIndex((h) => h === "Class");
    const principles = heading.includes("4.3.1");
    const names = principles
      ? c[0].split(",").map((x) => x.trim()).filter(Boolean).map((x) => (x.startsWith("principle-") ? x : `principle-${x}`))
      : [...c[0].matchAll(/`([a-z0-9-]+)`/g)].map((m) => m[1]).filter((n) => known.has(n));
    if (!names.length) continue;
    const cell = principles ? "C1" : classIdx >= 0 ? c[classIdx] : "";
    // Only the first class token of a cell that names several skills with different classes is ambiguous: skip those.
    const classes = [...new Set([...cell.matchAll(CLASS)].map((m) => m[0]))];
    const owners = [...cell.matchAll(/\[(rules|append|split|port-only|override)\]/g)].map((m) => m[1]);
    const c5 = /^\W*C5/.test(cell);
    const ambiguous = names.length > 1 && classes.length > 1;
    for (const n of names) {
      // "C1 (`why`, `teach`), C3 (`how`)": the class whose parenthesis names the skill wins.
      const own = ambiguous ? new RegExp(`(C[1-5](?:\\+C[1-5])*)[^()|]*\\([^)]*\`${n}\``).exec(cell)?.[1] : undefined;
      rows.push({ skill: n, classes: own ? [own] : classes, owners, c5, ambiguous: ambiguous && !own, line: l.slice(0, 60) });
    }
  }
  return rows;
}

/** @param {{md:string, lockFiles:string[], include:object[], exclude:object[], compose:object[]}} o */
export function checkMatrixAgainstRules({ md, lockFiles, include, exclude, compose = [] }) {
  const errs = [];
  const skills = [...new Set(lockFiles.map((p) => /^skills\/([^/]+)\/SKILL\.md$/.exec(p)?.[1]).filter(Boolean))].sort();
  const rows = parseMatrixSkills(md, skills);
  const seen = new Map();
  for (const r of rows) {
    if (seen.has(r.skill)) errs.push(`matrix names ${r.skill} twice`);
    seen.set(r.skill, r);
  }
  for (const s of skills) if (!seen.has(s)) errs.push(`upstream skill ${s} has no row in matrix section 4.3`);
  const file = (s) => `skills/${s}/SKILL.md`;
  for (const [s, r] of seen) {
    const p = file(s);
    const ex = exclude.find((e) => globMatch(e.path, p));
    const inc = include.filter((e) => globMatch(e.path, p));
    if (r.c5) {
      if (!ex) errs.push(`${s}: matrix class is C5 but no exclude entry matches ${p}`);
      if (inc.some((e) => e.action === "generate")) errs.push(`${s}: matrix class is C5 but include.json generates it`);
      continue;
    }
    if (ex) errs.push(`${s}: matrix class is ${r.classes.join("/") || "?"} but exclude entry '${ex.path}' matches`);
    if (inc.length !== 1) { errs.push(`${s}: expected exactly one include entry, found ${inc.length}`); continue; }
    if (!r.classes.length) { errs.push(`${s}: no class found in the matrix row`); continue; }
    if (!r.ambiguous && inc[0].class !== r.classes[0]) errs.push(`${s}: matrix class ${r.classes[0]} differs from include.json class ${inc[0].class}`);
    if (r.classes[0] === "C1" && inc[0].action !== "generate") errs.push(`${s}: C1 must be generated, include.json says ${inc[0].action}`);
  }
  // Ownership: a compose or override entry needs the matching owner tag in the matrix row of its skill.
  const tagFor = { append: "append", prepend: "append", split: "split", derive: "split", "port-only": "port-only" };
  for (const e of compose) {
    const p = e.target ?? e.source ?? e.output;
    const s = /^skills\/(?:pstack-)?([^/]+)\//.exec(p)?.[1];
    const rowFor = [...seen.values()].find((r) => r.skill === s);
    if (e.op === "port-only") continue; // no upstream row: the matrix names these in prose only
    if (!rowFor) errs.push(`compose ${e.id}: no matrix row for skill ${s}`);
    else if (!rowFor.owners.includes(tagFor[e.op]) && !rowFor.ambiguous) errs.push(`compose ${e.id}: matrix row for ${s} lacks the [${tagFor[e.op]}] owner tag`);
  }
  for (const e of include) if (e.action === "generate" && exclude.some((x) => globMatch(x.path, e.path.replace(/\*\*$/, "SKILL.md")))) errs.push(`include ${e.path} is generated but also excluded`);
  return errs;
}
