import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { sha256 } from "../../tools/lib/hash.mjs";
import { validateRelease } from "../../tools/lib/validators.mjs";
import { runSync } from "../../tools/sync/index.mjs";
import { BASE_FILES, BASE_RULES, COMMIT_A, COMMIT_B, fakeSource, makeUpstream, stops, tree, world } from "./helpers.mjs";

const ROUTER = (extra = "") => `---\nname: router\ndescription: "Route work."\n---\n\n# Router\n\nIntro line.\n\n## Rules\n\nRule one.\n\n\`\`\`\n## Rules\n\`\`\`\n\n## Worker\n\nWorker text.\n\n### Detail\n\nDetail text.\n\n## Tail\n\nTail text.\n${extra}`;
const WORKER = "# Worker\n\nBefore.\n\n<!-- contract:start -->\nContract line one.\nContract line two.\n<!-- contract:end -->\n\nAfter.\n";
const files = () => ({ ...BASE_FILES(), "skills/router/SKILL.md": ROUTER(), "skills/router/worker.md": WORKER });
const rules = () => { const r = BASE_RULES(); r.include.push({ path: "skills/router/**", class: "C3", action: "generate", reason: "test" }); return r; };

const OWNED = {
  "adapter/append/runtime.md": "Runtime rule: use the Conductor.\n",
  "adapter/append/head.md": "Head note.\n",
  "adapter/split/worker.md": "---\nname: pstack-worker-contract\ndescription: \"Worker contract.\"\n---\n\n# Worker contract\n",
  "adapter/port-only/user-rules.md": "---\nname: pstack-user-rules\ndescription: \"User rules.\"\n---\n\n# User rules\n\nAuthored by the port.\n",
};
const COMPOSE = [
  { id: "runtime", op: "append", rationale: "r", owner_file: "adapter/append/runtime.md", target: "skills/router/SKILL.md" },
  { id: "head", op: "prepend", rationale: "r", owner_file: "adapter/append/head.md", target: "skills/alpha/SKILL.md" },
  { id: "worker", op: "split", rationale: "r", owner_file: "adapter/split/worker.md", source: "skills/router/SKILL.md", output: "skills/pstack-worker-contract/SKILL.md", sections: [{ heading: "## Worker" }, { start: "<!-- contract:start -->", end: "<!-- contract:end -->" }] },
  { id: "user-rules", op: "port-only", rationale: "r", owner_file: "adapter/port-only/user-rules.md", output: "skills/pstack-user-rules/SKILL.md" },
];
COMPOSE[2].sections = [{ heading: "## Worker" }, { heading: "## Tail" }];

function put(root, rel, text) { mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); writeFileSync(path.join(root, rel), text); }

function cworld({ f = files(), compose = COMPOSE, owned = OWNED, overrides } = {}) {
  const w = world({ files: f, rules: rules() });
  for (const [p, t] of Object.entries(owned)) put(w.root, p, t);
  if (compose) w.rewrite(w.root, "rules/compose.json", { schema: 1, entries: compose });
  if (overrides) w.rewrite(w.root, "rules/overrides.json", { schema: 1, overrides });
  return w;
}
const run = (w, mode) => runSync({ root: w.root, source: w.source, mode });
const gen = (w, p) => w.read(`generated/${p}`).toString();

