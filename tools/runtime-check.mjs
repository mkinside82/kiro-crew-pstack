// Optional-runtime probe for the shipped scripts (ADR-0015 item 3). Never installs anything: it only reports.
// Called by `doctor` (installer line): `import { checkRuntimes } from "./runtime-check.mjs"` and print the rows.
import { spawnSync } from "node:child_process";

export const RUNTIMES = [
  { name: "bun", args: ["--version"], needed_for: "watch-pr (poteto-mode)", min: [1, 1, 5] },
  { name: "bash", args: ["--version"], needed_for: "show-me-your-work log.sh, worktree-audit.sh" },
  { name: "git", args: ["--version"], needed_for: "worktree-audit.sh, watch-pr" },
  { name: "jq", args: ["--version"], needed_for: "worktree-audit.sh" },
  { name: "gh", args: ["--version"], needed_for: "watch-pr, worktree-audit.sh PR column (optional there)" },
  { name: "node", args: ["--version"], needed_for: "statechart (22.18+ or 23.6+, or bun or deno)", min: [22, 18, 0] },
  { name: "mise", args: ["--version"], needed_for: "statechart TLA+ and Lean first run" },
  { name: "java", args: ["-version"], needed_for: "statechart TLA+ (mise can install it)" },
  { name: "ffmpeg", args: ["-version"], needed_for: "ketchup-video" },
];

const parse = (s) => /(\d+)\.(\d+)(?:\.(\d+))?/.exec(s)?.slice(1).map((x) => Number(x ?? 0));
const atLeast = (v, min) => { for (let i = 0; i < 3; i++) { if (v[i] !== min[i]) return v[i] > min[i]; } return true; };

/** @returns {{name:string, ok:boolean, version:string|null, needed_for:string, note?:string}[]} one row per runtime; ok=false when missing or older than min. */
export function checkRuntimes(list = RUNTIMES, run = spawnSync) {
  return list.map((r) => {
    const p = run(r.name, r.args, { encoding: "utf8", timeout: 5000 });
    if (p.error || p.status !== 0) return { name: r.name, ok: false, version: null, needed_for: r.needed_for, note: "not found" };
    const v = parse(`${p.stdout ?? ""}${p.stderr ?? ""}`);
    const version = v ? v.join(".") : null;
    if (r.min && v && !atLeast(v, r.min)) return { name: r.name, ok: false, version, needed_for: r.needed_for, note: `needs ${r.min.join(".")} or later` };
    return { name: r.name, ok: true, version, needed_for: r.needed_for };
  });
}
