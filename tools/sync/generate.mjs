// Pure, deterministic derivation: (lock, rules, upstream blobs) -> generated file set + report data.
// No clock, no randomness, no host paths. Input order never matters: everything is sorted by path.
import { Stop } from "../lib/errors.mjs";
import { globMatch } from "../lib/glob.mjs";
import { gitBlobSha, sha256 } from "../lib/hash.mjs";
import { splitFrontmatter } from "../lib/frontmatter.mjs";
import { checkPathSet } from "../lib/safe-path.mjs";
import { validateLock, validateRelease } from "../lib/validators.mjs";
import { appendText, extractSection, prependText } from "./compose.mjs";

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const SKILL_MD = /^skills\/([^/]+)\/SKILL\.md$/;
const SKILL_OUT = /^skills\/([^/]+)\/SKILL\.md$/;

/** Exactly one classification per upstream path; anything else stops the run. */
export function classify(p, lock, rules) {
  if (`pstack/${p}` === lock.license.file) return { kind: "license" };
  const allowed = rules.scriptFiles?.get(p);
  if (allowed) {
    const g = rules.include.find((i) => i.action === "generate" && globMatch(i.path, p));
    if (g) throw new Stop("unsupported", `allowlisted script '${p}' is also marked generate by '${g.path}'`, p);
    return { kind: "script", entry: allowed };
  }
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
      out.push(`name: ${dir}`);
    } else if (l.key === "description") {
      haveDesc = true;
      out.push(optIn ? `description: ${optInDescription(l.value, dir, cfg, where)}` : l.raw);
    } else out.push(l.raw);
  }
  if (!haveName || !haveDesc) throw new Stop("unsupported", "frontmatter lacks name or description", where);
  return { frontmatter: `---\n${out.join("\n")}\n---\n`, body: fm.body };
}

// Adapter-owned SKILL.md text carries its own frontmatter: flat, only kept keys, name equal to the output directory.
function ownedFrontmatter(text, out, cfg, where) {
  const dir = /^skills\/([^/]+)\/SKILL\.md$/.exec(out)?.[1];
  const fm = splitFrontmatter(text, where);
  if (!fm) throw new Stop("validation", "adapter-owned SKILL.md has no frontmatter", where);
  let name = null, desc = false;
  for (const l of fm.lines) {
    if (!cfg.keep.includes(l.key)) throw new Stop("validation", `frontmatter key '${l.key}' is not in the adapter keep list`, where);
    if (l.key === "name") name = l.value;
    if (l.key === "description" && l.value) desc = true;
  }
  if (name !== dir) throw new Stop("validation", `frontmatter name '${name}' must equal the output directory '${dir}'`, where);
  if (!desc) throw new Stop("validation", "frontmatter lacks a description", where);
  return { frontmatter: text.slice(0, text.length - fm.body.length), body: fm.body };
}

/** Marker plus (for SKILL.md) validated frontmatter, for text the adapter owns or composes. */
function finalizeOwned(out, text, release, from, cfg, where) {
  if (SKILL_OUT.test(out)) {
    const n = ownedFrontmatter(text, out, cfg, where);
    return `${n.frontmatter}${marker(release, from)}\n${n.body}`;
  }
  if (text.startsWith("---\n")) throw new Stop("validation", "frontmatter in a non-SKILL file", where);
  return `${marker(release, from)}\n\n${text}`;
}

function optInDescription(value, name, cfg, where) {
  const prefix = cfg.opt_in_prefix.replace("{name}", name);
  if (value.startsWith("|") || value.startsWith(">")) throw new Stop("unsupported", "block-scalar description", where);
  const q = value[0];
  if (q === '"' || q === "'") return `${q}${prefix}${value.slice(1)}`;
  return `${prefix}${value}`;
}

// Agent .md -> Kiro agent JSON. No model (Crew default), no hooks, no MCP. Explicit tool names only: the installer refuses wildcards (checkAgent). Read-only agents get no write or shell tool (ADR-0007).
const READ_ONLY_AGENTS = new Set(["comment-sicko"]);
function agentJson(text, name, where) {
  const fm = splitFrontmatter(text, where);
  if (!fm) throw new Stop("unsupported", "agent without frontmatter", where);
  const get = (k) => fm.lines.find((l) => l.key === k)?.value;
  if (get("name") !== name) throw new Stop("unsupported", `agent name '${get("name")}' differs from file name '${name}'`, where);
  for (const l of fm.lines) if (!["name", "description", "model", "is_background"].includes(l.key)) throw new Stop("unsupported", `unknown agent frontmatter key '${l.key}'`, where);
  if (!get("description")) throw new Stop("unsupported", "agent lacks a description", where);
  return { name, description: get("description"), prompt: fm.body.trim(), ...(READ_ONLY_AGENTS.has(name) ? { tools: ["read", "grep", "glob"], allowedTools: ["read", "grep", "glob"] } : { tools: ["read", "grep", "glob", "code", "write", "shell"], allowedTools: ["read", "grep", "glob", "code"] }) };
}

