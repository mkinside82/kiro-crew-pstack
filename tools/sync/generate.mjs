// Pure, deterministic derivation: (lock, rules, upstream blobs) -> generated file set + report data.
// No clock, no randomness, no host paths. Input order never matters: everything is sorted by path.
import { Stop } from "../lib/errors.mjs";
import { globMatch } from "../lib/glob.mjs";
import { gitBlobSha, sha256 } from "../lib/hash.mjs";
import { splitFrontmatter } from "../lib/frontmatter.mjs";
import { checkPathSet } from "../lib/safe-path.mjs";
import { validateLock, validateRelease } from "../lib/validators.mjs";

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const SKILL_MD = /^skills\/([^/]+)\/SKILL\.md$/;

/** Exactly one classification per upstream path; anything else stops the run. */
export function classify(p, lock, rules) {
  if (`pstack/${p}` === lock.license.file) return { kind: "license" };
  const ex = rules.exclude.find((e) => globMatch(e.path, p));
  const inc = rules.include.filter((e) => globMatch(e.path, p));
  if (inc.length > 1) throw new Stop("unsupported", `matches ${inc.length} include entries (${inc.map((i) => i.path).join(", ")})`, p);
  if (ex && inc[0]?.action === "generate") throw new Stop("unsupported", `excluded by '${ex.path}' but also marked generate by '${inc[0].path}'`, p);
  if (ex) return { kind: "exclude", entry: ex };
  if (!inc.length) throw new Stop("unsupported", "unclassified upstream file (not excluded, not included)", p);
  return { kind: inc[0].action, entry: inc[0] };
}

function applySubstitutions(text, upPath, rules, counts) {
  for (const r of rules) {
    if (!new RegExp(r.files, "u").test(upPath)) continue;
    let n = 0;
    if (r.regex) {
      text = text.replace(new RegExp(r.pattern, "gu"), (...m) => { n++; return expand(r.replacement, m); });
    } else {
      const parts = text.split(r.pattern);
      n = parts.length - 1;
      text = parts.join(r.replacement);
    }
    counts.set(r.id, (counts.get(r.id) ?? 0) + n);
  }
  return text;
}

// '$1'..'$9' and '$$' only. m = [match, g1.., offset, string(, groups)]
function expand(rep, m) {
  const ngroups = m.findIndex((x) => typeof x === "number") - 1;
  return rep.replace(/\$(\$|\d)/g, (_, d) => (d === "$" ? "$" : Number(d) <= ngroups ? m[Number(d)] ?? "" : `$${d}`));
}

function normalizeSkillFrontmatter(text, dir, cfg, where) {
  const fm = splitFrontmatter(text, where);
  if (!fm) throw new Stop("unsupported", "SKILL.md without frontmatter", where);
  const out = [];
  let optIn = false, haveDesc = false, haveName = false;
  for (const l of fm.lines) {
    if (l.key === cfg.opt_in_marker_key && l.value === "true") optIn = true;
    if (cfg.keep.includes(l.key)) continue;
    if (!cfg.drop.includes(l.key)) throw new Stop("unsupported", `unknown frontmatter key '${l.key}' (not in adapter keep/drop lists)`, where);
  }
  for (const l of fm.lines) {
    if (!cfg.keep.includes(l.key)) continue;
    if (l.key === "name") {
      if (l.value !== dir) throw new Stop("unsupported", `frontmatter name '${l.value}' differs from directory '${dir}'`, where);
      haveName = true;
      out.push(`name: pstack-${dir}`);
    } else if (l.key === "description") {
      haveDesc = true;
      out.push(optIn ? `description: ${optInDescription(l.value, `pstack-${dir}`, cfg, where)}` : l.raw);
    } else out.push(l.raw);
  }
  if (!haveName || !haveDesc) throw new Stop("unsupported", "frontmatter lacks name or description", where);
  return { frontmatter: `---\n${out.join("\n")}\n---\n`, body: fm.body };
}

