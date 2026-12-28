// Deterministic SYNC_REPORT.md text: no clock, no host paths.
import { globMatch } from "../lib/glob.mjs";

const list = (items, fmt = (x) => `- \`${x}\``) => (items.length ? items.map(fmt).join("\n") : "- none");

export function renderReport({ oldLock, lock, upstreamDiff, genDiff, build, rules }) {
  const { files, classes, counts, pendingRefs } = build;
  const byKind = (k) => [...classes].filter(([, c]) => c.kind === k);
  const generated = byKind("generate");
  const skills = [...new Set(generated.map(([p]) => /^skills\/([^/]+)\//.exec(p)?.[1]).filter(Boolean))].sort();

  const deferred = rules.include.filter((e) => e.action === "defer").map((e) => {
    const n = [...classes.keys()].filter((p) => globMatch(e.path, p) && classes.get(p).kind === "defer").length;
    return { ...e, files: n };
  }).sort((a, b) => (a.class + a.path < b.class + b.path ? -1 : 1));

  const excluded = rules.exclude.map((e) => ({ ...e, files: byKind("exclude").filter(([, c]) => c.entry === e).length }));
  const generatedFiles = [...files.keys()].filter((k) => k !== "release.json").length;

  const out = [];
  out.push("# Sync report", "");
  out.push(`- Upstream: ${lock.repository}@${lock.commit} (pstack ${lock.version})`);
  out.push(`- Last commit touching pstack/: ${lock.last_pstack_commit}`);
  if (oldLock && oldLock.commit !== lock.commit) out.push(`- Lock moved: ${oldLock.commit} -> ${lock.commit} (last_pstack_commit ${oldLock.last_pstack_commit} -> ${lock.last_pstack_commit})`);
  out.push(`- Release: ${build.release.release}, adapter ${build.release.adapter_version}`);
  out.push(`- Generated files: ${generatedFiles} (skills: ${skills.length}); classes generated: ${[...new Set(generated.map(([, c]) => c.entry.class))].sort().join(", ")}`);
  out.push(`- Not generated yet: ${byKind("defer").length} upstream files in ${deferred.length} entries; excluded: ${byKind("exclude").length} files`, "");

  if (upstreamDiff) {
    out.push("## Upstream changes (lock old vs new)", "");
    out.push(`### Added (${upstreamDiff.added.length})`, list(upstreamDiff.added), "");
    out.push(`### Modified (${upstreamDiff.modified.length})`, list(upstreamDiff.modified), "");
    out.push(`### Removed (${upstreamDiff.removed.length})`, list(upstreamDiff.removed), "");
    out.push(`### Renamed (${upstreamDiff.renamed.length})`, list(upstreamDiff.renamed, (r) => `- \`${r.from}\` -> \`${r.to}\``), "");
  }

  out.push("## Generated changes (vs generated/ on disk before this run)", "");
  out.push(`### Added (${genDiff.added.length})`, list(genDiff.added), "");
  out.push(`### Changed (${genDiff.changed.length})`, list(genDiff.changed), "");
  out.push(`### Removed (${genDiff.removed.length})`, list(genDiff.removed), "");

  const composedFiles = [...files].filter(([k, f]) => f.owner !== "rules" && k !== "release.json" && !k.startsWith("licenses/"));
  if (composedFiles.length) {
    out.push("## Composed and overridden files", "", "| File | Owner | Upstream source |", "|---|---|---|");
    for (const [k, f] of composedFiles) out.push(`| \`${k}\` | ${f.owner} | ${f.source ? `\`${f.source}\`` : "none"} |`);
    out.push("");
  }

  out.push("## Generated skills", "", skills.map((s) => `- pstack-${s}`).join("\n") || "- none", "");

  out.push("## Unsupported: not generated in this run", "");
  out.push("These upstream components need compose rules, overrides or port-authored files that this engine version does not implement. They are listed, not guessed.", "");
  out.push("| Class | Upstream path | Files | Reason |", "|---|---|---:|---|");
  for (const d of deferred) out.push(`| ${d.class} | \`${d.path}\` | ${d.files} | ${d.reason} |`);
  out.push("");

  out.push("## Excluded (matrix C5, ADR-0006)", "", "| Pattern | Files | Reason |", "|---|---:|---|");
  for (const e of excluded) out.push(`| \`${e.path}\` | ${e.files} | ${e.reason} |`);
  out.push("");

  out.push("## Substitution rule matches", "", "| Rule | Matches |", "|---|---:|");
  for (const r of rules.substitutions) out.push(`| ${r.id} | ${counts.get(r.id) ?? 0} |`);
  out.push("");

  out.push("## References to skills that are not generated yet", "");
  const refs = [...pendingRefs].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  out.push(refs.length ? refs.map(([p, s]) => `- \`${p}\` -> ${[...s].sort().map((n) => `pstack-${n}`).join(", ")}`).join("\n") : "- none", "");
  return `${out.join("\n")}\n`;
}