const marker = (release, from) => `<!-- generated-by: kiro-crew-pstack ${release} from ${from}, do not edit -->`;

export function buildGenerated({ lock, lockBytes, rules, getBlob }) {
  const lockErrs = validateLock(lock);
  if (lockErrs.length) throw new Stop("validation", lockErrs[0], "upstream/lock.json");
  const { adapter } = rules;
  const from = `cursor/plugins@${lock.commit.slice(0, 12)}`;
  const classes = new Map();
  for (const p of Object.keys(lock.files).sort(cmp)) classes.set(p, classify(p, lock, rules));

  const pinnedScripts = new Set(); // blob-pinned and reviewed (ADR-0015): exempt from the prose denylist, which guards text agents follow
  const files = new Map(); // outPath -> {bytes, owner, source}
  const counts = new Map();
  const overrides = new Map(rules.overrides.map((o) => [o.path, o]));
  const outOf = (p) => { const m = /^skills\/([^/]+)\/(.+)$/.exec(p); return m ? `skills/${m[1]}/${m[2]}` : null; };
  const textOf = (p, raw) => {
    try { return new TextDecoder("utf-8", { fatal: true }).decode(raw); } catch { throw new Stop("unsupported", "not valid UTF-8", p); }
  };
  // Upstream bytes after all checks and substitutions, no frontmatter handling. Cached: split sources reuse it.
  const rendered = new Map();
  const render = (p) => {
    if (rendered.has(p)) return rendered.get(p);
    const meta = lock.files[p];
    if (!meta) throw new Stop("unsupported", "path is not in the lock", p);
    if (meta.size > adapter.max_file_bytes) throw new Stop("unsupported", `file larger than ${adapter.max_file_bytes} bytes`, p);
    if (!p.endsWith(".md")) throw new Stop("unsupported", "only Markdown files can be generated", p);
    const raw = getBlob(meta.blob);
    if (gitBlobSha(raw) !== meta.blob) throw new Stop("validation", "blob hash mismatch", p);
    if (raw.length !== meta.size) throw new Stop("validation", "blob size differs from lock", p);
    const text = textOf(p, raw);
    if (text.includes("\0")) throw new Stop("unsupported", "NUL byte in text file", p);
    if (text.includes("\r")) throw new Stop("unsupported", "CR in text file (LF only)", p);
    const done = applySubstitutions(text, p, rules.substitutions, counts);
    rendered.set(p, done);
    return done;
  };

  for (const o of overrides.values()) {
    if (classes.get(o.path)?.kind !== "generate") throw new Stop("unsupported", "override path is not a generate file", o.path);
  }
  // ADR-0015: a script ships only when its path and git blob hash are on the allowlist. A changed blob stops the sync.
  for (const [p, a] of rules.scriptFiles ?? []) {
    const m = lock.files[p];
    if (!m) throw new Stop("unsupported", "allowlisted script is missing upstream: a human must update rules/scripts-allow.json", p);
    if (m.blob !== a.blob) throw new Stop("unsupported", `allowlisted script changed upstream (allowlist pins ${a.blob.slice(0, 12)}, upstream is ${m.blob.slice(0, 12)}): a human must re-review it and update rules/scripts-allow.json`, p);
  }
  for (const x of rules.ported ?? []) {
    const m = lock.files[x.base_path];
    if (!m) throw new Stop("unsupported", "base of a ported script is missing upstream", x.base_path);
    if (m.blob !== x.base_blob) throw new Stop("unsupported", `base of ported script ${x.id} changed upstream (pinned ${x.base_blob.slice(0, 12)}, upstream is ${m.blob.slice(0, 12)}): a human must re-base it`, x.base_path);
  }
  for (const [p, c] of classes) {
    if (c.kind === "script") {
      const meta = lock.files[p];
      if (meta.size > adapter.max_file_bytes) throw new Stop("unsupported", `file larger than ${adapter.max_file_bytes} bytes`, p);
      const raw = getBlob(meta.blob);
      if (gitBlobSha(raw) !== meta.blob) throw new Stop("validation", "blob hash mismatch", p);
      const text = textOf(p, raw);
      if (text.includes("\0")) throw new Stop("unsupported", "NUL byte in script", p);
      if (text.includes("\r")) throw new Stop("unsupported", "CR in script (LF only)", p);
      files.set(outOf(p), { bytes: Buffer.from(raw), owner: "rules", source: p });
      pinnedScripts.add(outOf(p));
      continue;
    }
    if (c.kind !== "generate") continue;
    const agent = /^agents\/([^/]+)\.md$/.exec(p);
    if (agent) {
      const a = agentJson(render(p), agent[1], p);
      files.set(`agents/${agent[1]}.json`, { bytes: Buffer.from(`${JSON.stringify(a, null, 2)}\n`, "utf8"), owner: "rules", source: p });
      continue;
    }
    const skill = /^skills\/([^/]+)\/(.+)$/.exec(p);
    if (!skill) throw new Stop("unsupported", "generate entries must live under skills/<name>/", p);
    const out = outOf(p);
    const ov = overrides.get(p);
    let text;
    if (ov) {
      // Full replacement: stops as soon as the upstream blob is no longer the one it was written against.
      if (lock.files[p].blob !== ov.base_blob) throw new Stop("unsupported", `override base_blob ${ov.base_blob.slice(0, 12)} is stale (upstream blob is ${lock.files[p].blob.slice(0, 12)}): a human must re-base the override`, p);
      text = finalizeOwned(out, ov.text, adapter.release, from, adapter.frontmatter, p);
    } else {
      text = render(p);
      if (SKILL_MD.test(p)) {
        const n = normalizeSkillFrontmatter(text, skill[1], adapter.frontmatter, p);
        text = `${n.frontmatter}${marker(adapter.release, from)}\n${n.body}`;
      } else {
        if (text.startsWith("---\n")) throw new Stop("unsupported", "frontmatter in a non-SKILL file", p);
        text = `${marker(adapter.release, from)}\n\n${text}`;
      }
    }
    files.set(out, { bytes: Buffer.from(text, "utf8"), owner: ov ? "override" : "rules", source: p });
  }

  // Composition (ADR-0006 primitives 5 to 7), in compose.json order. One owner kind per file.
  const composed = new Set();
  for (const e of rules.compose) {
    const where = `rules/compose.json#${e.id}`;
    if (e.op === "append" || e.op === "prepend") {
      const out = outOf(e.target);
      if (classes.get(e.target)?.kind !== "generate" || !out) throw new Stop("unsupported", `${e.op} target is not a generated upstream file`, where);
      const cur = files.get(out);
      if (cur.owner === "override") throw new Stop("validation", "two owner kinds on one file: override and " + e.op, out);
      const text = (e.op === "append" ? appendText : prependText)(cur.bytes.toString("utf8"), e.text, e.id, `${where} -> ${e.target}`);
      files.set(out, { bytes: Buffer.from(text, "utf8"), owner: "append", source: cur.source });
      composed.add(out);
      continue;
    }
    if (!/^skills\/[^/]+\//.test(e.output)) throw new Stop("validation", "compose output must live under skills/<name>/", where);
    if (files.has(e.output)) throw new Stop("validation", `compose output collides with an existing generated file (two owners): ${e.output}`, where);
    if (e.op === "port-only") {
      files.set(e.output, { bytes: Buffer.from(finalizeOwned(e.output, e.text, adapter.release, "port-only", adapter.frontmatter, where), "utf8"), owner: "port-only" });
    } else {
      if (classes.get(e.source)?.kind === "exclude") throw new Stop("unsupported", `${e.op} source is excluded`, where);
      const src = render(e.source);
      const parts = e.sections.map((sec) => extractSection(src, sec, `${where} <- ${e.source}`));
      const text = finalizeOwned(e.output, `${e.text}\n${parts.join("\n\n")}\n`, adapter.release, from, adapter.frontmatter, where);
      files.set(e.output, { bytes: Buffer.from(text, "utf8"), owner: "split", source: e.source });
    }
    composed.add(e.output);
  }

  for (const x of rules.ported ?? []) {
    if (files.has(x.out)) throw new Stop("validation", `ported script collides with an existing generated file (two owners): ${x.out}`, `rules/scripts-allow.json#${x.id}`);
    files.set(x.out, { bytes: Buffer.from(x.text, "utf8"), owner: "override", source: x.base_path });
  }

  for (const r of rules.substitutions) {
    const min = r.expect?.min ?? 1;
    if ((counts.get(r.id) ?? 0) < min) throw new Stop("unsupported", `substitution matched ${counts.get(r.id) ?? 0} times, expected at least ${min} (anchor changed or rule dead)`, r.id);
  }

  // Port-only license files (ADR-0014): verbatim upstream LICENSE plus a short notice.
  const lic = getBlob(lock.license.blob);
  if (gitBlobSha(lic) !== lock.license.blob) throw new Stop("validation", "license blob hash mismatch", lock.license.file);
  files.set("licenses/LICENSE-upstream-pstack", { bytes: lic, owner: "port-only" });
  files.set("licenses/NOTICE.md", { bytes: Buffer.from(notice(lock, adapter.release), "utf8"), owner: "port-only" });

  const bad = checkPathSet([...files.keys()]);
  if (bad.length) throw new Stop("unsupported", bad[0], "generated paths");

  // Denylist (ADR-0006 item 3): hard failure, no exceptions.
  for (const [out, f] of files) {
    if (out.startsWith("licenses/LICENSE-") || pinnedScripts.has(out)) continue; // verbatim upstream license text; blob-pinned scripts
    const text = f.bytes.toString("utf8");
    for (const t of rules.denylist) if (text.includes(t.token)) throw new Stop("validation", `denylisted token ${JSON.stringify(t.token)} survives`, out);
  }

  // Reference check: every skill reference (a relative link `](../<name>/SKILL.md)` or a `$<name>` load token naming an upstream skill) must be a generated skill or a deferred (known, not yet generated) one.
  const deferred = new Set(rules.include.filter((e) => e.action === "defer").map((e) => /^skills\/([^/*]+)\/\*\*$/.exec(e.path)?.[1]).filter(Boolean));
  const upstreamSkills = new Set([...classes.keys()].map((p) => /^skills\/([^/]+)\//.exec(p)?.[1]).filter(Boolean));
  const pendingRefs = new Map(); // out path -> Set(skill)
  for (const [out, f] of files) {
    if (out.startsWith("licenses/") || !out.endsWith(".md")) continue;
    const text = f.bytes.toString("utf8");
    const refs = [...[...text.matchAll(/\]\(\.\.\/([a-z0-9]+(?:-[a-z0-9]+)*)\/SKILL\.md\)/g)].map((m) => m[1]), ...[...text.matchAll(/\$([a-z0-9]+(?:-[a-z0-9]+)*)/g)].map((m) => m[1]).filter((n) => upstreamSkills.has(n))];
    for (const n of refs) {
      if (files.has(`skills/${n}/SKILL.md`) || files.has(`agents/${n}.json`)) continue;
      if (deferred.has(n)) { (pendingRefs.get(out) ?? pendingRefs.set(out, new Set()).get(out)).add(n); continue; }
      throw new Stop("unsupported", `reference to unknown skill '${n}'`, out);
    }
  }
  // Unmapped slash commands naming an upstream skill are not guessed (ADR-0005 stop list).
  for (const [out, f] of files) {
    if (out.startsWith("licenses/") || !out.endsWith(".md")) continue;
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

  return { files, classes, counts, pendingRefs, release: rel, rootFiles: rootFiles(lock, adapter.release, lic, rules, files) };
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

Changes: generated by kiro-crew-pstack with fixed substitution rules and an adapter (skill and agent names stay as upstream, Cursor-only frontmatter keys are dropped, a generated-by marker is added). No other edits.

This project is independent. It is not affiliated with or endorsed by Cursor or Kiro.
`;
}

/** Repo-root attribution files (ADR-0014 items 1 and 2), regenerated so the SHA is always the locked one. */
function rootFiles(lock, release, lic, rules, files) {
  const url = `https://github.com/${lock.repository}/tree/${lock.commit}/${lock.path}`;
  const authored = [
    ...rules.compose.map((e) => [e.owner_file, e.op, e.output ?? e.target]),
    ...rules.overrides.map((o) => [o.owner_file ?? `rules/overrides/${o.path}`, "override", o.path]),
    ...(rules.ported ?? []).map((x) => [x.owner_file, "ported-script", x.out]),
  ].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0));
  const rows = authored.length
    ? authored.map(([f, op, t]) => `| \`${f}\` | ${op} | \`${t}\` |`).join("\n")
    : "| none yet | | |";
  const notice = `# NOTICE

This repository contains skills derived from pstack, part of ${lock.repository}, by Lauren Tan, licensed under ${lock.license.spdx}.
The upstream license text is in \`LICENSE-upstream-pstack\`, copied byte for byte from the locked commit.

| Component | Source | License | Pinned to |
|---|---|---|---|
| \`generated/skills/\` | [${lock.repository}/${lock.path}](${url}) | ${lock.license.spdx} | \`${lock.commit}\` (pstack ${lock.version}) |

Changes: generated by kiro-crew-pstack ${release} with fixed substitution rules (\`rules/\`) and an adapter (\`adapter/\`). Skill and agent names stay as upstream, Cursor-only frontmatter keys are dropped, and a generated-by marker is added.

Port-authored files (adapter-owned text, not from upstream):

| Owner file | Operation | Target |
|---|---|---|
${rows}

The installed copy of the license and a short notice is under \`generated/licenses/\`.

This project is independent. It is not affiliated with or endorsed by Cursor or Kiro.
`;
  return new Map([
    ["LICENSE-upstream-pstack", { bytes: lic }],
    ["NOTICE.md", { bytes: Buffer.from(notice, "utf8") }],
  ]);
}