function optInDescription(value, name, cfg, where) {
  const prefix = cfg.opt_in_prefix.replace("{name}", name);
  if (value.startsWith("|") || value.startsWith(">")) throw new Stop("unsupported", "block-scalar description", where);
  const q = value[0];
  if (q === '"' || q === "'") return `${q}${prefix}${value.slice(1)}`;
  return `${prefix}${value}`;
}

const marker = (release, from) => `<!-- generated-by: kiro-crew-pstack ${release} from ${from}, do not edit -->`;

export function buildGenerated({ lock, lockBytes, rules, getBlob }) {
  const lockErrs = validateLock(lock);
  if (lockErrs.length) throw new Stop("validation", lockErrs[0], "upstream/lock.json");
  const { adapter } = rules;
  const from = `cursor/plugins@${lock.commit.slice(0, 12)}`;
  const classes = new Map();
  for (const p of Object.keys(lock.files).sort(cmp)) classes.set(p, classify(p, lock, rules));

  const files = new Map(); // outPath -> {bytes, owner, source}
  const counts = new Map();
  const generatedSkills = new Set();
  for (const [p, c] of classes) if (c.kind === "generate") generatedSkills.add(SKILL_MD.exec(p)?.[1] ?? /^skills\/([^/]+)\//.exec(p)?.[1]);
  for (const [p, c] of classes) {
    if (c.kind !== "generate") continue;
    const skill = /^skills\/([^/]+)\/(.+)$/.exec(p);
    if (!skill) throw new Stop("unsupported", "generate entries must live under skills/<name>/", p);
    const meta = lock.files[p];
    if (meta.size > adapter.max_file_bytes) throw new Stop("unsupported", `file larger than ${adapter.max_file_bytes} bytes`, p);
    if (!p.endsWith(".md")) throw new Stop("unsupported", "only Markdown files can be generated", p);
    const raw = getBlob(meta.blob);
    if (gitBlobSha(raw) !== meta.blob) throw new Stop("validation", "blob hash mismatch", p);
    if (raw.length !== meta.size) throw new Stop("validation", "blob size differs from lock", p);
    let text;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(raw); } catch { throw new Stop("unsupported", "not valid UTF-8", p); }
    if (text.includes("\0")) throw new Stop("unsupported", "NUL byte in text file", p);
    if (text.includes("\r")) throw new Stop("unsupported", "CR in text file (LF only)", p);
    text = applySubstitutions(text, p, rules.substitutions, counts);
    if (SKILL_MD.test(p)) {
      const n = normalizeSkillFrontmatter(text, skill[1], adapter.frontmatter, p);
      text = `${n.frontmatter}${marker(adapter.release, from)}\n${n.body}`;
    } else {
      if (text.startsWith("---\n")) throw new Stop("unsupported", "frontmatter in a non-SKILL file", p);
      text = `${marker(adapter.release, from)}\n\n${text}`;
    }
    const out = `skills/pstack-${skill[1]}/${skill[2]}`;
    files.set(out, { bytes: Buffer.from(text, "utf8"), owner: "rules", source: p });
  }

  for (const r of rules.substitutions) {
    const min = r.expect?.min ?? 1;
    if ((counts.get(r.id) ?? 0) < min) throw new Stop("unsupported", `substitution matched ${counts.get(r.id) ?? 0} times, expected at least ${min} (anchor changed or rule dead)`, r.id);
  }

  // Port-only license files (ADR-0014): verbatim upstream LICENSE plus a short notice.
  const licRel = lock.license.file.replace(/^pstack\//, "");
  const lic = getBlob(lock.license.blob);
  if (gitBlobSha(lic) !== lock.license.blob) throw new Stop("validation", "license blob hash mismatch", lock.license.file);
  files.set("licenses/LICENSE-upstream-pstack", { bytes: lic, owner: "port-only" });
  files.set("licenses/NOTICE.md", { bytes: Buffer.from(notice(lock, adapter.release), "utf8"), owner: "port-only" });
  void licRel;

  const bad = checkPathSet([...files.keys()]);
  if (bad.length) throw new Stop("unsupported", bad[0], "generated paths");

  // Denylist (ADR-0006 item 3): hard failure, no exceptions.
  for (const [out, f] of files) {
    if (out.startsWith("licenses/LICENSE-")) continue; // verbatim upstream license text
    const text = f.bytes.toString("utf8");
    for (const t of rules.denylist) if (text.includes(t.token)) throw new Stop("validation", `denylisted token ${JSON.stringify(t.token)} survives`, out);
  }

  // Reference check: every pstack-<name> token must be a generated skill or a deferred (known, not yet generated) one.
  const deferred = new Set(rules.include.filter((e) => e.action === "defer").map((e) => /^skills\/([^/*]+)\/\*\*$/.exec(e.path)?.[1]).filter(Boolean));
  const pendingRefs = new Map(); // out path -> Set(skill)
  for (const [out, f] of files) {
    if (out.startsWith("licenses/")) continue;
    for (const m of f.bytes.toString("utf8").matchAll(/pstack-([a-z0-9]+(?:-[a-z0-9]+)*)/g)) {
      const n = m[1];
      if (generatedSkills.has(n) && files.has(`skills/pstack-${n}/SKILL.md`)) continue;
      if (deferred.has(n)) { (pendingRefs.get(out) ?? pendingRefs.set(out, new Set()).get(out)).add(n); continue; }
      if (n === "for-kiro") continue;
      throw new Stop("unsupported", `reference to unknown skill 'pstack-${n}'`, out);
    }
  }
  // Unmapped slash commands naming an upstream skill are not guessed (ADR-0005 stop list).
  const upstreamSkills = new Set([...classes.keys()].map((p) => /^skills\/([^/]+)\//.exec(p)?.[1]).filter(Boolean));
  for (const [out, f] of files) {
    if (out.startsWith("licenses/")) continue;
    for (const m of f.bytes.toString("utf8").matchAll(/(?<![\w/.<>)-])\/([a-z][a-z0-9-]*)(?![\w/.-])/g)) {
      if (upstreamSkills.has(m[1]) || m[1] === "loop") throw new Stop("unsupported", `slash command '/${m[1]}' has no verified Kiro Crew mapping`, out);
    }
  }

  const sorted = [...files.keys()].sort(cmp);
  const rel = {
    schema: 1,
    release: adapter.release,
    adapter_version: adapter.adapter_version,
    min_crew_version: adapter.min_crew_version,
    upstream: { repository: lock.repository, commit: lock.commit, last_pstack_commit: lock.last_pstack_commit },
    lock_sha256: sha256(lockBytes),
    files: Object.fromEntries(sorted.map((o) => {
      const f = files.get(o);
      const e = { sha256: sha256(f.bytes), size: f.bytes.length, owner: f.owner };
      if (f.source) e.source = f.source;
      return [o, e];
    })),
  };
  const relErrs = validateRelease(rel);
  if (relErrs.length) throw new Stop("validation", relErrs[0], "generated/release.json");
  files.set("release.json", { bytes: Buffer.from(`${JSON.stringify(rel, null, 2)}\n`, "utf8"), owner: "release" });

  return { files, classes, counts, pendingRefs, release: rel };
}

function notice(lock, release) {
  const url = `https://github.com/${lock.repository}/tree/${lock.commit}/${lock.path}`;
  return `${marker(release, "port-only")}

# NOTICE

These skills are derived from pstack, part of ${lock.repository}, by Lauren Tan, licensed under ${lock.license.spdx}.
The upstream license text is in \`LICENSE-upstream-pstack\` next to this file, copied byte for byte.

- Upstream: ${url}
- Upstream commit: ${lock.commit}
- pstack version at that commit: ${lock.version}

Changes: generated by kiro-crew-pstack with fixed substitution rules and an adapter (skill names get the \`pstack-\` prefix, Cursor-only frontmatter keys are dropped, a generated-by marker is added). No other edits.

This project is independent. It is not affiliated with or endorsed by Cursor or Kiro.
`;
}
