import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const repo = fileURLToPath(new URL("../../", import.meta.url));
export const fixtures = path.join(repo, "tests/fixtures/installer");
export const fakeCrew = path.join(fixtures, "bin/kirocrew");
const sha = (s) => createHash("sha256").update(s).digest("hex");

/** Write a release dir: spec = { "skills/x/SKILL.md": "text", ... }. Extra release.json fields via `over`. */
export function buildRelease(dir, version, spec, over = {}) {
  const files = {};
  for (const [rel, text] of Object.entries(spec)) {
    const abs = path.join(dir, rel);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, text);
    files[rel] = { sha256: sha(text), size: Buffer.byteLength(text), owner: "port-only" };
  }
  const release = {
    schema: 1, release: version, adapter_version: "1", min_crew_version: "0.17.0",
    upstream: { repository: "cursor/plugins", commit: "a".repeat(40), last_pstack_commit: "b".repeat(40) },
    lock_sha256: "c".repeat(64), files, ...over,
  };
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "release.json"), JSON.stringify(release, null, 2));
  return release;
}

const skill = (name, desc, extra = "") => `---\nname: ${name}\ndescription: ${desc}\n---\n${extra}\n`;
const agent = (name, extra = {}) => JSON.stringify({ name, description: "test", prompt: "x", tools: ["read"], allowedTools: ["read"], ...extra });

export const SPEC_V1 = {
  "skills/how/SKILL.md": skill("how", "Explain how code works", "v1"),
  "skills/how/ref/notes.md": "notes v1\n",
  "skills/why/SKILL.md": skill("why", "Explain design rationale"),
  "agents/comment-sicko.json": agent("comment-sicko"),
};
export const SPEC_V2 = {
  "skills/how/SKILL.md": skill("how", "Explain how code works", "v2"),
  "skills/why/SKILL.md": SPEC_V1["skills/why/SKILL.md"],
  "skills/recall/SKILL.md": skill("recall", "Rebuild recent working context"),
  "agents/comment-sicko.json": agent("comment-sicko", { description: "v2" }),
};

/** Fresh sandbox: a temp prefix acting as HOME + Crew home, and release dirs beside it. */
export function sandbox() {
  const root = mkdtempSync(path.join(tmpdir(), "pstack-inst-"));
  const prefix = path.join(root, "home");
  mkdirSync(path.join(prefix, ".kiro/crew"), { recursive: true });
  const rel1 = path.join(root, "rel1"); const rel2 = path.join(root, "rel2");
  buildRelease(rel1, "1.0.0", SPEC_V1); buildRelease(rel2, "1.1.0", SPEC_V2);
  return {
    root, prefix, rel1, rel2,
    skills: path.join(prefix, ".kiro/crew/skills"), agents: path.join(prefix, ".kiro/agents"),
    state: path.join(prefix, ".local/share/kiro-crew-pstack"),
    run(args, { env = {}, source, verify = false } = {}) {
      const a = [...args, "--prefix", prefix];
      if (!args.includes("--crew-bin")) a.push("--crew-bin", fakeCrew);
      if (source) a.push("--source", source);
      if (source && !verify) a.push("--allow-unverified-source"); // fixtures have no lock beside them; M2 tests pass verify: true
      const r = spawnSync(process.execPath, [path.join(repo, "tools/install.mjs"), ...a], { encoding: "utf8", env: { ...process.env, HOME: prefix, ...env } });
      return { code: r.status, out: r.stdout, err: r.stderr };
    },
  };
}
export { chmodSync };
