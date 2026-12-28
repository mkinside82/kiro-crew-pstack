// Pure text operations for rules/compose.json (ADR-0006 primitives 5 to 7). No file access, no clock.
import { Stop } from "../lib/errors.mjs";

export const GENERATED_BY = "<!-- generated-by: kiro-crew-pstack ";
const FENCE = /^\s*(```|~~~)/;

/** Line indexes that are outside fenced code blocks. */
function outsideFences(lines) {
  const out = [];
  let fenced = false;
  lines.forEach((l, i) => {
    if (FENCE.test(l)) { fenced = !fenced; return; }
    if (!fenced) out.push(i);
  });
  return out;
}

const findLines = (lines, idxs, text) => idxs.filter((i) => lines[i].trimEnd() === text);

function one(hits, what, where) {
  if (hits.length === 0) throw new Stop("unsupported", `section disappeared or was renamed upstream: ${what}`, where);
  if (hits.length > 1) throw new Stop("unsupported", `section anchor is ambiguous (${hits.length} matches): ${what}`, where);
  return hits[0];
}

/** One section of upstream text, by exact heading line ("## Name") or by exact start and end marker lines (exclusive). */
export function extractSection(text, spec, where) {
  const lines = text.split("\n");
  const ok = outsideFences(lines);
  let from, to;
  if (spec.heading !== undefined) {
    const m = /^(#{1,6}) \S/.exec(spec.heading);
    if (!m) throw new Stop("validation", `section heading must be a full Markdown heading line like '## Name': ${JSON.stringify(spec.heading)}`, where);
    const level = m[1].length;
    from = one(findLines(lines, ok, spec.heading), `heading ${JSON.stringify(spec.heading)}`, where);
    to = ok.find((i) => i > from && /^(#{1,6}) \S/.test(lines[i]) && /^#+/.exec(lines[i])[0].length <= level) ?? lines.length;
  } else {
    const s = one(findLines(lines, ok, spec.start), `start marker ${JSON.stringify(spec.start)}`, where);
    const e = one(findLines(lines, ok, spec.end), `end marker ${JSON.stringify(spec.end)}`, where);
    if (e <= s) throw new Stop("unsupported", `end marker comes before start marker: ${JSON.stringify(spec.start)}`, where);
    from = s + 1;
    to = e;
  }
  const body = lines.slice(from, to).join("\n").replace(/\n+$/, "");
  if (body.trim() === "") throw new Stop("unsupported", `section is empty: ${JSON.stringify(spec.heading ?? spec.start)}`, where);
  return body;
}

/** Index of the generated-by marker line: the anchor that proves the target is a generated file. */
function markerLine(lines, where) {
  const i = lines.findIndex((l) => l.startsWith(GENERATED_BY));
  if (i < 0) throw new Stop("unsupported", "anchor missing: no generated-by marker line in the target", where);
  return i;
}

export function appendText(target, owned, id, where) {
  markerLine(target.split("\n"), where);
  return `${target.endsWith("\n") ? target : `${target}\n`}\n<!-- adapter:append ${id} -->\n${owned}`;
}

export function prependText(target, owned, id, where) {
  const lines = target.split("\n");
  const m = markerLine(lines, where);
  return `${lines.slice(0, m + 1).join("\n")}\n<!-- adapter:prepend ${id} -->\n${owned}${lines.slice(m + 1).join("\n").replace(/^/, "\n")}`;
}
