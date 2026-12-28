// Strict top-level `key: value` frontmatter reader (the Crew loader is equally flat, see docs/research/kiro-crew-spike.md).
import { Stop } from "./errors.mjs";

/** @returns {{lines: {key:string, raw:string}[], body: string} | null} null when the text has no frontmatter. */
export function splitFrontmatter(text, where) {
  if (!text.startsWith("---\n")) return null;
  const end = text.indexOf("\n---\n", 3);
  if (end < 0) throw new Stop("unsupported", "frontmatter is not closed", where);
  const lines = text.slice(4, end).split("\n").map((raw) => {
    const m = /^([A-Za-z][A-Za-z0-9_-]*):(?: (.*))?$/.exec(raw);
    if (!m) throw new Stop("unsupported", `frontmatter line is not a flat 'key: value' pair: ${JSON.stringify(raw.slice(0, 60))}`, where);
    return { key: m[1], value: m[2] ?? "", raw };
  });
  return { lines, body: text.slice(end + 5) };
}