test("append, prepend, split and port-only produce files with the right owners", () => {
  const w = cworld();
  run(w);
  const router = gen(w, "skills/pstack-router/SKILL.md");
  assert.ok(router.endsWith("<!-- adapter:append runtime -->\nRuntime rule: use the Conductor.\n"));
  assert.match(router, /Tail text\.\n\n<!-- adapter:append runtime -->/);
  const alpha = gen(w, "skills/pstack-alpha/SKILL.md");
  assert.match(alpha, /do not edit -->\n<!-- adapter:prepend head -->\nHead note\.\n\n\n?# alpha/);
  const worker = gen(w, "skills/pstack-worker-contract/SKILL.md");
  assert.match(worker, /^---\nname: pstack-worker-contract\ndescription: "Worker contract\."\n---\n<!-- generated-by: kiro-crew-pstack 0\.0\.1 from cursor\/plugins@aaaaaaaaaaaa, do not edit -->\n\n# Worker contract\n\n## Worker\n\nWorker text\.\n\n### Detail\n\nDetail text\.\n\n## Tail\n\nTail text\.\n$/);
  assert.ok(!worker.includes("Intro line") && !worker.includes("Rule one"));
  assert.match(gen(w, "skills/pstack-user-rules/SKILL.md"), /from port-only, do not edit -->\n\n# User rules/);
  const rel = JSON.parse(w.read("generated/release.json"));
  assert.deepEqual(validateRelease(rel), []);
  assert.deepEqual(
    ["skills/pstack-router/SKILL.md", "skills/pstack-alpha/SKILL.md", "skills/pstack-worker-contract/SKILL.md", "skills/pstack-user-rules/SKILL.md", "skills/pstack-router/worker.md"].map((p) => [rel.files[p].owner, rel.files[p].source]),
    [["append", "skills/router/SKILL.md"], ["append", "skills/alpha/SKILL.md"], ["split", "skills/router/SKILL.md"], ["port-only", undefined], ["rules", "skills/router/worker.md"]],
  );
  for (const [p, e] of Object.entries(rel.files)) assert.equal(sha256(w.read(`generated/${p}`)), e.sha256);
  assert.match(w.read("SYNC_REPORT.md").toString(), /## Composed and overridden files/);
});

test("a heading section ends at the next heading of the same or higher level and ignores fenced headings", () => {
  const w = cworld({ compose: [COMPOSE[2]].map((e) => ({ ...e, sections: [{ heading: "## Rules" }] })) });
  run(w);
  const out = gen(w, "skills/pstack-worker-contract/SKILL.md");
  assert.match(out, /## Rules\n\nRule one\.\n\n```\n## Rules\n```\n$/);
  assert.ok(!out.includes("Worker text"));
});

test("start and end markers select the lines between them", () => {
  const e = { ...COMPOSE[2], source: "skills/router/worker.md", sections: [{ start: "<!-- contract:start -->", end: "<!-- contract:end -->" }] };
  const w = cworld({ compose: [e] });
  run(w);
  assert.match(gen(w, "skills/pstack-worker-contract/SKILL.md"), /# Worker contract\n\nContract line one\.\nContract line two\.\n$/);
});

test("idempotent, deterministic and --check clean", () => {
  const a = cworld();
  run(a);
  const before = tree(a.root + "/generated");
  const r2 = run(a);
  assert.deepEqual(r2.genDiff, { added: [], changed: [], removed: [] });
  assert.deepEqual(r2.rootDiff, []);
  assert.deepEqual(tree(a.root + "/generated"), before);
  run(a, "check");
  const b = cworld({ f: Object.fromEntries(Object.entries(files()).reverse()), compose: COMPOSE });
  b.source.tree = () => ({ entries: [...b.up.entries].reverse() });
  const now = Date.now; Date.now = () => 4102444800000;
  try { run(b); } finally { Date.now = now; }
  assert.deepEqual(tree(b.root + "/generated"), before);
});

test("--check detects a hand edit of a composed file", () => {
  const w = cworld();
  run(w);
  writeFileSync(path.join(w.root, "generated/skills/pstack-user-rules/SKILL.md"), "edited\n");
  stops(() => run(w, "check"), "drift", /generated-drift/);
});

const bad = (name, mutate, kind, re) => test(`stops: ${name}`, () => {
  const w = cworld();
  const before = existsSync(path.join(w.root, "generated"));
  mutate(w);
  stops(() => run(w), kind, re);
  assert.equal(existsSync(path.join(w.root, "generated")), before, "nothing written");
  assert.equal(existsSync(path.join(w.root, "NOTICE.md")), false);
});
const setCompose = (w, fn) => w.rewrite(w.root, "rules/compose.json", { schema: 1, entries: fn(structuredClone(COMPOSE)) });

bad("append target disappeared upstream (not a generated file)", (w) => setCompose(w, (c) => { c[0].target = "skills/gone/SKILL.md"; return c; }), "unsupported", /not a generated upstream file/);
bad("append target is deferred", (w) => setCompose(w, (c) => { c[0].target = "skills/later/SKILL.md"; return c; }), "unsupported", /not a generated upstream file/);
bad("heading section disappeared", (w) => setCompose(w, (c) => { c[2].sections = [{ heading: "## Renamed" }]; return c; }), "unsupported", /section disappeared/);
bad("end marker disappeared", (w) => setCompose(w, (c) => { c[2].source = "skills/router/worker.md"; c[2].sections = [{ start: "<!-- contract:start -->", end: "<!-- contract:gone -->" }]; return c; }), "unsupported", /section disappeared/);
bad("markers in the wrong order", (w) => setCompose(w, (c) => { c[2].source = "skills/router/worker.md"; c[2].sections = [{ start: "<!-- contract:end -->", end: "<!-- contract:start -->" }]; return c; }), "unsupported", /before start/);
bad("owner file is missing", (w) => rmSync(path.join(w.root, "adapter/append/runtime.md")), "validation", /owner file is missing/);
bad("owner file is empty", (w) => put(w.root, "adapter/append/runtime.md", "\n"), "validation", /empty/);
bad("owner file has CRLF", (w) => put(w.root, "adapter/append/runtime.md", "a\r\nb\r\n"), "validation", /CR/);
bad("owner file is a symlink", (w) => { rmSync(path.join(w.root, "adapter/append/runtime.md")); symlinkSync("/etc/hosts", path.join(w.root, "adapter/append/runtime.md")); }, "validation", /symlink|not a regular|owner file/);
bad("output collides with a rules-owned file", (w) => setCompose(w, (c) => { c[3].output = "skills/pstack-router/SKILL.md"; return c; }), "validation", /collides/);
bad("two compose entries write one output", (w) => setCompose(w, (c) => { c[3].output = c[2].output; return c; }), "validation", /collides/);
bad("output outside skills/pstack-*", (w) => setCompose(w, (c) => { c[3].output = "release.json"; return c; }), "validation", /skills\/pstack-/);
bad("port-only frontmatter name differs from its directory", (w) => put(w.root, "adapter/port-only/user-rules.md", OWNED["adapter/port-only/user-rules.md"].replace("pstack-user-rules", "other")), "validation", /must equal the output directory/);
bad("port-only frontmatter has a dropped key", (w) => put(w.root, "adapter/port-only/user-rules.md", OWNED["adapter/port-only/user-rules.md"].replace("description", "model: x\ndescription")), "validation", /keep list/);
bad("port-only SKILL.md without frontmatter", (w) => put(w.root, "adapter/port-only/user-rules.md", "# no frontmatter\n"), "validation", /no frontmatter/);
bad("appended text carries a denylisted token", (w) => put(w.root, "adapter/append/runtime.md", "See .cursor/rules now.\n"), "validation", /denylisted/);
bad("appended text names an unknown skill", (w) => put(w.root, "adapter/append/runtime.md", "Call pstack-nothing.\n"), "unsupported", /unknown skill/);
bad("compose entry fails the schema", (w) => setCompose(w, (c) => { delete c[0].target; return c; }), "validation", /requires 'target'/);
bad("split source is excluded", (w) => setCompose(w, (c) => { c[2].source = "README.md"; return c; }), "unsupported", /excluded/);

test("stops: a heading that appears twice is ambiguous", () => {
  const f = files();
  f["skills/router/SKILL.md"] = ROUTER("\n## Worker\n\nAgain.\n");
  const w = cworld({ f });
  stops(() => run(w), "unsupported", /ambiguous/);
});

test("upstream edits inside the target and inside a section flow through without a stop (no base_blob)", () => {
  const w = cworld();
  run(w);
  const f2 = { ...files(), "skills/router/SKILL.md": ROUTER().replace("Worker text.", "Worker text, edited.").replace("Intro line.", "Intro edited."), "skills/alpha/SKILL.md": BASE_FILES()["skills/alpha/SKILL.md"].replace("Body text", "New body") };
  const up2 = makeUpstream(f2);
  const source = fakeSource({ [COMMIT_A]: w.up.entries, [COMMIT_B]: up2.entries }, new Map([...w.up.blobs, ...up2.blobs]));
  runSync({ root: w.root, source, update: COMMIT_B });
  assert.match(gen(w, "skills/pstack-worker-contract/SKILL.md"), /Worker text, edited\./);
  assert.match(gen(w, "skills/pstack-router/SKILL.md"), /Intro edited\.[\s\S]*Runtime rule/);
  assert.match(gen(w, "skills/pstack-alpha/SKILL.md"), /Head note\.[\s\S]*New body/);
});

test("an upstream edit that removes a split section stops the --update and writes nothing", () => {
  const w = cworld();
  run(w);
  const before = tree(w.root + "/generated");
  const lockBefore = w.read("upstream/lock.json").toString();
  const up2 = makeUpstream({ ...files(), "skills/router/SKILL.md": ROUTER().replace("## Worker", "## Crew worker") });
  const source = fakeSource({ [COMMIT_A]: w.up.entries, [COMMIT_B]: up2.entries }, new Map([...w.up.blobs, ...up2.blobs]));
  stops(() => runSync({ root: w.root, source, update: COMMIT_B }), "unsupported", /section disappeared/);
  assert.deepEqual(tree(w.root + "/generated"), before);
  assert.equal(w.read("upstream/lock.json").toString(), lockBefore);
});

const OV = (blob) => [{ path: "skills/alpha/SKILL.md", kind: "policy", why: "test", since: "0.0.1", upstream_status: "none", base_blob: blob }];
const OV_TEXT = "---\nname: pstack-alpha\ndescription: \"Replaced alpha.\"\n---\n\n# Replaced alpha\n";

test("override replaces the file while base_blob matches, with owner override", () => {
  const w = cworld({ compose: null, owned: { "rules/overrides/skills/alpha/SKILL.md": OV_TEXT } });
  w.rewrite(w.root, "rules/overrides.json", { schema: 1, overrides: OV(w.up.entries.find((e) => e.path === "skills/alpha/SKILL.md").blob) });
  run(w);
  assert.match(gen(w, "skills/pstack-alpha/SKILL.md"), /^---\nname: pstack-alpha\ndescription: "Replaced alpha\."\n---\n<!-- generated-by[^\n]*-->\n\n# Replaced alpha\n$/);
  assert.equal(JSON.parse(w.read("generated/release.json")).files["skills/pstack-alpha/SKILL.md"].owner, "override");
  run(w, "check");
});

test("override stops when the upstream blob is no longer base_blob", () => {
  const w = cworld({ compose: null, owned: { "rules/overrides/skills/alpha/SKILL.md": OV_TEXT }, overrides: OV("1".repeat(40)) });
  stops(() => run(w), "unsupported", /override base_blob .* is stale/);
  assert.equal(existsSync(path.join(w.root, "generated")), false);
});

test("override on a non-generated path stops, and append onto an override stops (two owners)", () => {
  const w = cworld({ compose: null, owned: { "rules/overrides/skills/later/SKILL.md": OV_TEXT }, overrides: [{ ...OV("1".repeat(40))[0], path: "skills/later/SKILL.md" }] });
  stops(() => run(w), "unsupported", /not a generate file/);
  const w2 = cworld({ compose: [{ id: "x", op: "append", rationale: "r", owner_file: "adapter/append/runtime.md", target: "skills/alpha/SKILL.md" }], owned: { ...OWNED, "rules/overrides/skills/alpha/SKILL.md": OV_TEXT } });
  w2.rewrite(w2.root, "rules/overrides.json", { schema: 1, overrides: OV(w2.up.entries.find((e) => e.path === "skills/alpha/SKILL.md").blob) });
  stops(() => run(w2), "validation", /two owner kinds/);
});

test("override with a missing replacement file stops", () => {
  const w = cworld({ compose: null, overrides: OV("1".repeat(40)) });
  stops(() => run(w), "validation", /owner file is missing/);
});

test("root NOTICE.md and LICENSE-upstream-pstack are generated, listed and checked", () => {
  const w = cworld();
  run(w);
  assert.equal(w.read("LICENSE-upstream-pstack").toString(), "MIT License\n\nCopyright (c) 2026 Test Author\n");
  const n = w.read("NOTICE.md").toString();
  assert.match(n, /\| `generated\/skills\/` \| \[cursor\/plugins\/pstack\]\(https:\/\/github\.com\/cursor\/plugins\/tree\/a{40}\/pstack\) \| MIT \| `a{40}`/);
  assert.match(n, /\| `adapter\/append\/runtime\.md` \| append \| `skills\/router\/SKILL\.md` \|/);
  assert.match(n, /\| `adapter\/port-only\/user-rules\.md` \| port-only \| `skills\/pstack-user-rules\/SKILL\.md` \|/);
  assert.match(n, /not affiliated with or endorsed by Cursor or Kiro/);
  run(w, "check");
  writeFileSync(path.join(w.root, "NOTICE.md"), "edited\n");
  stops(() => run(w, "check"), "drift", /NOTICE\.md/);
  run(w);
  assert.equal(w.read("NOTICE.md").toString(), n);
  rmSync(path.join(w.root, "LICENSE-upstream-pstack"));
  stops(() => run(w, "check"), "drift", /LICENSE-upstream-pstack/);
  symlinkSync("/etc/hosts", path.join(w.root, "LICENSE-upstream-pstack"));
  stops(() => run(w, "check"), "drift", /LICENSE-upstream-pstack/);
  run(w);
  assert.equal(readFileSync(path.join(w.root, "LICENSE-upstream-pstack"), "utf8"), "MIT License\n\nCopyright (c) 2026 Test Author\n");
});
