import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkAgent } from "./context.mjs";
import { sha256 } from "./util.mjs";

/**
 * Files the installer derives from the release because they hold the install location: one saved prompt per
 * skill (`/<name>`, Crew `slash_command`) and the `poteto` agent. They are not in release.json; the manifest
 * records them like any other file, so update, uninstall, rollback and doctor treat them the same.
 */
const agentTemplate = fileURLToPath(new URL("../../adapter/agents/poteto.json", import.meta.url));

/**
 * Tokens Crew will not turn into a saved-prompt command (a built-in wins), plus `/plain`, the quick prompt.
 * Copied from `_RESERVED_TOKENS` and `QUICK_PROMPTS` in kiro_crew/quick_prompts.py, Crew 0.17.1.
 * shortcut: a static copy; a Crew release that reserves more names is not noticed until this list is refreshed (`doctor` of Crew names shadowed prompts).
 */
export const RESERVED_SLASH = new Set(`plain agent agents bg bot bots btw cancel changelog chat clear code commands compact context cron crons dashboard
  editor exit experiment fork goal help hooks incognito init issue kb kirocrew link logdump mcp model models new onboarding paste ping prompts q queue quit
  reply reset review security-review session sessions side spawn start status steer stop tangent task tasks temporary title todos tools unlink usage voice
  workflow workflows yolo`.split(/\s+/));

const OPT_IN = /^Use only when the user or a pstack skill names [a-z0-9-]+\. /;

function skillDescription(text) {
  const m = /^description:\s*(.*)$/m.exec(/^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? "");
  let v = (m?.[1] ?? "").trim();
  if (/^".*"$/.test(v)) { try { v = JSON.parse(v); } catch { v = v.slice(1, -1); } } else v = v.replace(/^'|'$/g, "");
  return v.replace(OPT_IN, "").replace(/\s+/g, " ").trim();
}

/** Skills that get a command: the release's own (not port-only helpers), top-level `SKILL.md` only. */
export function commandSkills(release, files) {
  const out = [];
  for (const f of files.values()) {
    const m = f.root === "skills" && /^pstack\/([^/]+)\/SKILL\.md$/.exec(f.rel);
    if (m && release.files[`skills/${m[1]}/SKILL.md`]?.owner !== "port-only") out.push({ name: m[1], text: f.data.toString("utf8") });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

export function promptText(name, description, skillMd) {
  return `---\ndescription: ${JSON.stringify(description || `Run the pstack skill ${name}`)}\nslash_command: true\n---\nRead the file ${skillMd} in full with a file read, then follow it. The request follows; if it is empty, ask what to do.\n\nRequest: {arg}\n`;
}

/** Adds prompt and agent files to the loaded release (user scope only: Crew reads slash prompts from ~/.kiro/prompts). @returns {string[]} notes */
export function addGeneratedFiles(ctx, loaded) {
  const { release, files } = loaded;
  const notes = [];
  const put = (root, rel, text) => {
    const data = Buffer.from(text);
    files.set(`${root}/${rel}`, { root, rel, data, sha256: sha256(data) });
  };
  const skillsRoot = path.join(ctx.roots.skills, "pstack");
  if (files.has("skills/pstack/poteto-mode/SKILL.md")) {
    const a = JSON.parse(readFileSync(agentTemplate, "utf8"));
    a.prompt = a.prompt.replaceAll("{pstack_root}", skillsRoot);
    checkAgent("poteto.json", Buffer.from(JSON.stringify(a)));
    put("agents", "poteto.json", `${JSON.stringify(a, null, 2)}\n`);
  }
  if (ctx.scope !== "user") { notes.push("project scope: no slash-command prompts (Crew reads them from ~/.kiro/prompts only)"); return notes; }
  const reserved = [];
  for (const s of commandSkills(release, files)) {
    if (RESERVED_SLASH.has(s.name)) { reserved.push(s.name); continue; }
    put("prompts", `${s.name}.md`, promptText(s.name, skillDescription(s.text), path.join(skillsRoot, s.name, "SKILL.md")));
  }
  loaded.reservedSlash = reserved;
  return notes;
}
